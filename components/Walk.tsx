"use client";
import type { Level } from "../lib/levels";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Fragment, type RefObject, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { walkedTo } from "../lib/count";
import * as THREE from "three";
import { fit, FOV, type Pose, type Room, stand } from "../lib/camera";
import type { Arc, Box, Panel, Pick, Stop, Walk as Path } from "../lib/scene";
import { DARK, GREY, MID, PALE } from "../lib/scene";
import { open } from "./Voice";

const TAN = Math.tan((FOV * Math.PI) / 360),
  ease = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
type View = { focus: number; back: number; deep: number };

/** Things fade in ahead, and fade out once the visitor has walked past them. */
const seen = (z: number, v: View) => ease(2.3, 1.05, z - v.focus) * ease(-v.deep - 2.5, -v.deep, z - v.focus);

function Picture({ panel, view, onWord }: { panel: Panel; view: RefObject<View>; onWord: (i: number, z: number) => void }) {
  const material = useRef<THREE.MeshBasicMaterial>(null!),
    mesh = useRef<THREE.Mesh>(null!);
  const map = useMemo(() => {
    const t = new THREE.CanvasTexture(panel.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [panel.canvas]);
  useEffect(() => () => map.dispose(), [map]);
  useFrame(() => {
    material.current.opacity = seen(panel.z, view.current);
    mesh.current.visible = material.current.opacity > 0.01;
  });
  const tap =
    panel.word === undefined
      ? {}
      : {
          onClick: () => Math.abs(view.current.focus - panel.z) < 1 && onWord(panel.word!, panel.z),
          onPointerOver: () => {
            document.body.style.cursor = "pointer";
          },
          onPointerOut: () => {
            document.body.style.cursor = "";
          },
        };
  return (
    <mesh ref={mesh} position={[panel.x, panel.y, panel.z]} renderOrder={panel.top ? 1 : 0} {...tap}>
      <planeGeometry args={[panel.w, panel.h]} />
      <meshBasicMaterial ref={material} map={map} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}
function Curve({ arc, view }: { arc: Arc; view: RefObject<View> }) {
  const material = useRef<THREE.MeshBasicMaterial>(null!),
    mesh = useRef<THREE.Mesh>(null!);
  const geometry = useMemo(() => {
    const a = new THREE.Vector3(...arc.from),
      b = new THREE.Vector3(...arc.to),
      up = new THREE.Vector3(0, arc.lift * 1.33, 0);
    // A word looking at itself still needs a visible loop.
    const side = a.distanceTo(b) < 0.01 ? 0.45 : 0;
    const curve = new THREE.CubicBezierCurve3(
      a,
      a
        .clone()
        .add(up)
        .add(new THREE.Vector3(-side, 0, 0)),
      b
        .clone()
        .add(up)
        .add(new THREE.Vector3(side, 0, 0)),
      b,
    );
    return new THREE.TubeGeometry(curve, 40, (0.012 + arc.weight * 0.085) * (arc.faint ? 0.6 : 1), 8);
  }, [arc]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useFrame(() => {
    material.current.opacity =
      seen(arc.from[2], view.current) * (arc.faint ? 0.1 + arc.weight * 0.2 : 0.3 + 0.7 * Math.min(1, arc.weight * 1.6));
    mesh.current.visible = material.current.opacity > 0.01;
  });
  return (
    <mesh ref={mesh} geometry={geometry}>
      <meshBasicMaterial ref={material} color={DARK} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Solid({ box, view }: { box: Box; view: RefObject<View> }) {
  const group = useRef<THREE.Group>(null!),
    face = useRef<THREE.MeshBasicMaterial>(null!),
    line = useRef<THREE.LineBasicMaterial>(null!);
  const { w, h, d } = box,
    [body, edges] = useMemo(() => {
      const g = new THREE.BoxGeometry(w, h, d);
      return [g, new THREE.EdgesGeometry(g)] as const;
    }, [w, h, d]);
  useEffect(
    () => () => {
      body.dispose();
      edges.dispose();
    },
    [body, edges],
  );
  useFrame(() => {
    const o = seen(box.z, view.current);
    group.current.visible = o > 0.01;
    face.current.opacity = o * (box.lit ? 0.9 : 0.82);
    line.current.opacity = o * (box.lit ? 1 : 0.75);
  });
  return (
    <group ref={group} position={[box.x, box.y, box.z]}>
      <mesh geometry={body}>
        <meshBasicMaterial ref={face} color={box.lit ? GREY : PALE} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      <lineSegments geometry={edges}>
        <lineBasicMaterial ref={line} color={DARK} transparent depthWrite={false} toneMapped={false} />
      </lineSegments>
    </group>
  );
}

/** Specks drifting along the path show which way the data goes, or the correction on its way back. */
function Flow({ view, end, still }: { view: RefObject<View>; end: number; still: boolean }) {
  const points = useRef<THREE.Points>(null!),
    N = 500;
  // Spread evenly in a wide tube around the path, clear of what stands in the middle.
  const home = useMemo(
    () =>
      Float32Array.from({ length: N * 3 }, (_, i) => {
        const k = Math.floor(i / 3),
          a = k * 2.39996,
          r = 5 + ((k * 0.7548) % 1) * 9;
        return i % 3 === 2 ? ((k * 0.5698) % 1) * end : r * (i % 3 ? Math.sin(a) * 0.7 : Math.cos(a));
      }),
    [end],
  );
  useFrame((_, dt) => {
    if (still) return;
    const p = points.current.geometry.attributes.position,
      move = Math.min(dt, 0.05) * (view.current.back > 0.5 ? 6 : -1.6);
    for (let i = 2; i < N * 3; i += 3) {
      const z = p.array[i] + move;
      p.array[i] = z < end ? 4 : z > 4 ? end : z;
    }
    p.needsUpdate = true;
    (points.current.material as THREE.PointsMaterial).size = 0.045 + view.current.back * 0.03;
  });
  return (
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[home, 3]} />
      </bufferGeometry>
      <pointsMaterial color={MID} size={0.045} transparent opacity={0.7} depthWrite={false} />
    </points>
  );
}

function Rig({
  stop,
  corners,
  room,
  view,
  turn,
  still,
}: {
  stop: Stop;
  corners: THREE.Vector3[];
  room: Room | null;
  view: RefObject<View>;
  turn: RefObject<[number, number]>;
  still: boolean;
}) {
  const { camera, size } = useThree(),
    { width: w, height: h } = size,
    tall = w < h * 1.05;
  type Seat = Pose & { back: number; deep: number; x: number; y: number };
  const at = useRef<Seat | null>(null),
    speed = useRef<Partial<Seat>>({});
  const goal = useMemo(() => {
    // Leave room for the words: on the left of a wide window, at the bottom of a tall one.
    const free = tall ? [0.86, 0.5] : [0.62, 0.8],
      far = Math.max(stop.wide / (2 * TAN * (w / h) * free[0]), stop.tall / (2 * TAN * free[1]));
    const pose = { z: stop.z, far, side: stop.side ?? 0, tilt: stop.tilt ?? 0.05, ahead: stop.ahead ?? 0 };
    const placed = room && corners.length ? fit(pose, corners, room, w, h) : { x: tall ? 0 : -w * 0.17, y: tall ? h * 0.2 : 0 };
    return { ...pose, ...placed, back: stop.back ? 1 : 0, deep: stop.deep ?? 3 };
  }, [stop, corners, room, w, h, tall]);
  useFrame((_, delta) => {
    const cam = camera as THREE.PerspectiveCamera,
      jump = still || !at.current,
      dt = Math.min(delta, 0.05),
      stiff = 5.2;
    const a = (at.current ??= { ...goal });
    // A spring without bounce: it sets off gently, settles gently, and carries its speed if the visitor changes their mind.
    for (const key of Object.keys(goal) as (keyof Seat)[]) {
      const v = jump ? 0 : (speed.current[key] ?? 0) + (stiff * stiff * (goal[key] - a[key]) - 2 * stiff * (speed.current[key] ?? 0)) * dt;
      speed.current[key] = v;
      a[key] = jump ? goal[key] : a[key] + v * dt;
    }
    Object.assign(view.current, { focus: a.z, back: a.back, deep: a.deep });
    stand(cam, a, a.side + turn.current[0], a.tilt + turn.current[1]);
    cam.setViewOffset(w, h, a.x, a.y, w, h);
  });
  return null;
}

/** Without 3D: the same pictures and lines in the same places, drawn flat. Things further along sit up and to the right. */
function Flat({ panels, arcs, boxes, stop }: { panels: Panel[]; arcs: Arc[]; boxes: Box[]; stop: Stop }) {
  const here = (z: number) => z <= stop.z + 1 && z >= stop.z - (stop.deep ?? 3);
  // Blocks joined by shortcuts overlap a little; layers without them are spread out so each one can be seen.
  const rise = arcs.some((a) => here(a.from[2])) ? 0.12 : 1.35;
  const X = (x: number, z: number) => x + (stop.z - z) * 0.55,
    Y = (y: number, z: number) => -y - (stop.z - z) * rise;
  const shown = panels.filter((p) => here(p.z)).sort((a, b) => a.z - b.z),
    lines = arcs.filter((a) => here(a.from[2]));
  const solid = boxes.filter((b) => here(b.z)).sort((a, b) => a.z - b.z),
    all = [...shown, ...solid];
  const xs = all.flatMap((p) => [X(p.x, p.z) - p.w / 2, X(p.x, p.z) + p.w / 2]),
    ys = [...all.flatMap((p) => [Y(p.y, p.z) - p.h / 2, Y(p.y, p.z) + p.h / 2]), ...lines.map((a) => Y(a.from[1] + a.lift, a.from[2]))];
  const pictures = useMemo(() => new Map(panels.map((p) => [p, ""])), [panels]),
    picture = (p: Panel) => pictures.get(p) || (pictures.set(p, p.canvas.toDataURL()), pictures.get(p)!);
  const left = Math.min(...xs),
    top = Math.min(...ys);
  return (
    <svg className="walk-flat" viewBox={`${left} ${top - 0.1} ${Math.max(...xs) - left} ${Math.max(...ys) - top + 0.2}`}>
      {solid.map((b, i) => (
        <rect
          key={`b${i}`}
          x={X(b.x, b.z) - b.w / 2}
          y={Y(b.y, b.z) - b.h / 2}
          width={b.w}
          height={b.h}
          fill={b.lit ? GREY : PALE}
          stroke={DARK}
          strokeWidth={0.03}
        />
      ))}
      {shown.map((p, i) => (
        <image
          key={i}
          href={picture(p)}
          x={X(p.x, p.z) - p.w / 2}
          y={Y(p.y, p.z) - p.h / 2}
          width={p.w}
          height={p.h}
          preserveAspectRatio="none"
        />
      ))}
      {lines.map(({ from: [x, y, z], to: [u, v, w], lift, weight, faint }, i) => {
        const side = x === u && y === v ? 0.45 : 0,
          up = lift * 1.33;
        return (
          <path
            key={i}
            d={`M${X(x, z)} ${Y(y, z)}C${X(x - side, z)} ${Y(y + up, z)} ${X(u + side, w)} ${Y(v + up, w)} ${X(u, w)} ${Y(v, w)}`}
            fill="none"
            stroke={DARK}
            strokeWidth={0.024 + weight * 0.17}
            opacity={faint ? 0.1 + weight * 0.2 : 0.3 + 0.7 * Math.min(1, weight * 1.6)}
          />
        );
      })}
    </svg>
  );
}

function Choice({
  name,
  items,
  at,
  onPick,
}: {
  name: string;
  items: readonly (string | number)[];
  at: number;
  onPick: (i: number) => void;
}) {
  const line = useRef<HTMLDivElement>(null!);
  // On a phone each row is one line that scrolls sideways, so the chosen one must be brought into view.
  useEffect(() => {
    const c = line.current.children[at] as HTMLElement | undefined;
    if (c) line.current.scrollLeft = c.offsetLeft - line.current.offsetLeft - (line.current.clientWidth - c.offsetWidth) / 2;
  }, [at]);
  return (
    <fieldset>
      <legend>{name}</legend>
      <div className="chips" ref={line}>
        {items.map((w, i) => (
          <button key={i} aria-pressed={i === at} onClick={() => onPick(i)}>
            {w}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** `onLeave` replaces the links back to the landing page, for a walk that lives inside another page. */
export default function Walk({
  walk,
  onLeave,
  more,
}: {
  walk: Path;
  onLeave?: () => void;
  /** Everything else we have for this paper. */ more?: Level[];
}) {
  const [at, setAt] = useState(0),
    [pick, setPick] = useState(walk.start),
    stops = useMemo(() => walk.stops(pick), [walk, pick]);
  const [fonts, setFonts] = useState(false),
    [webgl, setWebgl] = useState(true),
    [still, setStill] = useState(false);
  const view = useRef<View>({ focus: 0, back: 0, deep: 3 }),
    turn = useRef<[number, number]>([0, 0]),
    wheel = useRef(0);
  const [plays, setPlays] = useState(false);
  const set = (p: Pick) => setPick((old) => ({ ...old, ...p })),
    change = (p: Pick) => {
      setPlays(false);
      set(p);
    };
  const go = useCallback(
    (i: number) => {
      const n = Math.min(stops.length - 1, Math.max(0, i)),
        play = stops[n].play;
      turn.current = [0, 0];
      setAt(n);
      setPlays(!!play && !still);
      if (play && !still) set(play.from);
    },
    [stops, still],
  );
  // The site's assistant can move through a walk and read a step aloud. A walk shown inside another page leaves that page's own hooks alone.
  useEffect(() => {
    if (onLeave) return;
    open.state = () => ({ pick: {}, at: String(at) });
    open.act = (a) => {
      if (a.at !== undefined) go(+a.at);
    };
    return () => {
      open.state = open.act = undefined;
    };
  }, [onLeave, at, go]);
  useEffect(() => {
    const next = plays && stops[at].play?.next(pick);
    if (!next) return;
    const beat = setTimeout(() => set(next), 1500);
    return () => clearTimeout(beat);
  }, [plays, stops, at, pick]);

  useEffect(() => {
    setWebgl(!!document.createElement("canvas").getContext("webgl2"));
    setStill(matchMedia("(prefers-reduced-motion: reduce)").matches);
    // Words in the scene are drawn as pictures, so their fonts must be ready first.
    Promise.allSettled(
      ['400 20px "STIX Two Text Variable"', '550 20px "Instrument Sans Variable"'].map((f) => document.fonts.load(f)),
    ).then(() => setFonts(true));
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.("input, select, textarea")) return;
      const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (by) {
        e.preventDefault();
        go(at + by);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [at, go]);

  const panels = useMemo(() => (fonts ? walk.panels(pick) : []), [fonts, walk, pick]),
    arcs = useMemo(() => (fonts ? walk.arcs(pick) : []), [fonts, walk, pick]),
    boxes = useMemo(() => walk.boxes?.(pick) ?? [], [walk, pick]);
  const card = useRef<HTMLElement>(null!),
    [room, setRoom] = useState<Room | null>(null),
    stop = stops[at];
  // On small windows the words take a different amount of space at every stop, so measure what is left.
  useEffect(() => {
    const measure = () => {
      const q = card.current.getBoundingClientRect(),
        W = innerWidth,
        H = innerHeight,
        tall = W < H * 1.05;
      card.current.parentElement!.style.setProperty("--words", `${q.top}px`);
      setRoom(
        tall
          ? { x: 18, y: 68, w: W - 36, h: Math.max(80, q.top - 82) }
          : H < 560
            ? { x: q.right + 20, y: 58, w: W - q.right - 40, h: H - 128 }
            : { x: q.right + W * 0.03, y: 88, w: W * 0.955 - q.right - W * 0.03, h: H - 200 },
      );
    };
    const watch = new ResizeObserver(measure);
    watch.observe(card.current);
    addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      removeEventListener("resize", measure);
    };
  }, []);
  useEffect(() => {
    card.current.scrollTop = 0;
  }, [at]);
  useEffect(() => walkedTo(location.pathname.split("/").pop() || "home", at, stops.length), [at, stops.length]);
  const corners = useMemo(() => {
    const here = (z: number) => z <= stop.z + 1 && z >= stop.z - (stop.deep ?? 3);
    return [
      ...[...panels, ...boxes]
        .filter((p) => here(p.z))
        .flatMap((p) => [-1, 1].flatMap((i) => [-1, 1].map((j) => new THREE.Vector3(p.x + (i * p.w) / 2, p.y + (j * p.h) / 2, p.z)))),
      ...arcs
        .filter((a) => here(a.from[2]))
        .map((a) => new THREE.Vector3((a.from[0] + a.to[0]) / 2, Math.max(a.from[1], a.to[1]) + a.lift, (a.from[2] + a.to[2]) / 2)),
    ];
  }, [panels, boxes, arcs, stop]);
  const end = stops.at(-1)!.z - 6;
  const result = stop.result?.(pick),
    rows = stop.rows?.(pick);

  return (
    <main className="walk" id="main">
      <div
        className="walk-scene"
        role="img"
        aria-label={`${stop.heading}. ${stop.text}`}
        onPointerMove={(e) => {
          if (e.buttons === 1)
            turn.current = [
              Math.max(-1.2, Math.min(1.2, turn.current[0] - e.movementX * 0.005)),
              Math.max(-0.5, Math.min(0.8, turn.current[1] + e.movementY * 0.004)),
            ];
        }}
        onWheel={(e) => {
          if (Math.abs(e.deltaY) < 8 || performance.now() < wheel.current) return;
          wheel.current = performance.now() + 750;
          go(at + Math.sign(e.deltaY));
        }}
      >
        {fonts &&
          (webgl ? (
            <Canvas flat dpr={[1, 1.75]} camera={{ fov: FOV, near: 0.1, far: 220 }}>
              <Rig stop={stop} corners={corners} room={room} view={view} turn={turn} still={still} />
              {panels.map((p, i) => (
                <Picture key={i} panel={p} view={view} onWord={(w, z) => walk.tap && change(walk.tap(w, z))} />
              ))}
              {arcs.map((a, i) => (
                <Curve key={i} arc={a} view={view} />
              ))}
              {boxes.map((b, i) => (
                <Solid key={i} box={b} view={view} />
              ))}
              <Flow view={view} end={end} still={still} />
            </Canvas>
          ) : (
            <Flat panels={panels} arcs={arcs} boxes={boxes} stop={stop} />
          ))}
      </div>
      <header className="bar">
        <a className="wordmark" href="/">
          Paper Playground
        </a>
        <nav aria-label="Main">
          <details className="walk-about">
            <summary>About</summary>
            <p>
              {walk.about.text} {walk.about.url ? <a href={walk.about.url}>{walk.about.paper}</a> : walk.about.paper}. The drifting specks
              only show direction. Not yet checked by a reviewer.
              {walk.about.study && (
                <>
                  {" "}
                  <a href={`/papers/${walk.about.study}`}>See what the paper measured</a>
                </>
              )}
              {more && more.length > 1 && (
                <span className="walk-more">
                  <b>More on this paper</b>
                  {more
                    .filter((l) => !l.href.startsWith("/inside/"))
                    .map((l) => (
                      <a key={l.href} href={l.href}>
                        {l.name}
                      </a>
                    ))}
                </span>
              )}
            </p>
          </details>
          {onLeave ? (
            <button className="button" onClick={onLeave}>
              Leave
            </button>
          ) : (
            <a className="button" href={walk.home}>
              Leave
            </a>
          )}
        </nav>
      </header>
      <section className="walk-card" ref={card} aria-live="polite">
        {/* A new stop brings new words, so they arrive together. Changing a setting leaves them where they are. */}
        <Fragment key={at}>
          <h1>{stop.heading}</h1>
          <p>{stop.text}</p>
          {result && <p className="walk-result">{result}</p>}
          {rows && (
            <div className="walk-controls">
              {rows.map((r) => (
                <Choice key={r.name} name={r.name} items={r.items} at={r.at} onPick={(i) => change(r.pick(i))} />
              ))}
            </div>
          )}
          <p className="tag">
            <b>{stop.tag}</b>
          </p>
        </Fragment>
      </section>
      <nav className="walk-steps" aria-label="Steps">
        <button className="link" disabled={!at} onClick={() => go(at - 1)}>
          Back
        </button>
        <div>
          {stops.map((s, i) => (
            <button
              key={s.heading}
              aria-label={`Step ${i + 1}: ${s.heading}`}
              aria-current={i === at ? "step" : undefined}
              data-done={i <= at || undefined}
              onClick={() => go(i)}
            />
          ))}
        </div>
        {at < stops.length - 1 ? (
          <button className="button" onClick={() => go(at + 1)}>
            Walk on
          </button>
        ) : onLeave ? (
          <button className="button" onClick={onLeave}>
            Back to the paper
          </button>
        ) : (
          <a className="button" href={walk.home}>
            Back to the paper
          </a>
        )}
      </nav>
    </main>
  );
}
