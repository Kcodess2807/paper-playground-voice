"use client";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { noise, random, signal } from "../lib/layouts";
import type { Focus } from "./Equation";
import { FLOOD, type Formation, formation } from "../lib/formations";

export type Place = "right" | "left" | "wide";
type Props = {
  /** Called when the first figure is on the screen. */ onDrawn?: () => void;
  figure: string;
  place: Place;
  focus?: Focus;
  still: boolean;
  live: boolean;
  paused: boolean;
  step: RefObject<number>;
  spin: RefObject<number>;
  /** How far through its years the arXiv chart has grown, 0 to 1. */ until: RefObject<number>;
  /** The opening screen, where a phone gives the figure more of the window. */ big?: boolean;
};

const VIEW = 10; // world units from top to bottom of the window
const SPREAD = 0.45; // how much later the last points leave than the first
const travel = (mix: number, delay: number) => {
  const t = Math.min(1, Math.max(0, mix * (1 + SPREAD) - delay * SPREAD));
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
};

const vertex = /* glsl */ `
  attribute vec3 from; attribute vec3 to; attribute vec4 dataFrom; attribute vec4 dataTo; attribute vec4 seed;
  uniform float mixing, time, live, keep, grain, imageFrom, imageTo, pixel, still, unit;
  uniform vec2 pointer, focus; uniform float focusOn, until;
  varying float ink;
  float travel(float m, float d) {
    float t = clamp(m * ${(1 + SPREAD).toFixed(2)} - d * ${SPREAD.toFixed(2)}, 0., 1.);
    return t < .5 ? 4. * t * t * t : 1. - pow(-2. * t + 2., 3.) / 2.;
  }
  vec3 swirl(vec3 p) {
    return vec3(sin(p.y * 1.3 + time * .5) + sin(p.z * 2.1 + 1.7), sin(p.z * 1.1 + time * .4) + sin(p.x * 1.9 + 4.2), sin(p.x * 1.2 + time * .6) + sin(p.y * 2.3 + 2.6));
  }
  void main() {
    float t = travel(mixing, seed.x);
    vec4 d = mix(dataFrom, dataTo, t);
    float image = mix(imageFrom, imageTo, t);
    vec3 p = mix(from, to, t);
    float loose = sin(3.14159 * t) * (1. - still) * smoothstep(0., .8, distance(from, to));
    p += (swirl(p * .45 + seed.xyz) * .8 + (seed.yzx - .5) * 1.6) * loose;
    p += sin(time * .7 + seed.xyz * 6.283) * .018 * (1. - still) * (1. - image);

    // Equation 4 of Ho et al.: what is left of the pixel, plus Gaussian noise.
    float value = clamp(keep * d.w + grain * seed.w, -1.25, 1.25);
    p.z += value * .55 * image;
    float bright = clamp(.5 + .5 * value, 0., 1.);
    float shown = 1. - bright;

    float phaseOn = step(0., d.z) * live;
    float behind = fract(time * .2 - d.z * .8);
    float pulse = phaseOn * smoothstep(0., .02, behind) * (1. - smoothstep(.02, .2, behind));

    // Papers that have not arrived yet wait above their month, unseen.
    float here = 1. - smoothstep(until, until + .03, to.x / ${FLOOD.width.toFixed(1)} + .5 + seed.y * .02);
    p.y += (1. - here) * (1. + seed.z * 2.);

    vec4 view = modelViewMatrix * vec4(p, 1.);
    vec2 away = view.xy - pointer;
    float near = exp(-dot(away, away) * 1.1) * (1. - still);
    view.xy += normalize(away + 1e-4) * near * .38;
    view.z += near * .8;

    // A chosen equation symbol keeps its part of the figure bright and fades the rest.
    float lit = max(1. - step(.3, abs(d.w - focus.x)), 1. - step(.3, abs(d.w - focus.y)));
    ink = mix((d.x * .95 + pulse * .6) * (1. - .85 * focusOn * (1. - lit)) + .35 * focusOn * lit, .25 + shown, image);
    ink *= here;
    float size = mix(d.y * (.034 + pulse * .03 + .01 * focusOn * lit), .008 + .07 * shown, image);
    gl_PointSize = max(size * unit * pixel * (${(VIEW * 2).toFixed(1)} / -view.z), 1.);
    gl_Position = projectionMatrix * view;
  }`;
