"use client";
import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import * as THREE from "three";
import { edges, type Layout } from "../lib/layouts";
import { cat } from "../lib/cat";
import { PLAYERS, STEPS } from "../lib/ppo";
import { DARK, GREY } from "../lib/scene";
import { type Label, Light, Model } from "./Model";
import { Stage, useInside } from "./Stage";

type Size = [number, number, number, number, number, number];
type Frame = { size: Size; side: number; tilt: number; still: boolean; label: string };

/** The photo that goes in, standing where the first layer meets it. */
function Photo({ x }: { x: number }) {
  const map = useMemo(() => {
    const n = 160,
      c = Object.assign(document.createElement("canvas"), { width: n, height: n }),
      g = c.getContext("2d")!,
      image = g.createImageData(n, n);
    for (let i = 0; i < n * n; i++) {
      const v = 0.5 + cat(((i % n) / n) * 2 - 1, 1 - (Math.floor(i / n) / n) * 2) / 2;
      image.data.set([27 + 223 * v, 26 + 218 * v, 24 + 208 * v, 255], i * 4);
    }
    g.putImageData(image, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  return (
    <mesh position={[x, 0, 0]} rotation={[0, -0.95, 0]}>
      <planeGeometry args={[4.8, 4.8]} />
      <meshBasicMaterial map={map} side={THREE.DoubleSide} toneMapped={false} />
    </mesh>
  );
}
export function ModelScene({
  layout,
  labels,
  photo,
  pad = [0, 0, 0, 0, 0, 0],
  ...frame
}: Omit<Frame, "size"> & { layout: Layout; labels?: Label[]; photo?: boolean; pad?: Size }) {
  const box = useRef<HTMLDivElement>(null),
    room = useInside(box),
    size = useMemo(() => edges(layout).map((v, i) => v + pad[i]) as Size, [layout, pad]);
  return (
    <div className="bench-scene" ref={box}>
      <Stage {...frame} size={size} side={room && room.w < 420 ? frame.side * 1.35 : frame.side} room={room} page>
        <Model layout={layout} labels={labels} still={frame.still} />
        {photo && <Photo x={size[0] + 1.6} />}
      </Stage>
    </div>
  );
}

/** Eight carts with a pole each, playing back what the players really did. `clock` is the step being shown. */
function Carts({ film, clock }: { film: RefObject<Float32Array | undefined>; clock: RefObject<number> }) {
  const carts = useRef<THREE.Group>(null!);
  useFrame(() => {
    const f = film.current,
      t = Math.min(STEPS - 1, Math.floor(clock.current));
    carts.current.children.forEach((c, p) => {
      const i = (t * PLAYERS + p) * 2;
      c.position.x = f ? f[i] * 1.35 : 0;
      c.children[0].rotation.z = f ? -f[i + 1] : 0;
    });
  });
  const z = (p: number) => ((PLAYERS - 1) / 2 - p) * 1.25;
  return (
    <>
      <Light />
      {Array.from({ length: PLAYERS }, (_, p) => (
        <mesh key={p} position={[0, -0.32, z(p)]}>
          <boxGeometry args={[7, 0.05, 0.09]} />
          <meshBasicMaterial color="#A8A39A" toneMapped={false} />
        </mesh>
      ))}
      <group ref={carts}>
        {Array.from({ length: PLAYERS }, (_, p) => (
          <group key={p} position={[0, 0, z(p)]}>
            <group>
              <mesh position={[0, 1.05, 0]}>
                <boxGeometry args={[0.11, 2.1, 0.11]} />
                <meshLambertMaterial color={GREY} toneMapped={false} />
              </mesh>
              <mesh position={[0, 2.15, 0]}>
                <sphereGeometry args={[0.17, 16, 12]} />
                <meshLambertMaterial color={DARK} toneMapped={false} />
              </mesh>
            </group>
            <mesh>
              <boxGeometry args={[1, 0.5, 0.66]} />
              <meshLambertMaterial color={DARK} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </>
  );
}
export function CartScene({ film, clock, ...frame }: Frame & { film: RefObject<Float32Array | undefined>; clock: RefObject<number> }) {
  const box = useRef<HTMLDivElement>(null),
    room = useInside(box);
  return (
    <div className="bench-scene" ref={box}>
      <Stage {...frame} room={room} page>
        <Carts film={film} clock={clock} />
      </Stage>
    </div>
  );
}
