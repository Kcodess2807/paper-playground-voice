"use client";
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Layout, Vec } from "../lib/layouts";
import { DARK } from "../lib/scene";
import { type Sign, Word } from "./Stage";

/** Any model from lib/layouts.ts as solid parts. When the design changes, parts slide to their new places, and a pulse shows which way the data goes. */
export type Label = Sign & { z: number };
const MOST = 2000,
  SEGMENTS = 14,
  WAY = 3.6;
const pale = new THREE.Color("#E9E1D2"),
  ink = new THREE.Color(DARK),
  tint = new THREE.Color(),
  spot = new THREE.Object3D(),
  up = new THREE.Vector3(0, 1, 0),
  dir = new THREE.Vector3();
type Piece = { at: Vec; size: Vec; shade: number; phase: number; turn?: THREE.Quaternion };

/** A fine line along every edge of a box, always one pixel wide. It fades out on faces too small to carry one. */
export const outline = (s: { vertexShader: string; fragmentShader: string }) => {
  s.vertexShader = s.vertexShader.replace("void main() {", "varying vec2 vEdge;\nvoid main() { vEdge = uv;");
  s.fragmentShader = s.fragmentShader
    .replace("void main() {", "varying vec2 vEdge;\nvoid main() {")
    .replace(
      "#include <opaque_fragment>",
      "#include <opaque_fragment>\nvec2 wide = fwidth(vEdge), near = min(vEdge, 1.0 - vEdge) / wide; gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.02, 0.018, 0.014), 0.5 * (1.0 - smoothstep(0.5, 1.5, min(near.x, near.y))) * smoothstep(0.02, 0.1, 1.0 - max(wide.x, wide.y) * 6.0));",
    );
};

function Pieces({ pieces, round, still, stay }: { pieces: Piece[]; round?: "ball" | "rod"; still: boolean; stay?: boolean }) {
  // Room for every piece. Most scenes fit in 2,000. A bent rod is 14 pieces, so a model with many shortcuts needs more, and gets the next thousand up.
  const room = Math.max(MOST, Math.ceil(pieces.length / 1000) * 1000);
  const mesh = useRef<THREE.InstancedMesh>(null!),
    now = useMemo(() => ({ v: new Float32Array(room * 7), n: 0, time: 0 }), [room]);
  useLayoutEffect(() => {
    // New parts grow from almost nothing at the place where they belong.
    for (let i = now.n; i < pieces.length; i++)
      now.v.set([...pieces[i].at, ...(stay ? pieces[i].size : pieces[i].size.map((s) => s * 0.05)), 0], i * 7);
    now.n = mesh.current.count = pieces.length;
  }, [pieces, now, stay]);
  useFrame((_, dt) => {
    const d = Math.min(dt, 0.05),
      k = still ? 1 : 1 - Math.exp(-7 * d);
    now.time += still ? 0 : d;
    const wave = ((now.time % WAY) / WAY) * 1.25 - 0.1;
    for (let i = 0; i < now.n; i++) {
      const p = pieces[i],
        o = i * 7,
        v = now.v;
      if (!p) break;
      for (let j = 0; j < 3; j++) {
        v[o + j] += (p.at[j] - v[o + j]) * k;
        v[o + 3 + j] += (p.size[j] - v[o + 3 + j]) * k;
      }
      v[o + 6] += (p.shade - v[o + 6]) * k;
      const beat = still || p.phase < 0 ? 0 : Math.exp(-(((p.phase - wave) * 13) ** 2)),
        grow = 1 + beat * (round === "rod" ? 0.9 : round ? 0.07 : 0);
      spot.position.set(v[o], v[o + 1], v[o + 2]);
      spot.scale.set(v[o + 3] * grow, v[o + 4] * (round === "rod" ? 1 : grow), v[o + 5] * grow);
      if (p.turn) spot.quaternion.copy(p.turn);
      else spot.quaternion.identity();
      spot.updateMatrix();
      mesh.current.setMatrixAt(i, spot.matrix);
      mesh.current.setColorAt(i, tint.lerpColors(pale, ink, Math.min(1, v[o + 6] ** 1.15 + beat * 0.4)));
    }
    mesh.current.instanceMatrix.needsUpdate = true;
    if (mesh.current.instanceColor) mesh.current.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh
      key={room}
      ref={mesh}
      args={[undefined, undefined, room]}
      frustumCulled={false}
      castShadow={round !== "rod"}
      receiveShadow
      raycast={() => null}
    >
      {round === "ball" ? (
        <sphereGeometry args={[0.5, 20, 14]} />
      ) : round === "rod" ? (
        <cylinderGeometry args={[0.5, 0.5, 1, 8]} />
      ) : (
        <boxGeometry />
      )}
      <meshLambertMaterial toneMapped={false} onBeforeCompile={round ? undefined : outline} />
    </instancedMesh>
  );
}

/** `span` is how wide a floor the shadows need, for scenes that stand on one. */
export function Light({ span }: { span?: number }) {
  if (!span)
    return (
      <>
        <ambientLight intensity={2.1} />
        <directionalLight position={[-3, 8, 6]} intensity={1.7} />
      </>
    );
  const s = span / 2 + 2;
  return (
    <>
      <hemisphereLight args={["#FFFDF8", "#CFCBC4", 2.2]} />
      <directionalLight
        key={s}
        position={[-s * 0.75, s * 1.35, s * 0.12]}
        intensity={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-radius={5}
        shadow-bias={-0.0006}
        shadow-normalBias={0.03}
        shadow-camera-left={-s}
        shadow-camera-right={s}
        shadow-camera-top={s}
        shadow-camera-bottom={-s}
        shadow-camera-near={0.1}
        shadow-camera-far={s * 4}
      />
    </>
  );
}
export function Model({
  layout,
  labels = [],
  still,
  lit = true,
}: {
  layout: Layout;
  labels?: Label[];
  still: boolean;
  /** Brings its own light. */ lit?: boolean;
}) {
  const [boxes, balls, rods] = useMemo(() => {
    const piece = (b: Layout["blocks"][number]): Piece => ({
      at: [b.x, b.y, b.z],
      size: [b.w, b.h, b.d],
      shade: b.shade,
      phase: b.phase ?? -1,
    });
    // A bent rod is a chain of short straight ones.
    const chain = layout.rods.flatMap((r) => {
      const n = r.bend ? SEGMENTS : 1,
        bend = r.bend ?? [0, 0, 0],
        on = (t: number) => r.from.map((a, j) => a + (r.to[j] - a) * t + bend[j] * 2 * t * (1 - t)) as Vec,
        wide = r.shade && 0.02 + r.shade * 0.055;
      return Array.from({ length: n }, (_, i): Piece => {
        const a = on(i / n),
          b = on((i + 1) / n);
        dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        const long = dir.length() || 1e-4;
        return {
          at: a.map((v, j) => (v + b[j]) / 2) as Vec,
          size: [wide, long * 1.03, wide],
          shade: r.shade,
          phase: r.phase ? r.phase[0] + (r.phase[1] - r.phase[0]) * ((i + 0.5) / n) : -1,
          turn: new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()),
        };
      });
    });
    return [layout.blocks.filter((b) => !b.round).map(piece), layout.blocks.filter((b) => b.round).map(piece), chain];
  }, [layout]);
  return (
    <>
      {lit && <Light />}
      <Pieces pieces={boxes} still={still} />
      <Pieces pieces={balls} round="ball" still={still} />
      <Pieces pieces={rods} round="rod" still={still} stay />
      {labels.map((l) => (
        <Word key={l.text + l.x} sign={l} z={l.z} up />
      ))}
    </>
  );
}
