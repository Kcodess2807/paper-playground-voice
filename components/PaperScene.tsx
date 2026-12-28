"use client";
import { type ThreeEvent, useFrame } from "@react-three/fiber";
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Room } from "../lib/camera";
import type { Layout, Vec } from "../lib/layouts";
import { type build, type Face, num, type Pick, type Play, whole } from "../lib/play";
import { canvas } from "../lib/scene";
import { Light, Model } from "./Model";
import { Stage, tapped, Word } from "./Stage";
import { type Tag, TagPins, TagWords } from "./Tags";

const ACROSS = 6;
/** Cells drawn by us, for papers about microscope pictures: where each sits, and how large it is. */
const CELLS = [
  [-0.52, 0.42, 0.3],
  [0.1, 0.55, 0.24],
  [0.62, 0.3, 0.27],
  [-0.18, 0.02, 0.26],
  [0.36, -0.2, 0.25],
  [-0.66, -0.3, 0.24],
  [-0.2, -0.58, 0.29],
  [0.62, -0.68, 0.22],
];
const cell = (x: number, y: number) => {
  let v = -1;
  for (const [a, b, r] of CELLS) {
    const t = Math.atan2(y - b, x - a),
      d = Math.hypot(x - a, y - b) / (r * (1 + 0.12 * Math.sin(3 * t + a * 9) + 0.06 * Math.cos(5 * t + b * 7)));
    v = Math.max(v, d < 1 ? 1 - d : -1);
  }
  return v;
};
/** From -1, dark, to 1, light. */
const noise = (x: number, y: number) => {
  const s = Math.sin(Math.floor((x + 1) * 16) * 127.1 + Math.floor((y + 1) * 16) * 311.7) * 43758.5;
  return (s - Math.floor(s)) * 1.8 - 0.9;
};
const PICTURES: Record<string, (x: number, y: number) => number> = {
  noise,
  "#noise": noise,
  mask: (x, y) => (cell(x, y) > 0.03 ? 1 : -1),
  cells: (x, y) => {
    const c = cell(x, y),
      grit = ((Math.sin(x * 127.1 + y * 311.7) * 43758.5) % 1) * 0.12;
    return (c > 0 ? (c < 0.16 ? 0.75 : 0.05 + 0.5 * Math.max(0, 0.32 - Math.abs(c - 0.75))) : -0.38) + grit;
  },
};
const made = new Map<string, THREE.CanvasTexture>();
/** The picture, cut into as many squares as the model has left at this point. */
function picture(name: string, grain: number) {
  const n = Math.max(1, Math.min(168, Math.round(grain))),
    key = `${name}/${n}`,
    old = made.get(key);
  if (old) return old;
  const fine = PICTURES[name] ?? cell,
    c = canvas(n, n),
    g = c.getContext("2d")!,
    image = g.createImageData(n, n),
    more = Math.max(n > 120 ? 1 : 2, Math.min(6, Math.round(84 / n)));
  for (let i = 0; i < n * n; i++) {
    let sum = 0;
    for (let k = 0; k < more * more; k++)
      sum += fine(
        (((i % n) + ((k % more) + 0.5) / more) / n) * 2 - 1,
        1 - ((Math.floor(i / n) + (Math.floor(k / more) + 0.5) / more) / n) * 2,
      );
    const v = (1 + sum / (more * more)) / 2;
    image.data.set([27 + 223 * v, 26 + 218 * v, 24 + 208 * v, 255], i * 4);
  }
  g.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  made.set(key, t);
  return t;
}
/** Six pictures for each part, in one image. */
const CELL = 64;
function useSeen(play: Play) {
  const [map, setMap] = useState<THREE.Texture>();
  useEffect(() => {
    if (!play.seen) return;
    let on = true;
    new THREE.TextureLoader().load(`/seen/${play.slug}.webp`, (t) => {
      if (!on) return;
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
      t.magFilter = THREE.NearestFilter;
      setMap(t);
    });
    return () => {
      on = false;
    };
  }, [play]);
  return map;
}
/** The photo every picture network here is shown, whole or cut into pieces. */
let photo: THREE.Texture | undefined;
function usePhoto() {
  const [ready, setReady] = useState(!!photo?.image);
  useEffect(() => {
    if (!photo) {
      new THREE.TextureLoader().load("/seen/cat.webp", (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        photo = t;
        setReady(true);
      });
    }
  }, []);
  return {
    photo: ready ? photo : undefined,
    cut: (n: number) => {
      if (!ready || !photo) return undefined;
      const key = `cut/${n}`,
        old = made.get(key);
      if (old) return old;
      const c = canvas(768, 768),
        g = c.getContext("2d")!,
        s = 768 / n;
      g.drawImage(photo.image as HTMLImageElement, 0, 0, 768, 768);
      for (let i = 0; i <= n; i++) {
        g.clearRect(i * s - s * 0.1, 0, s * 0.2, 768);
        g.clearRect(0, i * s - s * 0.1, 768, s * 0.2);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      made.set(key, t);
      return t;
    },
  };
}
/** A picture on the front of a part: the example itself, or one cell of the recorded ones. */
function Picture({
  face: f,
  map,
  row,
  column,
  rows,
  dim,
}: {
  face: Face;
  map?: THREE.Texture;
  row: number;
  column: number;
  rows: number;
  dim: boolean;
}) {
  const example = usePhoto(),
    own = row >= 0 ? map : f.shows === "cat" ? example.photo : f.shows === "#cat" ? example.cut(f.grain) : picture(f.shows, f.grain);
  const shape = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    if (row < 0) return g;
    const e = 0.5 / CELL,
      u = [(column + e) / ACROSS, (column + 1 - e) / ACROSS],
      v = [1 - (row + 1 - e) / rows, 1 - (row + e) / rows];
    g.setAttribute("uv", new THREE.Float32BufferAttribute([u[0], v[1], u[1], v[1], u[0], v[0], u[1], v[0]], 2));
    return g;
  }, [row, column, rows]);
  useEffect(() => () => shape.dispose(), [shape]);
  if (!own) return null;
  return (
    <mesh
      geometry={shape}
      position={[f.x, f.y, f.z]}
      scale={[f.side, f.high ?? f.side, 1]}
      rotation={[0, -Math.PI / 2, 0]}
      raycast={() => null}
    >
      <meshBasicMaterial map={own} transparent opacity={dim ? 0.42 : 1} toneMapped={false} />
    </mesh>
  );
}

