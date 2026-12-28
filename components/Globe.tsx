"use client";
import { Canvas, type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import data from "../data/map.json";
import { FOV } from "../lib/camera";
import type { Vec } from "../lib/layouts";
import Covers, { type Sheet } from "./Covers";
import { outline } from "./Model";
import { useDevice } from "./PlayParts";
import { type Tag, TagPins, TagWords } from "./Tags";

/** Papers on a globe. Each is a pile of pages: its own, and one more for every paper here that refers to it.
 *  Papers about the same thing share a continent. Lines come from the papers' own reference lists (scripts/map-papers.py). */
const { papers, links, topics, fields } = data as unknown as {
  fields: string[];
  papers: {
    id: string;
    short: string;
    title: string;
    by: string;
    year: number;
    url?: string;
    topic: number;
    say: string;
    kind?: string;
    at: Vec;
  }[];
  links: [number, number][];
  topics: { name: string; field: number; at: Vec }[];
};
const R = 4,
  INK = "#1B1A18",
  FIRST = Math.min(...papers.map((p) => p.year)),
  LAST = Math.max(...papers.map((p) => p.year)),
  YEARS = Array.from({ length: LAST - FIRST + 1 }, (_, i) => FIRST + i);
const spots = papers.map((p) => new THREE.Vector3(...p.at).normalize()),
  pole = new THREE.Vector3(0, 1, 0);
/** Which papers refer to each one, oldest first. */
const fans = papers.map((_, i) =>
  links
    .filter((l) => l[1] === i)
    .map((l) => l[0])
    .sort((a, b) => papers[a].year - papers[b].year),
);
/** How thick a page is: thinner when the tallest pile would otherwise reach too far out. */
const named = fans.map((f) => f.length),
  PAGE = Math.min(0.022, 1.4 / Math.max(...named)),
  high = (i: number, year = LAST) => PAGE * (1 + fans[i].filter((k) => papers[k].year <= year).length);
/** Turns the globe so a place faces the visitor, with north still up: a little above the middle, or right in it once zoomed in. */
const turnTo = (v: THREE.Vector3, zoom = 1) => {
  const facing = (w: THREE.Vector3) =>
    new THREE.Quaternion().setFromUnitVectors(w, new THREE.Vector3(0, 0.26 * Math.max(0, 1 - (zoom - 1) / 2), 1).normalize());
  const yaw = new THREE.Quaternion().setFromAxisAngle(pole, -Math.atan2(v.x, v.z)),
    w = v.clone().applyQuaternion(yaw);
  return facing(w).multiply(yaw);
};
/** From one pile to another, higher the further it goes: from top to top, or from under them. */
function arc(a: number, b: number, tops = true) {
  const p = spots[a],
    q = spots[b],
    wide = p.angleTo(q),
    side = Math.sin(wide) || 1;
  return Array.from({ length: 29 }, (_, k) => {
    const t = k / 28;
    return p
      .clone()
      .multiplyScalar(Math.sin((1 - t) * wide) / side)
      .add(q.clone().multiplyScalar(Math.sin(t * wide) / side))
      .normalize()
      .multiplyScalar(R + (tops ? high(a) * (1 - t) + high(b) * t : 0) + Math.sin(Math.PI * t) * (0.06 + wide * 0.24));
  });
}

const FADE =
  "vec3 n = normalize(mat3(modelViewMatrix) * normalize(position)); vec4 m = modelViewMatrix * vec4(position, 1.0); float facing = dot(n, normalize(-m.xyz));";
/** The ball: pale, with its edge drawn a little darker, like a pencil drawing. */
const Ball = ({ onClick, onMove }: { onClick: (e: ThreeEvent<MouseEvent>) => void; onMove: () => void }) => {
  const m = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `varying float f; varying vec3 w; void main() { ${FADE} f = facing; w = n; gl_Position = projectionMatrix * m; }`,
        fragmentShader:
          "varying float f; varying vec3 w; void main() { float lit = clamp(dot(normalize(w), normalize(vec3(-0.45, 0.65, 0.62))), 0.0, 1.0); vec3 c = mix(vec3(0.875, 0.838, 0.765), vec3(0.985, 0.968, 0.935), smoothstep(0.0, 0.75, lit)); c = mix(vec3(0.42, 0.40, 0.36), c, smoothstep(0.0, 0.09, f)); gl_FragColor = vec4(c, 1.0); }",
      }),
    [],
  );
  return (
    <mesh
      material={m}
      onClick={onClick}
      onPointerMove={(e) => {
        e.stopPropagation();
        onMove();
      }}
    >
      <sphereGeometry args={[R, 96, 64]} />
    </mesh>
  );
};
const FLAT = new Float32Array(spots.flatMap((s) => [s.x, s.y, s.z]));
/**
 * The paper closest to a point on the ball, and the angle to it. The closest one has the largest dot product, which costs three
 * multiplications. Working out the angle to each of 585 papers for each of 15,000 dots froze the page for about a second as it opened.
 */
