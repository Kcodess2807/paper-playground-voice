"use client";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/** What is printed on the top page of a pile. */
export type Cover = {
  name: string;
  topic: string;
  year: number;
  about: string;
  title: string;
  by: string;
  links: [string, string][];
  open: boolean;
};
/** A cover in the scene: its page's middle, how the page lies, and its width. */
export type Sheet = { cover: Cover; at: THREE.Vector3; turn: THREE.Quaternion; wide: number };
const W = 704,
  H = 928,
  EDGE = 52,
  SERIF = '"STIX Two Text Variable", "Times New Roman", serif',
  SANS = '"Instrument Sans Variable", system-ui, sans-serif';

/** Prints one cover. Every line is real, so nothing has to change as a visitor comes closer: it only gets large enough to read. */
function print(c: Cover) {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext("2d")!,
    [paper, ink, soft] = c.open ? ["#1B1A18", "#F6F0E4", "#BDB4A3"] : ["#FBF8F1", "#1B1A18", "#5E5A53"];
  let y = EDGE;
  x.fillStyle = paper;
  x.fillRect(0, 0, W, H);
  if (!c.open) {
    x.strokeStyle = "#A8A39A";
    x.lineWidth = 6;
    x.strokeRect(0, 0, W, H);
  }
  x.textBaseline = "top";
  const write = (text: string, size: number, font: string, colour: string, lines: number, gap = 1.25) => {
    x.font = `${size}px ${font}`;
    x.fillStyle = colour;
    const rows = [""];
    for (const word of text.split(" ")) {
      const next = rows.at(-1) ? `${rows.at(-1)} ${word}` : word;
      if (x.measureText(next).width <= W - EDGE * 2) rows[rows.length - 1] = next;
      else rows.push(word);
    }
    if (rows.length > lines) {
      rows.length = lines;
      rows[lines - 1] += "…";
    }
    for (const r of rows) {
      x.fillText(r, EDGE, y);
      y += size * gap;
    }
  };
  const rule = () => {
    x.fillStyle = soft;
    x.globalAlpha = 0.45;
    x.fillRect(EDGE, y, W - EDGE * 2, 2);
    x.globalAlpha = 1;
  };
  x.font = `24px ${SANS}`;
  x.fillStyle = soft;
  x.fillText(c.topic, EDGE, y);
  x.textAlign = "right";
  x.fillText(`${c.year}`, W - EDGE, y);
  x.textAlign = "left";
  y += 58;
  let big = 104;
  do x.font = `${(big -= 4)}px ${SERIF}`;
  while (x.measureText(c.name).width > W - EDGE * 2 && big > 40);
  write(c.name, big, SERIF, ink, 1, 1.3);
  write(c.about, 45, SERIF, ink, 6, 1.26);
  y += 26;
  rule();
  y += 28;
  write(c.title, 31, SANS, ink, 4);
  y += 6;
  write(c.by, 28, SANS, soft, 1);
  y = Math.max(y + 20, H - EDGE - (c.links.length + +c.open) * 42);
  for (const [what, who] of c.links) write(`${what} ${who}`, 25, SANS, soft, 1, 42 / 25);
  if (c.open) write("Opens as a playground", 25, SANS, ink, 1);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Covers large enough to read. The rest of the globe keeps its plain pages, so only a few are ever printed. */
export default function Covers({
  sheets,
  show,
  shown,
}: {
  sheets: Sheet[];
  show: (i: number) => boolean;
  shown: (list: number[]) => void;
}) {
  const group = useRef<THREE.Group>(null!),
    { camera, size, gl } = useThree(),
    [list, setList] = useState<number[]>([]),
    [fonts, setFonts] = useState(false),
    wait = useRef(0),
    prints = useMemo(() => new Map<number, THREE.CanvasTexture>(), []);
  const flat = useMemo(() => new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), []),
    v = useMemo(() => new THREE.Vector3(), []),
    n = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    let here = true;
    Promise.all([document.fonts.load(`40px ${SERIF}`), document.fonts.load(`24px ${SANS}`)]).finally(() => here && setFonts(true));
    return () => {
      here = false;
      prints.forEach((t) => t.dispose());
      prints.clear();
    };
  }, [prints]);
  /** How many pixels wide a cover is now, or 0 when it is out of sight. */
  const wide = (s: Sheet) => {
    group.current.localToWorld(v.copy(s.at));
    n.copy(v).normalize();
    const cam = camera as THREE.PerspectiveCamera,
      far = cam.position.z - v.z;
    if (n.z < 0.45 || far < 0.1) return 0;
    const px = (s.wide * cam.projectionMatrix.elements[5] * size.height) / 2 / far;
    v.project(cam);
    const spare = (px * 1.4) / Math.min(size.width, size.height);
    return Math.abs(v.x) > 1 + spare || Math.abs(v.y) > 1 + spare ? 0 : px;
  };
  useFrame((_, dt) => {
    for (const m of group.current.children) {
      const mat = (m as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.opacity = Math.min(1, Math.max(0, (wide(sheets[m.userData.i]) - 62) / 34));
    }
    if (!fonts || (wait.current -= dt) > 0) return;
    wait.current = 0.12;
    const now = sheets
      .map((s, i) => [i, show(i) ? wide(s) : 0, v.x * v.x + v.y * v.y])
      .filter(([, px]) => px > 64)
      .sort((a, b) => a[2] - b[2])
      .slice(0, 14)
      .map(([i]) => i);
    // One new cover at a time, so that zooming never stutters.
    const fresh = now.find((i) => !prints.has(i));
    if (fresh !== undefined) {
      const t = print(sheets[fresh].cover);
      gl.initTexture(t);
      prints.set(fresh, t);
      wait.current = 0;
    }
    const ready = now.filter((i) => prints.has(i)).sort((a, b) => a - b);
    if (ready.join() !== list.join()) {
      setList(ready);
      shown(ready);
    }
  });
  return (
    <group ref={group}>
      {list.map((i) => (
        <mesh
          key={i}
          userData={{ i }}
          geometry={flat}
          position={sheets[i].at}
          quaternion={sheets[i].turn}
          scale={[sheets[i].wide, 1, sheets[i].wide * (H / W)]}
          raycast={() => null}
          renderOrder={2}
        >
          <meshBasicMaterial map={prints.get(i)} transparent opacity={0} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}