/** The small window that slides over one part and fills in the next, dot by dot. Small windows are drawn larger than they are, to be seen. */
function Reader({
  from,
  to,
  part,
  size,
  through,
  still,
  pin,
}: {
  from: { at: Vec; size: Vec };
  to: { at: Vec; size: Vec };
  part: string;
  size: number;
  through: boolean;
  still: boolean;
  pin: Vec;
}) {
  const box = useRef<THREE.Mesh>(null!),
    dot = useRef<THREE.Mesh>(null!),
    time = useRef(0);
  const lines = useMemo(
    () =>
      new THREE.LineSegments(
        new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(24), 3)),
        new THREE.LineBasicMaterial({ color: "#1B1A18" }),
      ),
    [],
  );
  useEffect(
    () => () => {
      lines.geometry.dispose();
      (lines.material as THREE.Material).dispose();
    },
    [lines],
  );
  const n = 6,
    s = Math.min(0.5, Math.max(0.16, size)) * from.size[1],
    d = through ? from.size[0] + 0.05 : 0.09,
    small = Math.max(0.1, to.size[1] / 14);
  useFrame((_, dt) => {
    time.current += still ? 0 : Math.min(dt, 0.05);
    const k = still ? 14 : Math.floor(time.current * 4) % (n * n),
      u = ((k % n) / (n - 1)) * 2 - 1,
      v = 1 - (Math.floor(k / n) / (n - 1)) * 2;
    const x = from.at[0] - (through ? 0 : from.size[0] / 2),
      y = from.at[1] + (v * (from.size[1] - s)) / 2,
      z = from.at[2] + (u * (from.size[2] - s)) / 2,
      tx = to.at[0] - to.size[0] / 2 - 0.03,
      ty = to.at[1] + (v * (to.size[1] - small)) / 2,
      tz = to.at[2] + (u * (to.size[2] - small)) / 2;
    box.current.position.set(x, y, z);
    dot.current.position.set(tx, ty, tz);
    pin[0] = x;
    pin[1] = y - s / 2;
    pin[2] = z;
    const p = lines.geometry.attributes.position as THREE.BufferAttribute;
    [
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ].forEach(([a, b], i) => {
      p.setXYZ(i * 2, x + d / 2, y + (a * s) / 2, z + (b * s) / 2);
      p.setXYZ(i * 2 + 1, tx, ty + (a * small) / 2, tz + (b * small) / 2);
    });
    p.needsUpdate = true;
  });
  return (
    <group key={part}>
      <mesh ref={box} raycast={() => null} renderOrder={2}>
        <boxGeometry args={[d, s, s]} />
        <meshBasicMaterial color="#FFFDF8" transparent opacity={0.72} depthTest={false} toneMapped={false} />
        <lineSegments renderOrder={3} raycast={() => null}>
          <edgesGeometry args={[new THREE.BoxGeometry(d, s, s)]} />
          <lineBasicMaterial color="#1B1A18" depthTest={false} />
        </lineSegments>
      </mesh>
      <mesh ref={dot} raycast={() => null}>
        <boxGeometry args={[0.04, small, small]} />
        <meshBasicMaterial color="#1B1A18" toneMapped={false} />
      </mesh>
      <primitive object={lines} frustumCulled={false} />
    </group>
  );
}