function closest(v: THREE.Vector3): [angle: number, paper: number] {
  let best = -2,
    who = 0;
  for (let k = 0, i = 0; i < FLAT.length; k++, i += 3) {
    const d = v.x * FLAT[i] + v.y * FLAT[i + 1] + v.z * FLAT[i + 2];
    if (d > best) {
      best = d;
      who = k;
    }
  }
  return [Math.acos(Math.min(1, best)), who];
}
/** Land and sea in dots. A dot is land when it is close to a paper, with a ragged shore. */
const DOTS = (() => {
  const n = 15000,
    at = new Float32Array(n * 3),
    land = new Float32Array(n),
    topic = new Float32Array(n),
    v = new THREE.Vector3(),
    gold = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n,
      r = Math.sqrt(1 - y * y);
    v.set(Math.cos(i * gold) * r, y, Math.sin(i * gold) * r);
    const [near, k] = closest(v),
      who = papers[k].topic;
    const shore = 0.25 + (0.05 * (Math.sin(v.x * 9 + v.y * 4) + Math.sin(v.y * 11 - v.z * 7) + Math.sin(v.z * 13 + v.x * 5))) / 1.6;
    land[i] = near < shore ? 1 : 0;
    topic[i] = who;
    at.set([v.x * (R + 0.012), v.y * (R + 0.012), v.z * (R + 0.012)], i * 3);
  }
  return { at, land, topic };
})();
/** Where each continent's name goes: near its middle, on land, clear of the papers. */
const NAMES = topics.map((t, k) => {
  const mid = new THREE.Vector3(...t.at).normalize(),
    v = new THREE.Vector3(),
    best = mid.clone();
  let top = -9;
  for (let i = 0; i < DOTS.land.length; i += 3) {
    if (!DOTS.land[i] || DOTS.topic[i] !== k) continue;
    v.fromArray(DOTS.at, i * 3).normalize();
    const s = Math.min(0.22, closest(v)[0]) - 0.3 * v.angleTo(mid);
    if (s > top) {
      top = s;
      best.copy(v);
    }
  }
  return best;
});
function Dots({ topic }: { topic: number }) {
  const { gl, size } = useThree(),
    made = useMemo(() => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(DOTS.at, 3));
      g.setAttribute("land", new THREE.BufferAttribute(DOTS.land, 1));
      g.setAttribute("topic", new THREE.BufferAttribute(DOTS.topic, 1));
      const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { scale: { value: 1 }, only: { value: -1 } },
        vertexShader: `attribute float land, topic; uniform float scale, only; varying float a; void main() { ${FADE} float mine = only < -0.5 ? 0.0 : abs(topic - only) < 0.5 ? 1.0 : -1.0; a = smoothstep(0.02, 0.45, facing) * mix(0.14, 0.42 + 0.4 * max(mine, 0.0) + 0.26 * min(mine, 0.0), land); gl_Position = projectionMatrix * m; gl_PointSize = scale * mix(0.0021, 0.0050 + 0.0012 * max(mine, 0.0), land) * (0.55 + 0.45 * facing); }`,
        fragmentShader:
          "varying float a; void main() { float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard; gl_FragColor = vec4(0.106, 0.102, 0.094, a * smoothstep(0.5, 0.36, d)); }",
      });
      return { g, m };
    }, []);
  useEffect(
    () => () => {
      made.g.dispose();
      made.m.dispose();
    },
    [made],
  );
  useFrame(() => {
    made.m.uniforms.scale.value = Math.min(size.width, size.height) * gl.getPixelRatio() * 1.35;
    made.m.uniforms.only.value = topic;
  });
  return <points geometry={made.g} material={made.m} raycast={() => null} />;
}
/** Every link at once, as hairlines that fade towards the edge of the ball. */
function Web({ year, strength }: { year: number; strength: number }) {
  const g = useMemo(
    () =>
      new THREE.BufferGeometry().setFromPoints(
        links
          .filter(([a]) => papers[a].year <= year)
          .flatMap(([a, b]) => {
            const p = arc(b, a, false);
            return p.slice(1).flatMap((v, i) => [p[i], v]);
          }),
      ),
    [year],
  );
  const m = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { strength: { value: 0 } },
        vertexShader: `varying float a; void main() { ${FADE} a = smoothstep(0.12, 0.75, facing); gl_Position = projectionMatrix * m; }`,
        fragmentShader: "uniform float strength; varying float a; void main() { gl_FragColor = vec4(0.106, 0.102, 0.094, a * strength); }",
      }),
    [],
  );
  useEffect(() => () => g.dispose(), [g]);
  useFrame((_, dt) => {
    const u = m.uniforms.strength;
    u.value += (strength - u.value) * (1 - Math.exp(-6 * Math.min(dt, 0.05)));
  });
  return <lineSegments geometry={g} material={m} raycast={() => null} />;
}

/** The closest a visitor can come: near enough to read a cover. */
const CLOSE = 14,
  CLOSE_PHONE = 20;
