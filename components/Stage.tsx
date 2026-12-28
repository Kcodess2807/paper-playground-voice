"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { fit, FOV, type Room, stand } from "../lib/camera";
import { DARK, LIGHT, PALE, text } from "../lib/scene";

/** A square of numbers shown as small blocks: the higher and darker, the larger the number. `stage` is how far along the machine it sits. */
export type Tile = { id: number; x: number; y: number; w: number; cols: number; rows: number; stage: number; name: string };
export type Link = { from: [number, number]; to: [number, number]; weight: number };
export type Sign = { text: string; x: number; y: number; size: number; look?: "faint" | "lit" | "box" };
export type Bar = { x: number; y: number; w: number; value: number };
export type Machine = { tiles: Tile[]; values: Float32Array[]; links: Link[]; signs: Sign[]; bars: Bar[] };
const SAND = "#E6DFD1",
  pale = new THREE.Color(PALE),
  ink = new THREE.Color(DARK),
  sand = new THREE.Color(SAND),
  tint = new THREE.Color(),
  spot = new THREE.Object3D();

/** The colour of a value from 0 to 1. The curve keeps small values from looking like nothing: colours blend in linear light, where a little ink hardly shows. */
const inked = (v: number, none = pale) => {
  const k = Math.min(1, Math.max(0, v));
  return tint.lerpColors(none, ink, 1 - (1 - k) ** 2.2);
};

function Rig({
  corners,
  room,
  side,
  tilt,
  turn,
  still,
}: {
  corners: THREE.Vector3[];
  room: Room;
  side: number;
  tilt: number;
  turn: RefObject<[number, number, number]>;
  still: boolean;
}) {
  const {
      camera,
      size: { width: w, height: h },
    } = useThree(),
    at = useRef<{ far: number; x: number; y: number } | null>(null);
  const goal = useMemo(() => fit({ z: 0, far: 20, side, tilt, ahead: 0 }, corners, room, w, h), [corners, room, side, tilt, w, h]);
  useFrame((_, dt) => {
    const cam = camera as THREE.PerspectiveCamera,
      k = still || !at.current ? 1 : 1 - Math.exp(-4 * Math.min(dt, 0.05)),
      a = (at.current ??= { ...goal });
    for (const key of ["far", "x", "y"] as const) a[key] += (goal[key] - a[key]) * k;
    stand(cam, { z: 0, far: a.far / turn.current[2], side: side + turn.current[0], tilt: tilt + turn.current[1], ahead: 0 });
    cam.setViewOffset(w, h, a.x, a.y, w, h);
  });
  return null;
}

/** The room inside an element of a page. */
export function useInside(box: RefObject<HTMLElement | null>) {
  const [room, setRoom] = useState<Room>();
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => {
      const { width: w, height: h } = e.contentRect;
      setRoom({ x: w * 0.05, y: h * 0.07, w: w * 0.9, h: h * 0.86 });
    });
    watch.observe(box.current!);
    return () => watch.disconnect();
  }, [box]);
  return room;
}
/** The 3D window. Drag to look around, scroll to come closer. */
export function Stage({
  size,
  side,
  tilt,
  room,
  still,
  label,
  page,
  shadows,
  onDrawn,
  children,
}: {
  /** Called when the first picture of the scene is on screen. */ onDrawn?: () => void;
  size: [number, number, number, number, number, number];
  side: number;
  tilt: number;
  room?: Room;
  still: boolean;
  label: string;
  /** Sits inside a page that scrolls, so the wheel is left alone. */ page?: boolean;
  shadows?: boolean;
  children: ReactNode;
}) {
  const turn = useRef<[number, number, number]>([0, 0, 1]),
    key = size.join();
  const corners = useMemo(() => {
    const [l, b, n, r, t, f] = key.split(",").map(Number);
    return [l, r].flatMap((x) => [b, t].flatMap((y) => [n, f].map((z) => new THREE.Vector3(x, y, z))));
  }, [key]);
  return (
    <div
      className="play-scene"
      role="img"
      aria-label={label}
      onWheel={(e) => {
        if (!page) turn.current[2] = Math.min(3, Math.max(0.7, turn.current[2] * Math.exp(-e.deltaY * 0.001)));
      }}
      onPointerMove={(e) => {
        if (e.buttons === 1) {
          turn.current[0] = Math.max(-0.9, Math.min(0.9, turn.current[0] - e.movementX * 0.005));
          turn.current[1] = Math.max(-0.5, Math.min(0.6, turn.current[1] + e.movementY * 0.004));
        }
      }}
    >
      {room && (
        <Canvas
          flat
          shadows={shadows}
          dpr={[1, 1.75]}
          camera={{ fov: FOV, near: 0.1, far: 200 }}
          onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => onDrawn?.()))}
        >
          <Rig {...{ corners, room, side, tilt, turn, still }} />
          {children}
        </Canvas>
      )}
    </div>
  );
}
/** A drag that turns the view must not also count as a tap. */
export const tapped = (e: { delta: number }) => e.delta < 6;