const fragment = /* glsl */ `
  uniform vec3 color; varying float ink;
  void main() {
    float edge = length(gl_PointCoord - .5);
    float a = (1. - smoothstep(.34, .5, edge)) * clamp(ink, 0., 1.);
    if (a < .01) discard;
    gl_FragColor = vec4(color, a);
    #include <colorspace_fragment>
  }`;

const INK = new THREE.Color("#1B1A18");

function Swarm({
  figure,
  place,
  big,
  focus,
  still,
  live,
  step,
  spin,
  until,
  count,
}: Omit<Props, "paused" | "onDrawn"> & { count: number }) {
  const group = useRef<THREE.Group>(null!);
  const { size, viewport } = useThree();
  const goal = useRef<Formation>(null!);
  const pointer = useRef({ x: 99, y: 99 });
  const placed = useRef(false);

  const { geometry, material, uniforms, attribute } = useMemo(() => {
    const geometry = new THREE.BufferGeometry(),
      rand = random(11);
    const seeds = new Float32Array(count * 4).map((_, i) =>
      i % 4 < 3 ? rand() : Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()),
    );
    const attribute = {
      from: new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      to: new THREE.BufferAttribute(new Float32Array(count * 3), 3),
      dataFrom: new THREE.BufferAttribute(new Float32Array(count * 4), 4),
      dataTo: new THREE.BufferAttribute(new Float32Array(count * 4), 4),
      seed: new THREE.BufferAttribute(seeds, 4),
    };
    for (const [name, a] of Object.entries(attribute)) geometry.setAttribute(name, a);
    geometry.setAttribute("position", attribute.to);
    const u = (value: unknown) => ({ value });
    const uniforms = {
      mixing: u(1),
      time: u(0),
      live: u(1),
      keep: u(1),
      grain: u(0),
      imageFrom: u(0),
      imageTo: u(0),
      pixel: u(1),
      still: u(0),
      unit: u(1),
      pointer: u(new THREE.Vector2(99, 99)),
      focus: u(new THREE.Vector2(-9, -9)),
      focusOn: u(0),
      until: u(9),
      color: u(INK),
    } as Record<string, { value: any }>;
    // Built by hand: a <shaderMaterial uniforms> prop is copied, and later changes would never reach the GPU.
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    return { geometry, material, uniforms, attribute };
  }, [count]);

  useEffect(() => {
    const next = formation(figure, count),
      { from, to, dataFrom, dataTo, seed } = attribute;
    const first = !goal.current;
    if (first) {
      // The page opens with a picture of this figure, so the points start where the picture has them.
      (from.array as Float32Array).set(next.position);
      (dataFrom.array as Float32Array).set(next.data);
    } else {
      // Start from wherever each point is right now, so changes can interrupt each other.
      for (let i = 0; i < count; i++) {
        const t = travel(uniforms.mixing.value, seed.array[i * 4]);
        for (let j = i * 3; j < i * 3 + 3; j++) from.array[j] += (to.array[j] - from.array[j]) * t;
        for (let j = i * 4; j < i * 4 + 4; j++) dataFrom.array[j] += (dataTo.array[j] - dataFrom.array[j]) * t;
      }
    }
    // The new figure has its own place and size. Take them at once, and move the starting points so that nothing appears to jump.
    const g = group.current,
      { x, y, sx, sy } = spot(place, next, size, viewport, big);
    if (placed.current) {
      const off = g.position
        .clone()
        .sub(new THREE.Vector3(x, y, 0))
        .applyQuaternion(g.quaternion.clone().invert());
      for (let i = 0; i < count * 3; i += 3) {
        from.array[i] = (from.array[i] * g.scale.x + off.x) / sx;
        from.array[i + 1] = (from.array[i + 1] * g.scale.y + off.y) / sy;
        from.array[i + 2] = (from.array[i + 2] * g.scale.z + off.z) / sx;
      }
    }
    g.position.set(x, y, 0);
    g.scale.set(sx, sy, sx);
    uniforms.imageFrom.value = first
      ? next.image
        ? 1
        : 0
      : uniforms.imageFrom.value + (uniforms.imageTo.value - uniforms.imageFrom.value) * Math.min(1, uniforms.mixing.value);
    uniforms.imageTo.value = next.image ? 1 : 0;
    (to.array as Float32Array).set(next.position);
    (dataTo.array as Float32Array).set(next.data);
    from.needsUpdate = to.needsUpdate = dataFrom.needsUpdate = dataTo.needsUpdate = true;
    // The chart is put in place behind the page above it, so it stands ready when that moves away.
    uniforms.mixing.value = place === "wide" ? 1 : 0;
    goal.current = next;
  }, [figure, count, attribute, uniforms]);

  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType === "mouse") pointer.current = { x: (e.clientX / innerWidth - 0.5) * 2, y: (0.5 - e.clientY / innerHeight) * 2 };
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05),
      ease = (rate: number) => (still || !placed.current ? 1 : 1 - Math.exp(-rate * dt));
    const { width, height } = viewport,
      g = group.current,
      f = goal.current;
    uniforms.mixing.value = still ? 1 : Math.min(1, uniforms.mixing.value + dt / 1.7);
    // Pause stops everything that moves by itself. Figures still rebuild when a setting changes.
    if (live) uniforms.time.value += dt;
    uniforms.until.value =
      place === "wide"
        ? uniforms.until.value > 2
          ? until.current * 1.05
          : uniforms.until.value + (until.current * 1.05 - uniforms.until.value) * ease(9)
        : 9;
    uniforms.live.value += ((live && !still ? 1 : 0) - uniforms.live.value) * ease(5);
    uniforms.still.value = still ? 1 : 0;
    const only = focus?.show,
      soft = ease(only ? 6 : 14);
    uniforms.keep.value += ((only === "noise" ? 0 : only === "clean" ? 1 : signal(step.current)) - uniforms.keep.value) * soft;
    uniforms.grain.value += ((only === "clean" || only === "kept" ? 0 : noise(step.current)) - uniforms.grain.value) * soft;
    if (focus?.parts) uniforms.focus.value.set(focus.parts[0], focus.parts[1] ?? -9);
    uniforms.focusOn.value += ((focus?.parts ? 1 : 0) - uniforms.focusOn.value) * ease(6);
    uniforms.pixel.value = (size.height / VIEW) * Math.min(devicePixelRatio, 1.75);

    // This only moves when the window changes size.
    const { x, y, sx, sy } = spot(place, f, size, viewport, big),
      k = ease(3.2);
    g.position.x += (x - g.position.x) * k;
    g.position.y += (y - g.position.y) * k;
    g.scale.x += (sx - g.scale.x) * k;
    g.scale.y += (sy - g.scale.y) * k;
    g.scale.z = g.scale.x;
    // Points keep their proportion to the figure, whatever size it is drawn.
    uniforms.unit.value +=
      ((place === "wide" ? 0.95 : Math.max(0.5, g.scale.y * Math.sqrt(32400 / count) * 0.9)) - uniforms.unit.value) * k;

    if (Math.abs(spin.current) > 0.001) spin.current *= Math.exp(-0.5 * dt);
    const flat = place === "wide" || still,
      sway = flat ? 0 : f.image ? 0.4 : 1,
      m = pointer.current,
      seen = m.x < 9;
    g.rotation.y +=
      ((Math.sin(uniforms.time.value * 0.22) * 0.28 + (seen ? m.x * 0.12 : 0)) * sway +
        (place === "wide" ? 0 : spin.current) -
        g.rotation.y) *
      k;
    g.rotation.x += ((seen ? -m.y * 0.08 : 0) * sway - g.rotation.x) * k;
    if (seen) uniforms.pointer.value.lerp(tmp.set(m.x * width * 0.5, m.y * height * 0.5), ease(9));
    placed.current = true;
  });

  return (
    <group ref={group}>
      <points geometry={geometry} material={material} frustumCulled={false} />
    </group>
  );
}
const tmp = new THREE.Vector2();
/** Where a figure sits in the window, and how large. */
function spot(
  place: Place,
  f: Formation,
  size: { width: number; height: number },
  { width, height }: { width: number; height: number },
  big = false,
) {
  if (place === "wide") return { x: 0, y: -0.9, sx: width / FLOOD.width, sy: 1 };
  if (size.width < size.height * 1.05) {
    const s = Math.min((width * 0.9) / f.width, (height * (big ? 0.29 : 0.21)) / f.height);
    return { x: 0, y: height * (big ? 0.245 : 0.295), sx: s, sy: s };
  }
  const s = Math.min((width * 0.4) / f.width, (height * 0.8) / f.height);
  return { x: width * (place === "right" ? 0.245 : -0.25), y: 0, sx: s, sy: s };
}