/** Stands the camera so the globe fills the free room. It walks up to the globe at first, then looks through a longer lens, so it never bumps into a pile. */
function Fit({
  zoom,
  still,
  grip,
}: {
  zoom: number;
  still: boolean;
  /** How far the globe turns for each pixel of a drag. */ grip: RefObject<number>;
}) {
  const {
      camera,
      size: { width: w, height: h },
    } = useThree(),
    now = useRef(zoom);
  useFrame((_, dt) => {
    now.current *= (zoom / now.current) ** (still ? 1 : 1 - Math.exp(-8 * Math.min(dt, 0.05)));
    const cam = camera as THREE.PerspectiveCamera,
      walk = Math.min(1.6, now.current),
      k = (Math.min(w, h) * 0.38 * walk * 2 * Math.tan((FOV * Math.PI) / 360)) / h;
    cam.position.set(0, 0, R * Math.sqrt(1 + 1 / k ** 2));
    cam.lookAt(0, 0.25 / now.current, 0);
    cam.zoom = now.current / walk;
    cam.updateProjectionMatrix();
    grip.current = (2 * (cam.position.z - R)) / (h * cam.projectionMatrix.elements[5] * R);
  });
  return null;
}
type Spin = { q: THREE.Quaternion; to?: THREE.Quaternion; idle: boolean };
function Turning({
  spin,
  still,
  held,
  children,
}: {
  spin: RefObject<Spin>;
  still: boolean;
  /** Asked not to turn by itself. */ held: boolean;
  children: ReactNode;
}) {
  const group = useRef<THREE.Group>(null!),
    step = useMemo(() => new THREE.Quaternion(), []);
  useFrame((_, dt) => {
    const s = spin.current,
      d = Math.min(dt, 0.05);
    if (s.to) {
      s.q.slerp(s.to, still ? 1 : 1 - Math.exp(-3.2 * d));
      if (s.q.angleTo(s.to) < 0.004) s.to = undefined;
    } else if (s.idle && !still && !held) s.q.multiply(step.setFromAxisAngle(pole, d * 0.035));
    group.current.quaternion.copy(s.q);
  });
  return <group ref={group}>{children}</group>;
}

/** All pages of all piles. The page at the bottom is the paper itself, and each one above it is a paper that refers to it. */
const PAGES = papers.flatMap((p, i) => [{ i, n: 0, year: p.year }, ...fans[i].map((k, n) => ({ i, n: n + 1, year: papers[k].year }))]);
const basis = spots.map((v) => {
  const east = new THREE.Vector3().crossVectors(pole, v).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(
    new THREE.Matrix4().makeBasis(east, v, new THREE.Vector3().crossVectors(east, v).normalize()),
  );
});
function Piles({
  year,
  shade,
  dark,
  still,
  onPick,
  onOver,
}: {
  year: number;
  shade: (i: number) => number;
  dark: boolean[];
  still: boolean;
  onPick: (i: number) => void;
  onOver: (i: number) => void;
}) {
  const mesh = useRef<THREE.InstancedMesh>(null!),
    hits = useRef<THREE.InstancedMesh>(null!),
    size = useMemo(() => new Float32Array(PAGES.length).fill(still ? 1 : 0), [still]),
    tone = useMemo(() => new Float32Array(PAGES.length).fill(1), []),
    time = useRef(0),
    o = useMemo(() => new THREE.Object3D(), []),
    c = useMemo(() => ["#E4DBCA", "#FFFDF8", "#C9BFAC", INK, "#55514A", INK].map((s) => new THREE.Color(s)), []);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05),
      k = still ? 1 : 1 - Math.exp(-9 * d);
    time.current += d;
    PAGES.forEach((p, j) => {
      const there = p.year <= year && (still || time.current > p.n * 0.03 + (p.i % 12) * 0.03) ? 1 : 0,
        lit = shade(p.i);
      size[j] += (there - size[j]) * k;
      tone[j] += (lit - tone[j]) * k;
      // A pile laid by hand is never quite straight.
      const s = size[j],
        sway = p.n ? Math.sin(p.i * 7.3 + p.n * 2.4) : 0;
      o.position.copy(spots[p.i]).multiplyScalar(R + 0.01 + (p.n + 0.5) * PAGE + (1 - s) * 0.5);
      o.quaternion.copy(basis[p.i]).multiply(new THREE.Quaternion().setFromAxisAngle(pole, sway * 0.13));
      o.scale.set(0.235 * s, PAGE * 0.8 * s, 0.31 * s);
      if (s < 0.01) o.scale.setScalar(0.0001);
      o.updateMatrix();
      mesh.current.setMatrixAt(j, o.matrix);
      const full = c[(dark[p.i] ? 2 : 0) + 1 + (p.n % 2)];
      mesh.current.setColorAt(j, c[5].lerpColors(c[0], full, tone[j]));
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    mesh.current.instanceColor!.needsUpdate = true;
  });
  useLayoutEffect(() => {
    papers.forEach((p, i) => {
      const h = high(i, year),
        here = p.year <= year;
      o.position.copy(spots[i]).multiplyScalar(R + h / 2);
      o.quaternion.copy(basis[i]);
      o.scale.set(0.42, h + 0.2, 0.46);
      if (!here) o.scale.setScalar(0.0001);
      o.updateMatrix();
      hits.current.setMatrixAt(i, o.matrix);
    });
    hits.current.instanceMatrix.needsUpdate = true;
    hits.current.computeBoundingSphere();
  }, [year, o]);
  return (
    <>
      <instancedMesh ref={mesh} args={[undefined, undefined, PAGES.length]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshLambertMaterial toneMapped={false} onBeforeCompile={outline} />
      </instancedMesh>
      <instancedMesh
        ref={hits}
        args={[undefined, undefined, papers.length]}
        frustumCulled={false}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.delta < 6) onPick(e.instanceId!);
        }}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          if (e.pointerType === "mouse") onOver(e.instanceId!);
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          onOver(-1);
          document.body.style.cursor = "";
        }}
      >
        <boxGeometry />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </instancedMesh>
    </>
  );
}
/** One chosen link. It is drawn from the older paper to the newer one, and a bead keeps running that way. */
function Link({ from, to, strong, still, late }: { from: number; to: number; strong: boolean; still: boolean; late: number }) {
  const bead = useRef<THREE.Mesh>(null!),
    curve = useMemo(() => new THREE.CatmullRomCurve3(arc(from, to)), [from, to]),
    tube = useMemo(() => new THREE.TubeGeometry(curve, 48, strong ? 0.022 : 0.011, 8), [curve, strong]),
    time = useRef(-late),
    full = tube.index!.count;
  useEffect(() => () => tube.dispose(), [tube]);
  useFrame((_, dt) => {
    time.current += Math.min(dt, 0.05);
    const t = still ? 1 : Math.min(1, Math.max(0, time.current / 0.55));
    tube.setDrawRange(0, Math.ceil(((1 - (1 - t) ** 3) * full) / 48) * 48);
    bead.current.visible = !still && t === 1;
    if (bead.current.visible) curve.getPoint((time.current * 0.28) % 1, bead.current.position);
  });
  return (
    <>
      <mesh geometry={tube} raycast={() => null}>
        <meshBasicMaterial color={strong ? INK : "#6F6B64"} toneMapped={false} />
      </mesh>
      <mesh ref={bead} visible={false} raycast={() => null}>
        <sphereGeometry args={[strong ? 0.05 : 0.038, 12, 8]} />
        <meshBasicMaterial color={INK} toneMapped={false} />
      </mesh>
    </>
  );
}