/** `beat` changes when something new goes in, and sends a wave through the machine. */
function Blocks({ tiles, values, beat, still }: { tiles: Tile[]; values: Float32Array[]; beat: unknown; still: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null!),
    wave = useRef(0),
    total = tiles.reduce((n, t) => n + t.cols * t.rows, 0),
    now = useMemo(() => new Float32Array(total), [total]);
  useEffect(() => {
    wave.current = 0;
  }, [beat]);
  useFrame((_, dt) => {
    wave.current += Math.min(dt, 0.05);
    let i = 0;
    tiles.forEach((t, n) => {
      const s = t.w / t.cols,
        late = wave.current - t.stage * 0.13,
        k = still ? 1 : late < 0 ? 0 : 1 - Math.exp(-9 * Math.min(dt, 0.05)),
        glow = still ? 0 : 0.35 * Math.exp(-(((late - 0.12) * 7) ** 2)),
        v = values[n];
      for (let c = 0; c < t.cols * t.rows; c++, i++) {
        now[i] += ((v?.[c] ?? 0) - now[i]) * k;
        const a = now[i],
          up = 0.04 + a * 0.3 * Math.min(1, t.w);
        spot.position.set(t.x + ((c % t.cols) - (t.cols - 1) / 2) * s, t.y - (Math.floor(c / t.cols) - (t.rows - 1) / 2) * s, up / 2);
        spot.scale.set(s * 0.93, s * 0.93, up);
        spot.rotation.set(0, 0, 0);
        spot.updateMatrix();
        mesh.current.setMatrixAt(i, spot.matrix);
        mesh.current.setColorAt(i, inked(a + glow * (0.3 + a)));
      }
    });
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, total]} frustumCulled={false} raycast={() => null}>
      <boxGeometry />
      <meshLambertMaterial toneMapped={false} />
    </instancedMesh>
  );
}
const MOST = 420,
  BENDS = 24,
  at: [number, number] = [0, 0],
  next: [number, number] = [0, 0];