/** Slides the scene so that whatever the visitor is looking at sits in the middle. */
function Slide({ to, still, children }: { to: [number, number, number]; still: boolean; children: ReactNode }) {
  const group = useRef<THREE.Group>(null!),
    first = useRef(true);
  useFrame((_, dt) => {
    const k = still || first.current ? 1 : 1 - Math.exp(-4 * Math.min(dt, 0.05)),
      p = group.current.position;
    first.current = false;
    p.x += (-to[0] - p.x) * k;
    p.y += (-to[1] - p.y) * k;
    p.z += (-to[2] - p.z) * k;
  });
  return <group ref={group}>{children}</group>;
}

type Spot = ReturnType<typeof build>["spots"][number] & { i: number; on: boolean };
type View = {
  to: Vec;
  size: [number, number, number, number, number, number];
  layout: Layout;
  spots: Spot[];
  faces: (Face & { on: boolean; dim: boolean })[];
  floor: number;
};
/** The 3D window of a paper's page: the model, the pictures on its parts and their names. It is loaded after the words. */
export default function PaperScene({
  play,
  pick,
  scene,
  view,
  at,
  part,
  now3,
  row,
  shown,
  names,
  tags,
  room,
  pin,
  spoken,
  visit,
  setOver,
  still,
  onDrawn,
}: {
  play: Play;
  pick: Pick;
  scene: ReturnType<typeof build>;
  view: View;
  at: string;
  part?: ReturnType<typeof whole>;
  /** The one spot looked at, or -1 for the whole model. */ now3: number;
  row: (id: string, copy: number) => number;
  shown: number;
  names: Tag[];
  tags: RefObject<HTMLDivElement | null>;
  room?: Room;
  pin: Vec;
  spoken: string;
  visit: (id: string, copy?: number) => void;
  setOver: (i: number) => void;
  still: boolean;
  onDrawn: () => void;
}) {
  const seen = useSeen(play);
  return (
    <>
      <Stage
        shadows
        size={view.size}
        side={now3 >= 0 ? -0.78 : (play.side ?? -0.7)}
        tilt={now3 >= 0 ? 0.24 : (play.tilt ?? 0.4)}
        room={room}
        still={still}
        label={spoken}
        onDrawn={onDrawn}
      >
        <Light span={Math.max(14, view.size[3] * 2)} />
        <Slide to={view.to} still={still}>
          <Model layout={view.layout} still={still} lit={false} />
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, view.floor - 0.01, 0]} receiveShadow raycast={() => null}>
            <planeGeometry args={[400, 400]} />
            <shadowMaterial transparent opacity={0.17} color="#3A3428" />
          </mesh>
          {view.faces.map((f, i) => {
            if (!f.on) return null;
            const k = f.shows ? -1 : row(f.id, f.copy),
              mineToo = now3 >= 0 && f.id === at && f.copy === scene.spots[now3].copy;
            return f.grain
              ? (f.shows || k >= 0) && (
                  <Picture
                    key={`${i}/${f.id}`}
                    face={f}
                    map={seen}
                    row={k}
                    rows={play.seen?.rows.length ?? 1}
                    column={mineToo ? shown : 0}
                    dim={f.dim}
                  />
                )
              : (!f.near || mineToo) && <Word key={i} up sign={{ text: f.shows.slice(1), x: f.x, y: f.y, size: f.side }} z={f.z} />;
          })}
          {now3 >= 0 && part?.window && scene.spots[now3].before !== undefined && (
            <Reader
              key={now3}
              part={at}
              from={view.spots[scene.spots[now3].before!]}
              to={view.spots[now3]}
              size={num(part.window, pick) / num(whole(play, scene.spots[scene.spots[now3].before!].id).side, pick, 14)}
              through={part.looks !== "sheets"}
              still={still}
              pin={pin}
            />
          )}
          {view.spots.map(
            (s) =>
              s.on && (
                <mesh
                  key={s.i}
                  position={s.at}
                  onClick={(e: ThreeEvent<MouseEvent>) => {
                    if (tapped(e)) {
                      e.stopPropagation();
                      visit(s.id, s.copy);
                    }
                  }}
                  onPointerOver={(e) => {
                    e.stopPropagation();
                    setOver(s.i);
                    document.body.style.cursor = "pointer";
                  }}
                  onPointerOut={() => {
                    setOver(-1);
                    document.body.style.cursor = "";
                  }}
                >
                  <boxGeometry args={[s.size[0] + 0.2, s.size[1], s.size[2]]} />
                  <meshBasicMaterial transparent opacity={0} depthWrite={false} />
                </mesh>
              ),
          )}
          <TagPins tags={names} box={tags} left={room && room.x > 100 ? room.x - 8 : 8} />
        </Slide>
      </Stage>
      <TagWords tags={names} box={tags} />
    </>
  );
}