/** The same points drawn flat, for browsers without WebGL. */
export function FlatField({ figure, place, focus }: Pick<Props, "figure" | "place" | "focus">) {
  const canvas = useRef<HTMLCanvasElement>(null!);
  useEffect(() => {
    const draw = () => {
      const c = canvas.current,
        W = (c.width = innerWidth),
        H = (c.height = innerHeight),
        ctx = c.getContext("2d")!,
        f = formation(figure, 14400);
      const tall = W < H * 1.05,
        px = H / VIEW,
        fit = tall ? Math.min((W * 0.9) / f.width, (H * 0.4) / f.height) : Math.min((W * 0.4) / f.width, (H * 0.8) / f.height);
      const [sx, sy] = place === "wide" ? [W / FLOOD.width, px] : [fit, fit];
      const cx = place === "wide" || tall ? W / 2 : W * (place === "right" ? 0.745 : 0.25),
        cy = place === "wide" ? H / 2 + 0.9 * px : tall ? H * 0.25 : H / 2;
      ctx.fillStyle = "#1B1A18";
      for (let i = 0; i < 14400; i++) {
        const b = 0.5 + f.data[i * 4 + 3] / 2;
        ctx.globalAlpha = f.image ? 1 - b : f.data[i * 4] * (focus?.parts && !focus.parts.includes(f.data[i * 4 + 3]) ? 0.15 : 0.8);
        ctx.fillRect(cx + f.position[i * 3] * sx, cy - f.position[i * 3 + 1] * sy, f.image ? 3 : 1.6, f.image ? 3 : 1.6);
      }
    };
    draw();
    addEventListener("resize", draw);
    return () => removeEventListener("resize", draw);
  }, [figure, place, focus?.parts?.join()]);
  return <canvas ref={canvas} />;
}

export default function Field(props: Props) {
  const count = useMemo(() => (innerWidth < 820 ? 14400 : 32400), []);
  return (
    <Canvas
      flat
      dpr={[1, 1.75]}
      frameloop={props.paused ? "never" : "always"}
      gl={{ antialias: false, powerPreference: "high-performance" }}
      onCreated={() => requestAnimationFrame(() => requestAnimationFrame(() => props.onDrawn?.()))}
      camera={{ fov: (Math.atan(0.25) * 360) / Math.PI, position: [0, 0, VIEW * 2] }}
    >
      <Swarm {...props} count={count} />
    </Canvas>
  );
}