export type Playable = Record<string, { href: string; name: string; about?: string; card?: string }>;
/** The paper someone typed the name of. Several differ only in their capitals, such as RAFT and Raft, so the name as written is looked for first. */
const called = (typed: string) => {
  const name = typed.trim(),
    low = name.toLowerCase(),
    exact = papers.findIndex((p) => p.short === name || p.title === name);
  return exact >= 0 ? exact : papers.findIndex((p) => p.short.toLowerCase() === low || p.title.toLowerCase() === low);
};
/** Whether a longer name starts the same way, as AdamW does after Adam. Then we wait for the rest, or for Enter. */
const longer = (typed: string) => {
  const low = typed.trim().toLowerCase();
  return papers.some((p) => p.short.length > low.length && p.short.toLowerCase().startsWith(low));
};
const byName = (a: number, b: number) => named[b] - named[a];
/** The most papers in any one year. */
const MOST = Math.max(...YEARS.map((y) => papers.filter((q) => q.year === y).length));
/** The next year in which a paper came out. Most years before 2012 have none, so playing skips them. */
const nextYear = (y: number) => YEARS.find((k) => k > y && papers.some((q) => q.year === k)) ?? LAST;
export default function Globe({ playable }: { playable: Playable }) {
  const device = useDevice(),
    [pick, setPick] = useState(-1),
    [over, setOver] = useState(-1),
    [topic, setTopic] = useState(-1),
    [year, setYear] = useState(LAST),
    [running, setRunning] = useState(false),
    [held, setHeld] = useState(false),
    [tour, setTour] = useState(-1),
    [asked, setAsked] = useState(""),
    [zoom, setZoom] = useState(1),
    [all, setAll] = useState(false);
  const box = useRef<HTMLDivElement>(null),
    panel = useRef<HTMLDivElement>(null),
    last = useRef([0, 0]),
    dark = useMemo(() => papers.map((p) => !!playable[p.id]), [playable]);
  const spin = useRef<Spin>({ q: turnTo(spots[papers.findIndex((p) => p.id === "1706.03762")]), idle: true });
  const goal = useRef(-1),
    grip = useRef(0),
    scene = useRef<HTMLDivElement>(null),
    fingers = useRef(new Map<number, [number, number]>()),
    nearNow = useRef(1),
    [covers, setCovers] = useState<number[]>([]);
  useEffect(() => {
    nearNow.current = zoom;
  }, [zoom]);
  const most = () => (innerWidth < 700 ? CLOSE_PHONE : CLOSE);
  /** Comes closer or steps back. Coming closer always leads to a paper: the chosen one, or the nearest to where the visitor points, until they point elsewhere. */
  const go = (by: number, at: [number, number] = [0, 0]) => {
    const next = Math.min(most(), Math.max(1, nearNow.current * by));
    if (next === nearNow.current) return;
    const closer = by > 1;
    nearNow.current = next;
    setZoom(next);
    setTour(-1);
    setOver(-1);
    spin.current.idle = next === 1 && pick < 0 && topic < 0;
    if (next === 1) goal.current = -1;
    else if (goal.current < 0 && closer) {
      const [x, y] = at.map((d) => Math.sin(Math.max(-1.2, Math.min(1.2, d * grip.current)))),
        there = new THREE.Vector3(x, -y, Math.sqrt(Math.max(0, 1 - x * x - y * y)))
          .normalize()
          .applyQuaternion(spin.current.q.clone().invert());
      goal.current =
        pick >= 0
          ? pick
          : papers.reduce((a, q, k) => (q.year <= year && (a < 0 || spots[k].angleTo(there) < spots[a].angleTo(there)) ? k : a), -1);
    }
    if (goal.current >= 0) spin.current.to = turnTo(spots[goal.current], next);
  };
  const goNow = useRef(go);
  useEffect(() => {
    goNow.current = go;
  });
  // The wheel zooms at the top of the page. All the way out, it scrolls on to the list below, so nobody gets stuck on the globe.
  useEffect(() => {
    const el = scene.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      const closer = e.deltaY < 0;
      if (!e.ctrlKey && ((closer && scrollY > 4) || (!closer && nearNow.current <= 1))) return;
      if (!closer && nearNow.current <= 1) return e.preventDefault();
      e.preventDefault();
      const b = el.getBoundingClientRect(),
        d = Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1)));
      goNow.current(Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0022)), [e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2]);
    };
    const two = (e: TouchEvent) => {
      if (e.touches.length > 1) e.preventDefault();
    };
    el.addEventListener("wheel", wheel, { passive: false });
    el.addEventListener("touchstart", two, { passive: false });
    el.addEventListener("touchmove", two, { passive: false });
    return () => {
      el.removeEventListener("wheel", wheel);
      el.removeEventListener("touchstart", two);
      el.removeEventListener("touchmove", two);
    };
  }, [device?.gl]);
  const clear = () => {
    setTour(-1);
    setOver(-1);
    setRunning(false);
    setAll(false);
    panel.current?.scrollTo({ top: 0 });
    if (innerWidth < innerHeight * 1.05 && scrollY > 200) scrollTo({ top: 0, behavior: device?.still ? "instant" : "smooth" });
  };
  const choose = (i: number) => {
    clear();
    setPick(i);
    if (i >= 0) {
      if (papers[i].year > year) setYear(LAST);
      goal.current = i;
      spin.current.to = turnTo(spots[i], nearNow.current);
    }
    spin.current.idle = i < 0 && topic < 0 && nearNow.current === 1;
    history.replaceState(null, "", i < 0 ? location.pathname : `#${papers[i].id}`);
  };
  const visit = (t: number) => {
    clear();
    setPick(-1);
    setTopic(t);
    goal.current = -1;
    setZoom(1);
    nearNow.current = 1;
    spin.current.idle = t < 0;
    if (t >= 0) {
      spin.current.to = turnTo(new THREE.Vector3(...topics[t].at));
      setYear(LAST);
    }
    history.replaceState(null, "", location.pathname);
  };
  useEffect(() => {
    const open = () => {
      const i = papers.findIndex((p) => p.id === location.hash.slice(1));
      setPick(i);
      if (i >= 0) spin.current = { q: turnTo(spots[i]), idle: false };
    };
    open();
    addEventListener("hashchange", open);
    return () => removeEventListener("hashchange", open);
  }, []);
  // The panel's words are replaced when something is chosen, and the button that was pressed goes with them. The keyboard carries on from the new heading.
  const place = useRef(false);
  useEffect(() => {
    if (place.current) panel.current?.querySelector("h1")?.focus({ preventScroll: true });
    place.current = true;
  }, [pick, topic]);
  // Left alone, the globe visits one playground after another, so a visitor sees what a line means before touching anything.
  const resting = !held && pick < 0 && topic < 0 && over < 0 && !running && zoom === 1 && year === LAST && !!device && !device.still;
  useEffect(() => {
    if (!resting) return;
    const list = papers
      .map((_, i) => i)
      .filter((i) => dark[i] && named[i] > 2)
      .sort(byName);
    let n = 0;
    const next = () => {
      if (document.hidden || !spin.current.idle) return;
      const i = list[n++ % list.length];
      setTour(i);
      spin.current.to = turnTo(spots[i]);
    };
    const first = setTimeout(next, 2600),
      then = setInterval(next, 7000);
    return () => {
      clearTimeout(first);
      clearInterval(then);
    };
  }, [resting, dark]);
  // The field grows by one year at a time.
  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => (year < LAST ? setYear(nextYear(year)) : setRunning(false)), year >= LAST ? 0 : year < 2012 ? 450 : 1050);
    return () => clearTimeout(t);
  }, [running, year]);
  useEffect(() => {
    const back = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (pick >= 0 || topic >= 0)) pick >= 0 ? choose(-1) : visit(-1);
    };
    addEventListener("keydown", back);
    return () => removeEventListener("keydown", back);
  });

  const shown = pick >= 0 ? pick : over >= 0 ? over : topic < 0 && resting ? tour : -1,
    live = (i: number) => papers[i].year <= year;
  const [before, after] = useMemo(
    () => [
      links
        .filter((l) => l[0] === shown)
        .map((l) => l[1])
        .sort(byName),
      fans[shown] ? [...fans[shown]].filter((k) => papers[k].year <= year).sort(byName) : [],
    ],
    [shown, year],
  );
  const near = useMemo(() => new Set([shown, ...before, ...after]), [shown, before, after]);
  const shade = (i: number) => (shown >= 0 ? (near.has(i) ? 1 : 0.12) : topic >= 0 ? (papers[i].topic === topic ? 1 : 0.12) : 1);
  const tag = (i: number, extra?: Partial<Tag>): Tag => ({
    key: papers[i].id,
    name: papers[i].short,
    at: spots[i]
      .clone()
      .multiplyScalar(R + high(i, year))
      .toArray() as Vec,
    round: true,
    ...extra,
  });
  const order = useMemo(() => papers.map((_, i) => i).sort((a, b) => +dark[b] - +dark[a] || byName(a, b)), [dark]),
    lands = topics.map((t, i): Tag => ({
      key: t.name,
      name: t.name,
      at: NAMES[i]
        .clone()
        .multiplyScalar(R + 0.02)
        .toArray() as Vec,
      round: true,
      below: true,
      topic: true,
      strong: i === topic,
    }));
  const tags = (
    shown >= 0
      ? [
          tag(shown, { strong: true, more: `${papers[shown].year}` }),
          ...[...new Set([...before, ...after])].slice(0, 16).map((i) => tag(i)),
        ]
      : topic >= 0
        ? [lands[topic], ...order.filter((i) => papers[i].topic === topic && live(i)).map((i) => tag(i))]
        : [
            ...lands,
            ...order
              .filter(live)
              .slice(0, zoom > 1.5 ? 71 : 14)
              .map((i) => tag(i)),
          ]
  ).filter((t) => !covers.some((i) => papers[i].id === t.key));
  /** The first few of a list of papers, by their short names. */
  const few = (l: number[]) =>
    `${l
      .slice(0, 3)
      .map((k) => papers[k].short)
      .join(", ")}${l.length > 3 ? ` and ${l.length - 3} more` : ""}`;
  const sheets = useMemo(
    () =>
      papers.map((q, i): Sheet => {
        const old = links
            .filter((l) => l[0] === i)
            .map((l) => l[1])
            .sort(byName),
          young = fans[i].filter((k) => papers[k].year <= year),
          n = young.length;
        return {
          at: spots[i].clone().multiplyScalar(R + 0.013 + (n + 0.95) * PAGE),
          turn: basis[i].clone().multiply(new THREE.Quaternion().setFromAxisAngle(pole, n ? Math.sin(i * 7.3 + n * 2.4) * 0.13 : 0)),
          wide: 0.235,
          cover: {
            name: q.short,
            topic: topics[q.topic].name,
            year: q.year,
            about: playable[q.id]?.about ?? q.say,
            title: q.title,
            by: q.by,
            open: dark[i],
            links: [
              ...(old.length ? [["Refers to", few(old)] as [string, string]] : []),
              ...(fans[i].length ? [["Referred to by", few([...fans[i]].sort(byName))] as [string, string]] : []),
            ],
          },
        };
      }),
    [year, playable, dark],
  );
  const p = papers[pick],
    play = p && playable[p.id],
    open = p && (p.url ?? `https://arxiv.org/abs/${p.id}`),
    [older, newer] = useMemo(
      () => [
        links
          .filter((l) => l[0] === pick)
          .map((l) => l[1])
          .sort(byName),
        pick < 0 ? [] : [...fans[pick]].sort(byName),
      ],
      [pick],
    );
  const row = (i: number, about = false) => (
    <li key={i}>
      <button onClick={() => choose(i)} onPointerEnter={(e) => e.pointerType === "mouse" && setOver(i)} onPointerLeave={() => setOver(-1)}>
        <b>{papers[i].short}</b>
        {dark[i] && <em>Playground</em>}
        <span>{papers[i].year}</span>
        {about && <small>{papers[i].say}</small>}
      </button>
    </li>
  );
  const rows = (of: number[], name: string, strong = false) =>
    of.length > 0 && (
      <div className="refs">
        <h2>
          <i data-strong={strong || undefined} />
          {name}
          <span>{of.length}</span>
        </h2>
        <ul>{of.slice(0, all ? undefined : 5).map((i) => row(i))}</ul>
      </div>
    );
  const count = papers.filter((_, i) => live(i)).length;
  return (
    <section className="atlas" aria-label="A globe of papers" data-close={zoom > 1.2 || undefined}>
      <div className="atlas-panel" ref={panel}>
        {p ? (
          <>
            <button className="link back" onClick={() => choose(-1)}>
              {topic >= 0 ? topics[topic].name : "All papers"}
            </button>
            <div aria-live="polite" className="atlas-paper">
              <h1 tabIndex={-1}>{p.short}</h1>
              <p className="lead">{p.say}</p>
              <p className="tag">
                {p.title}. {p.by}, {p.year}.
              </p>
            </div>
            {play?.card && (
              <a className="shot" href={play.href} tabIndex={-1} aria-hidden="true">
                <img src={play.card} alt="" width={640} height={400} />
              </a>
            )}
            <div className="go">
              {play ? (
                <>
                  <a className="button" href={play.href}>
                    Walk inside
                  </a>
                  <a href={open}>Read the paper</a>
                </>
              ) : p.kind ? (
                <>
                  <a className="button" href={`/your-paper#play=%22${p.kind}%22`}>
                    Try one like it
                  </a>
                  <a href={open}>Read the paper</a>
                </>
              ) : (
                <a className="button" href={open}>
                  Read the paper
                </a>
              )}
            </div>
            {!play && p.kind && (
              <p className="tag">A small working model of the same kind, not this paper&apos;s own. It runs on your device.</p>
            )}
            {rows(older, "Refers to", true)}
            {rows(newer, "Referred to by")}
            {!all && Math.max(older.length, newer.length) > 5 && (
              <button className="link more-rows" onClick={() => setAll(true)}>
                Show all {older.length + newer.length}
              </button>
            )}
            <p className="tag">
              Taken from the papers&apos; own reference lists. Only the {papers.length} papers on this globe are counted.
            </p>
          </>
        ) : topic >= 0 ? (
          <>
            <button className="link back" onClick={() => visit(-1)}>
              All topics
            </button>
            <h1 tabIndex={-1}>{topics[topic].name}</h1>
            <div className="refs">
              <ul>{order.filter((i) => papers[i].topic === topic).map((i) => row(i, true))}</ul>
            </div>
          </>
        ) : (
          <>
            <h1 tabIndex={-1}>How papers connect</h1>
            <p className="lead">Every pile is a paper. It gets one more page for each paper here that refers to it.</p>
            <label className="map-find">
              Find one
              <input
                name="paper"
                autoComplete="off"
                list="map-papers"
                value={asked}
                placeholder="Transformer, Raft, YOLO…"
                onChange={(e) => {
                  const v = e.target.value,
                    i = called(v),
                    typing = /^insertText|^delete/.test((e.nativeEvent as InputEvent).inputType ?? ""),
                    found = i >= 0 && !(typing && longer(v));
                  setAsked(found ? "" : v);
                  if (found) choose(i);
                }}
                onKeyDown={(e) => {
                  const i = e.key === "Enter" ? called(asked) : -1;
                  if (i >= 0) {
                    setAsked("");
                    choose(i);
                  }
                }}
              />
            </label>
            <datalist id="map-papers">
              {papers.map((q) => (
                <option key={q.id} value={q.short}>
                  {q.title}
                </option>
              ))}
            </datalist>
            <div className="refs">
              <h2>Or pick a topic</h2>
              {fields.map((f, k) => (
                <section className="branch" key={f}>
                  <h3>
                    {f}
                    <span>{papers.filter((q) => topics[q.topic].field === k).length}</span>
                  </h3>
                  <ul className="topics">
                    {topics.map(
                      (t, i) =>
                        t.field === k && (
                          <li key={t.name}>
                            <button onClick={() => visit(i)}>
                              <b>{t.name}</b>
                              <span>{papers.filter((q) => q.topic === i).length}</span>
                            </button>
                          </li>
                        ),
                    )}
                  </ul>
                </section>
              ))}
            </div>
            <p className="key">
              <i data-dark />
              Dark piles open as playgrounds. Zoom in to read any cover.
            </p>
          </>
        )}
      </div>
      <div className="atlas-stage">
        {device && !device.gl && <p className="atlas-none">This browser can&apos;t show 3D. The topics and the search still work.</p>}
        {device?.gl && (
          <>
            <div
              className="atlas-scene"
              ref={scene}
              role="img"
              aria-label={`A globe of ${papers.length} papers, with lines between those that refer to each other. Everything on it can also be reached from the topics and the search.`}
              onPointerDown={(e) => {
                last.current = [e.clientX, e.clientY];
                if (e.pointerType === "touch") fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
              }}
              onPointerUp={(e) => fingers.current.delete(e.pointerId)}
              onPointerCancel={(e) => fingers.current.delete(e.pointerId)}
              onPointerLeave={(e) => fingers.current.delete(e.pointerId)}
              onPointerMove={(e) => {
                const f = fingers.current;
                if (f.size === 2 && f.has(e.pointerId)) {
                  const span = () => {
                      const [a, b] = [...f.values()];
                      return Math.hypot(a[0] - b[0], a[1] - b[1]);
                    },
                    was = span();
                  f.set(e.pointerId, [e.clientX, e.clientY]);
                  const [a, b] = [...f.values()],
                    r = e.currentTarget.getBoundingClientRect();
                  last.current = [e.clientX, e.clientY];
                  if (was > 10) go(span() / was, [(a[0] + b[0]) / 2 - r.left - r.width / 2, (a[1] + b[1]) / 2 - r.top - r.height / 2]);
                  return;
                }
                if (f.has(e.pointerId)) f.set(e.pointerId, [e.clientX, e.clientY]);
                if (!e.buttons && Math.hypot(e.clientX - last.current[0], e.clientY - last.current[1]) > 24) {
                  last.current = [e.clientX, e.clientY];
                  goal.current = pick;
                }
                if (e.buttons !== 1 || !e.isPrimary) return;
                const s = spin.current,
                  dx = e.clientX - last.current[0],
                  dy = e.clientY - last.current[1];
                last.current = [e.clientX, e.clientY];
                if (Math.abs(dx) + Math.abs(dy) < 1) return;
                s.idle = false;
                s.to = undefined;
                goal.current = -1;
                setTour(-1);
                const by = Math.min(0.006, grip.current || 0.006);
                s.q
                  .premultiply(
                    new THREE.Quaternion().setFromEuler(
                      new THREE.Euler(e.pointerType === "touch" && nearNow.current < 1.2 ? 0 : dy * by * 0.9, 0, 0),
                    ),
                  )
                  .multiply(new THREE.Quaternion().setFromAxisAngle(pole, dx * by));
              }}
            >
              <Canvas flat dpr={[1, 2]} camera={{ fov: FOV, near: 0.1, far: 200 }}>
                <Fit {...{ zoom, grip }} still={device.still} />
                <hemisphereLight args={["#FFFDF8", "#C9C3B6", 2.3]} />
                <directionalLight position={[-5, 8, 7]} intensity={1.5} />
                <Turning spin={spin} still={device.still} held={held}>
                  <Ball
                    onClick={(e) => {
                      e.stopPropagation();
                      if (e.delta < 6 && pick >= 0) choose(-1);
                    }}
                    onMove={() => over >= 0 && setOver(-1)}
                  />
                  <Dots topic={topic >= 0 ? topic : -1} />
                  <Web year={year} strength={(shown >= 0 || topic >= 0 ? 0.05 : 0.17) / Math.max(1, zoom / 2)} />
                  <Piles {...{ year, shade, dark, onPick: choose, onOver: setOver }} still={device.still} />
                  {shown >= 0 &&
                    zoom < 3.5 && [
                      ...before.map((i, k) => (
                        <Link key={`${shown}b${i}`} from={i} to={shown} strong still={device.still} late={k * 0.05} />
                      )),
                      ...after.map((i, k) => (
                        <Link key={`${shown}a${i}`} from={shown} to={i} strong={false} still={device.still} late={0.35 + k * 0.05} />
                      )),
                    ]}
                  <Covers sheets={sheets} show={(i) => live(i) && shade(i) === 1} shown={setCovers} />
                  <TagPins tags={tags} box={box} top={8} />
                </Turning>
              </Canvas>
            </div>
            <TagWords tags={tags} box={box} />
            <div className="zoom" role="group" aria-label="Globe controls">
              <button aria-label="Closer" disabled={zoom >= (device && innerWidth < 700 ? CLOSE_PHONE : CLOSE)} onClick={() => go(1.7)}>
                +
              </button>
              <button aria-label="Further away" disabled={zoom <= 1} onClick={() => go(1 / 1.7)}>
                −
              </button>
              {!device?.still && (
                <button className="play" aria-label={held ? "Let the globe turn" : "Stop the globe turning"} onClick={() => setHeld(!held)}>
                  <i data-on={!held} aria-hidden="true" />
                </button>
              )}
            </div>
          </>
        )}
        <div className="timeline">
          <button
            className="button quiet"
            onClick={() => {
              if (running) return setRunning(false);
              setPick(-1);
              setTopic(-1);
              clear();
              spin.current.idle = true;
              if (device?.still) return setYear(year === LAST ? FIRST : nextYear(year));
              setYear(year === LAST ? FIRST : year);
              setRunning(true);
            }}
          >
            {running ? "Stop" : "Watch it grow"}
          </button>
          <div className="yearline">
            <ol aria-hidden="true" style={{ "--most": MOST } as React.CSSProperties}>
              {YEARS.map((y) => (
                <li key={y} data-on={y <= year || undefined}>
                  {Array.from({ length: papers.filter((q) => q.year === y).length }, (_, i) => (
                    <i key={i} />
                  ))}
                </li>
              ))}
            </ol>
            <input
              type="range"
              aria-label="Papers up to this year"
              min={FIRST}
              max={LAST}
              value={year}
              aria-valuetext={`${year}, ${count} papers`}
              onChange={(e) => {
                setRunning(false);
                const y = +e.target.value;
                setYear(y);
                if (pick >= 0 && papers[pick].year > y) choose(-1);
              }}
            />
            <p aria-hidden="true">
              <span>{FIRST}</span>
              <span>{LAST}</span>
            </p>
          </div>
          <p className="now">
            <b>{year}</b>
            {count} paper{count === 1 ? "" : "s"}
          </p>
        </div>
      </div>
    </section>
  );
}