/** Where a link is, a share t of the way along. It leaves and arrives along the way the machine flows, so links fan out in curves and do not all cross in one knot. */
export const bend = (l: Link, tall: boolean): [number, number, number, number] => {
  const dx = l.to[0] - l.from[0],
    dy = l.to[1] - l.from[1];
  return tall ? [l.from[0], l.from[1] + dy / 2, l.to[0], l.to[1] - dy / 2] : [l.from[0] + dx / 2, l.from[1], l.to[0] - dx / 2, l.to[1]];
};
/** Which way the machine flows. Layers sit a fixed step apart along the flow, so that is the direction in which the links differ least. */
export const flows = (links: Link[]) => {
  const wide = (k: 0 | 1) => {
    let lo = Infinity,
      hi = -Infinity;
    for (const l of links) {
      const d = l.to[k] - l.from[k];
      lo = Math.min(lo, d);
      hi = Math.max(hi, d);
    }
    return hi - lo;
  };
  return wide(1) <= wide(0);
};
const along = (l: Link, tall: boolean, t: number, out: [number, number]) => {
  const [ax, ay, bx, by] = bend(l, tall),
    u = 1 - t,
    p = u * u * u,
    q = 3 * u * u * t,
    r = 3 * u * t * t,
    s = t * t * t;
  out[0] = p * l.from[0] + q * ax + r * bx + s * l.to[0];
  out[1] = p * l.from[1] + q * ay + r * by + s * l.to[1];
  return out;
};
function Wires({ links, still }: { links: Link[]; still: boolean }) {
  const lines = useRef<THREE.InstancedMesh>(null!),
    sparks = useRef<THREE.InstancedMesh>(null!),
    time = useRef(0);
  const tall = useMemo(() => flows(links), [links]);
  useLayoutEffect(() => {
    links.slice(0, MOST).forEach((l, i) => {
      // A strong link is thicker, darker and lies over the weak ones.
      const thick = 0.01 + l.weight * 0.05;
      for (let b = 0; b < BENDS; b++) {
        along(l, tall, b / BENDS, at);
        along(l, tall, (b + 1) / BENDS, next);
        const dx = next[0] - at[0],
          dy = next[1] - at[1];
        spot.position.set((at[0] + next[0]) / 2, (at[1] + next[1]) / 2, -0.07 + l.weight * 0.02);
        spot.rotation.set(0, 0, Math.atan2(dy, dx));
        spot.scale.set(Math.hypot(dx, dy) + thick * 0.6, thick, thick / 2);
        spot.updateMatrix();
        lines.current.setMatrixAt(i * BENDS + b, spot.matrix);
        lines.current.setColorAt(i * BENDS + b, inked(0.04 + l.weight * 0.8, sand));
      }
    });
    lines.current.count = Math.min(MOST, links.length) * BENDS;
    sparks.current.count = Math.min(MOST, links.length);
    lines.current.instanceMatrix.needsUpdate = true;
    if (lines.current.instanceColor) lines.current.instanceColor.needsUpdate = true;
  }, [links, tall]);
  useFrame((_, dt) => {
    time.current += still ? 0 : Math.min(dt, 0.05);
    // A spark grows as it leaves and shrinks as it arrives, so none pops in or out.
    links.slice(0, MOST).forEach((l, i) => {
      const t = (time.current * 0.4 + ((i * 0.618) % 1)) % 1,
        r = still || l.weight < 0.25 ? 0 : (0.03 + l.weight * 0.035) * Math.sqrt(Math.sin(Math.PI * t));
      along(l, tall, t, at);
      spot.position.set(at[0], at[1], 0);
      spot.rotation.set(0, 0, 0);
      spot.scale.setScalar(Math.max(r, 1e-4));
      spot.updateMatrix();
      sparks.current.setMatrixAt(i, spot.matrix);
    });
    sparks.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={lines} args={[undefined, undefined, MOST * BENDS]} frustumCulled={false} raycast={() => null}>
        <boxGeometry />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={sparks} args={[undefined, undefined, MOST]} frustumCulled={false} raycast={() => null}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshBasicMaterial color={DARK} toneMapped={false} />
      </instancedMesh>
    </>
  );
}
export function Word({ sign, z = 0.1, up }: { sign: Sign; z?: number; up?: boolean }) {
  const { text: words, x, y, size, look } = sign;
  const panel = useMemo(
    () =>
      text([words], size, { x: 0, y: 0, z: 0 }, { faint: look === "faint", box: look === "box" || look === "lit", lit: look === "lit" }),
    [words, size, look],
  );
  const map = useMemo(() => {
    const t = new THREE.CanvasTexture(panel.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, [panel]);
  useEffect(() => () => map.dispose(), [map]);
  const plane = (
    <>
      <planeGeometry args={[panel.w, panel.h]} />
      <meshBasicMaterial map={map} transparent depthWrite={false} toneMapped={false} />
    </>
  );
  return up ? (
    <sprite position={[x, y, z]} scale={[panel.w, panel.h, 1]} renderOrder={2}>
      <spriteMaterial map={map} transparent depthTest={false} toneMapped={false} />
    </sprite>
  ) : (
    <mesh position={[x, y, z]} raycast={() => null}>
      {plane}
    </mesh>
  );
}
function Meter({ bar, still }: { bar: Bar; still: boolean }) {
  const mesh = useRef<THREE.Mesh>(null!),
    v = useRef(0);
  useFrame((_, dt) => {
    v.current += (bar.value - v.current) * (still ? 1 : 1 - Math.exp(-7 * Math.min(dt, 0.05)));
    const w = Math.max(0.03, v.current * bar.w);
    mesh.current.scale.x = w;
    mesh.current.position.x = bar.x + w / 2;
  });
  return (
    <>
      <mesh position={[bar.x + bar.w / 2, bar.y, 0]}>
        <boxGeometry args={[bar.w, 0.2, 0.05]} />
        <meshBasicMaterial color={PALE} toneMapped={false} />
      </mesh>
      <mesh ref={mesh} position={[bar.x, bar.y, 0.06]}>
        <boxGeometry args={[1, 0.2, 0.2]} />
        <meshBasicMaterial color={DARK} toneMapped={false} />
      </mesh>
    </>
  );
}
export function MachineView({
  machine,
  beat,
  still,
  picked,
  off,
  onTap,
}: {
  machine: Machine;
  beat: unknown;
  still: boolean;
  picked?: number;
  off?: ReadonlySet<number>;
  onTap: (id: number) => void;
}) {
  const { tiles, values, links, signs, bars } = machine,
    shape = tiles.map((t) => [t.id, t.x, t.y, t.cols].join()).join("|");
  return (
    <>
      <ambientLight intensity={Math.PI * 0.62} />
      <directionalLight position={[-0.45, 0.6, 1]} intensity={Math.PI * 0.475} />
      <Wires links={links} still={still} />
      {tiles.map((t) => {
        const h = (t.w / t.cols) * t.rows,
          edge = t.id === picked;
        return (
          <mesh
            key={t.id}
            position={[t.x, t.y, -0.05]}
            onClick={(e) => {
              if (tapped(e)) {
                e.stopPropagation();
                onTap(t.id);
              }
            }}
            onPointerOver={() => {
              document.body.style.cursor = "pointer";
            }}
            onPointerOut={() => {
              document.body.style.cursor = "";
            }}
          >
            <boxGeometry args={[t.w + (edge ? 0.14 : 0.04), h + (edge ? 0.14 : 0.04), 0.06]} />
            <meshBasicMaterial color={edge ? DARK : off?.has(t.id) ? LIGHT : SAND} toneMapped={false} />
          </mesh>
        );
      })}
      <Blocks key={shape} tiles={tiles} values={values} beat={beat} still={still} />
      {signs.map((s, i) => (
        <Word key={i} sign={s} />
      ))}
      {bars.map((b, i) => (
        <Meter key={i} bar={b} still={still} />
      ))}
    </>
  );
}

/** Without 3D: the same scene drawn flat, from the same numbers. `size` is left, bottom, right and top. */
export function Flat({
  size: [l, b, r, t],
  room,
  label,
  draw,
  onTap,
}: {
  size: [number, number, number, number];
  room?: Room;
  label: string;
  draw: (c: CanvasRenderingContext2D) => void;
  onTap?: (x: number, y: number) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null!),
    k = room ? Math.min(room.w / (r - l), room.h / (t - b)) : 1;
  useEffect(() => {
    const c = canvas.current.getContext("2d")!,
      d = Math.min(2, devicePixelRatio);
    canvas.current.width = (r - l) * k * d;
    canvas.current.height = (t - b) * k * d;
    c.setTransform(k * d, 0, 0, -k * d, -l * k * d, t * k * d);
    draw(c);
  });
  return (
    <canvas
      ref={canvas}
      className="play-flat"
      role="img"
      aria-label={label}
      style={
        room && {
          left: room.x + (room.w - (r - l) * k) / 2,
          top: room.y + (room.h - (t - b) * k) / 2,
          width: (r - l) * k,
          height: (t - b) * k,
        }
      }
      onClick={(e) => {
        const q = canvas.current.getBoundingClientRect();
        onTap?.(l + (e.clientX - q.left) / k, t - (e.clientY - q.top) / k);
      }}
    />
  );
}
export const shade = (v: number) => `#${inked(v).getHexString()}`;
export function write(c: CanvasRenderingContext2D, s: Sign) {
  const p = text(
    [s.text],
    s.size,
    { x: 0, y: 0, z: 0 },
    { faint: s.look === "faint", box: s.look === "box" || s.look === "lit", lit: s.look === "lit" },
  );
  c.save();
  c.translate(s.x, s.y);
  c.scale(1, -1);
  c.drawImage(p.canvas, -p.w / 2, -p.h / 2, p.w, p.h);
  c.restore();
}
export function drawMachine(c: CanvasRenderingContext2D, m: Machine, picked?: number) {
  const tall = flows(m.links);
  for (const l of m.links) {
    c.strokeStyle = shade(l.weight * 0.8);
    c.lineWidth = 0.01 + l.weight * 0.05;
    c.beginPath();
    c.moveTo(...l.from);
    c.bezierCurveTo(...bend(l, tall), ...l.to);
    c.stroke();
  }
  m.tiles.forEach((t, n) => {
    const s = t.w / t.cols,
      h = s * t.rows;
    c.fillStyle = t.id === picked ? DARK : SAND;
    const e = t.id === picked ? 0.08 : 0.02;
    c.fillRect(t.x - t.w / 2 - e, t.y - h / 2 - e, t.w + 2 * e, h + 2 * e);
    for (let i = 0; i < t.cols * t.rows; i++) {
      c.fillStyle = shade(m.values[n][i]);
      c.fillRect(t.x - t.w / 2 + (i % t.cols) * s, t.y + h / 2 - (Math.floor(i / t.cols) + 1) * s, s * 0.92, s * 0.92);
    }
  });
  m.signs.forEach((s) => write(c, s));
  for (const b of m.bars) {
    c.fillStyle = PALE;
    c.fillRect(b.x, b.y - 0.1, b.w, 0.2);
    c.fillStyle = DARK;
    c.fillRect(b.x, b.y - 0.1, Math.max(0.03, b.value * b.w), 0.2);
  }
}
export const tileAt = (m: Machine, x: number, y: number) =>
  m.tiles.find((t) => Math.abs(x - t.x) < t.w / 2 && Math.abs(y - t.y) < ((t.w / t.cols) * t.rows) / 2)?.id;
