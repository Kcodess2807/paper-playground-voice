/** Each model as plain blocks and rods. lib/formations.ts turns them into points. */
export type Vec = [number, number, number];
/** `part` numbers the pieces an equation symbol can point to. `shade` is emphasis from 0 to 1. `phase` is how far along the route data has travelled, for the pulse. */
export type Block = {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  shade: number;
  phase?: number;
  round?: boolean;
  part?: number;
};
export type Rod = { from: Vec; to: Vec; bend?: Vec; shade: number; phase?: [number, number]; part?: number };
export type Layout = { blocks: Block[]; rods: Rod[] };

/** Left, bottom, near, right, top and far edge of everything in a layout. */
export function edges({ blocks, rods }: Layout): [number, number, number, number, number, number] {
  const at = [
    ...blocks.flatMap((b) => [
      [b.x - b.w / 2, b.y - b.h / 2, b.z - b.d / 2],
      [b.x + b.w / 2, b.y + b.h / 2, b.z + b.d / 2],
    ]),
    ...rods.flatMap((r) => [r.from, r.to, r.from.map((v, j) => (v + r.to[j] + (r.bend?.[j] ?? 0)) / 2)]),
  ];
  const low = (j: number) => Math.min(...at.map((p) => p[j])),
    high = (j: number) => Math.max(...at.map((p) => p[j]));
  return [low(0), low(1), high(2), high(0), high(1), low(2)];
}

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- Diffusion: Ho et al. 2020. 1,000 steps, noise rising linearly from 0.0001 to 0.02 (Section 4). ---- */
export const STEPS = 1000;
const kept = [1];
for (let t = 1; t <= STEPS; t++) kept.push(kept[t - 1] * (1 - (1e-4 + ((0.02 - 1e-4) * (t - 1)) / (STEPS - 1))));
/** Animation passes between whole steps, so blend the two nearest. */
const keptAt = (t: number) => {
  const i = Math.floor(t);
  return kept[i] + ((kept[i + 1] ?? kept[i]) - kept[i]) * (t - i);
};
/** Share of each pixel's original value left at step t: the square root of alpha-bar in Equation 4. */
export const signal = (t: number) => Math.sqrt(keptAt(t));

/** Share of pure noise mixed in at step t. */
export const noise = (t: number) => Math.sqrt(1 - keptAt(t));

/* ---- ResNet: He et al. 2015. Blocks per stage and output sizes from Table 1. One tile is 7 by 7 positions. ---- */
const STAGES: Record<number, number[]> = { 18: [2, 2, 2, 2], 34: [3, 4, 6, 3], 50: [3, 4, 6, 3], 101: [3, 4, 23, 3], 152: [3, 8, 36, 3] };
/** Deeper networks are pressed together lengthwise, so the whole of one still fits in view. */
export function resnetLayout(depth: number, shortcuts: boolean, longest = 17): Layout {
  const blocks: Block[] = [],
    rods: Rod[] = [];
  let x = 0;
  STAGES[depth].forEach((count, stage) => {
    // Side follows output size (56, 28, 14, 7) and thickness follows channels (64 to 512).
    const side = 4.8 / 2 ** stage,
      thick = 0.05 * 2 ** stage;
    for (let b = 0; b < count; b++) {
      const start = x - 0.09;
      for (let layer = 0; layer < (depth < 50 ? 2 : 3); layer++) {
        blocks.push({ x: x + thick / 2, y: 0, z: 0, w: thick, h: side, d: side, shade: 0.34 + stage * 0.14, part: 1 });
        x += thick + 0.17;
      }
      const end = x - 0.08;
      if (shortcuts) rods.push({ from: [start, side / 2, 0], to: [end, side / 2, 0], bend: [0, 1.5, 0], shade: 1, part: 2 });
      x += 0.12;
    }
    x += 0.16;
  });
  rods.push({ from: [-1, 0, 0], to: [x + 0.8, 0, 0], shade: 0.9, part: 3 });
  const at = (v: number) => v / x,
    press = Math.min(1, longest / x),
    mid = (x * press) / 2;
  for (const b of blocks) {
    b.phase = at(b.x);
    b.x = b.x * press - mid;
    b.w *= press;
  }
  for (const rod of rods) {
    rod.phase = [at(rod.from[0]), at(rod.to[0])];
    rod.from = [rod.from[0] * press - mid, rod.from[1], 0];
    rod.to = [rod.to[0] * press - mid, rod.to[1], 0];
  }
  return { blocks, rods };
}

/* ---- Graph network: Kipf and Welling 2016. k layers reach neighbours up to k steps away (Section 2.2). ---- */
export const NODES = 120;
const graph = (() => {
  const rand = random(21);
  const nodes: Vec[] = [];
  const dist = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  while (nodes.length < NODES) {
    const p: Vec = [rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1];
    if (Math.hypot(...p) > 1) continue;
    const at: Vec = [p[0] * 5.2, p[1] * 4.1, p[2] * 3.6];
    if (nodes.every((n) => dist(n, at) > 0.95)) nodes.push(at);
  }
  const edges = new Set<string>();
  const link = (a: number, b: number) => edges.add(a < b ? `${a},${b}` : `${b},${a}`);
  // Join everything into one connected graph, then add each node's two nearest neighbours.
  const joined = [0],
    rest = nodes.map((_, i) => i).slice(1);
  while (rest.length) {
    let best = [Infinity, 0, 0];
    for (const a of joined)
      for (const b of rest) {
        const d = dist(nodes[a], nodes[b]);
        if (d < best[0]) best = [d, a, b];
      }
    link(best[1], best[2]);
    joined.push(best[2]);
    rest.splice(rest.indexOf(best[2]), 1);
  }
  nodes.forEach((n, i) =>
    nodes
      .map((m, j) => [dist(n, m), j])
      .sort((a, b) => a[0] - b[0])
      .slice(1, 3)
      .forEach(([, j]) => link(i, j)),
  );
  const pairs = [...edges].map((e) => e.split(",").map(Number));
  const degree = nodes.map((_, i) => pairs.filter((p) => p.includes(i)).length);
  // Start from the best-connected node on the side facing the viewer.
  const start = nodes.reduce(
    (best, n, i) => (n[2] > 1 && degree[i] > degree[best] ? i : best),
    nodes.findIndex((n) => n[2] > 1),
  );
  const hops = nodes.map(() => Infinity);
  hops[start] = 0;
  for (const queue = [start]; queue.length;) {
    const at = queue.shift()!;
    for (const [a, b] of pairs) {
      const next = a === at ? b : b === at ? a : -1;
      if (next >= 0 && hops[next] === Infinity) {
        hops[next] = hops[at] + 1;
        queue.push(next);
      }
    }
  }
  return { nodes, pairs, degree, hops };
})();
/** Nodes the marked node hears from, not counting itself. */
export const reached = (layers: number) => graph.hops.filter((h) => h > 0 && h <= layers).length;
export function graphLayout(layers: number): Layout {
  const { nodes, pairs, degree, hops } = graph;
  return {
    blocks: nodes.map(([x, y, z], i) => {
      const on = hops[i] <= layers,
        s = hops[i] === 0 ? 0.85 : (on ? 0.34 : 0.2) + degree[i] * 0.045;
      return {
        x,
        y,
        z,
        w: s,
        h: s,
        d: s,
        round: true,
        part: 1,
        shade: hops[i] === 0 ? 1 : on ? 0.9 : 0.4,
        phase: on ? hops[i] * 0.2 : undefined,
      };
    }),
    rods: pairs.map(([p, q]) => {
      const [a, b] = hops[p] <= hops[q] ? [p, q] : [q, p],
        on = hops[b] <= layers;
      return { from: nodes[a], to: nodes[b], part: 2, shade: on ? 1 : 0.32, phase: on ? [hops[a] * 0.2, hops[b] * 0.2] : undefined };
    }),
  };
}

/* ---- A graph network reading a molecule: Sanchez-Lengeling et al. 2021. Piperitone, one of the article's own examples of a pungent smell. ---- */
const ATOMS: [number, number][] = [
  [0, 1],
  [0.87, 0.5],
  [0.87, -0.5],
  [0, -1],
  [-0.87, -0.5],
  [-0.87, 0.5],
  [0, 2],
  [1.73, -1],
  [-1.73, 1],
  [-1.73, 2],
  [-2.6, 0.5],
];
const BONDS: [number, number][] = [
    [0, 1],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 5],
    [5, 0],
    [0, 6],
    [2, 7],
    [5, 8],
    [8, 9],
    [8, 10],
  ],
  OXYGEN = 6;
export type Talk = { atoms: boolean; bonds: boolean; whole: boolean };
/** Every sheet is the same molecule one layer later. Lines between sheets show who hears from whom. */
export function moleculeLayout(layers: number, { atoms, bonds, whole }: Talk): Layout {
  const blocks: Block[] = [],
    rods: Rod[] = [],
    gap = 4.2,
    start = (-layers * gap) / 2 - 1,
    spot = (l: number, i: number): Vec => [start + l * gap, ATOMS[i][1] * 1.25 - 0.4, -ATOMS[i][0] * 1.25 - 0.5],
    phase = (l: number) => l / (layers + 0.8);
  const middle = (l: number, [a, b]: [number, number]) => {
      const p = spot(l, a),
        q = spot(l, b);
      return p.map((v, j) => (v + q[j]) / 2) as Vec;
    },
    end: Vec = [start + layers * gap + 3.4, 0, 0];
  for (let l = 0; l <= layers; l++) {
    ATOMS.forEach((_, i) => {
      const [x, y, z] = spot(l, i),
        s = i === OXYGEN ? 0.72 : 0.56;
      blocks.push({ x, y, z, w: s, h: s, d: s, round: true, shade: i === OXYGEN ? 1 : 0.62, phase: phase(l) });
    });
    BONDS.forEach(([a, b]) => rods.push({ from: spot(l, a), to: spot(l, b), shade: 0.5 }));
    if (l === layers) continue;
    const half = l + 0.5,
      top: Vec = [start + half * gap, 3.5, -0.4],
      when: [number, number] = [phase(l), phase(l + 1)],
      first: [number, number] = [phase(l), phase(half)],
      then: [number, number] = [phase(half), phase(l + 1)];
    ATOMS.forEach((_, i) => rods.push({ from: spot(l, i), to: spot(l + 1, i), shade: 0.12, phase: when }));
    if (atoms)
      for (const [a, b] of BONDS)
        for (const [u, v] of [
          [a, b],
          [b, a],
        ])
          rods.push({ from: spot(l, u), to: spot(l + 1, v), shade: 0.42, phase: when });
    if (bonds)
      BONDS.forEach((pair) => {
        const at = middle(half, pair);
        blocks.push({ x: at[0], y: at[1], z: at[2], w: 0.24, h: 0.24, d: 0.24, shade: 0.9, phase: phase(half) });
        for (const i of pair) {
          rods.push({ from: spot(l, i), to: at, shade: 0.3, phase: first });
          if (atoms) rods.push({ from: at, to: spot(l + 1, i), shade: 0.3, phase: then });
        }
      });
    if (whole) {
      blocks.push({ x: top[0], y: top[1], z: top[2], w: 0.95, h: 0.95, d: 0.95, round: true, shade: 1, phase: phase(half) });
      ATOMS.forEach((_, i) => {
        rods.push({ from: spot(l, i), to: top, shade: 0.2, phase: first });
        if (atoms) rods.push({ from: top, to: spot(l + 1, i), shade: 0.2, phase: then });
      });
      if (l) rods.push({ from: [top[0] - gap, top[1], top[2]], to: top, shade: 0.8, phase: when });
    }
  }
  // At the end everything is added up into one answer.
  blocks.push({ x: end[0], y: end[1], z: end[2], w: 1.15, h: 1.15, d: 1.15, round: true, shade: 1, phase: 1 });
  ATOMS.forEach((_, i) => rods.push({ from: spot(layers, i), to: end, shade: 0.35, phase: [phase(layers), 1] }));
  if (whole) rods.push({ from: [start + (layers - 0.5) * gap, 3.5, -0.4], to: end, shade: 0.8, phase: [phase(layers), 1] });
  return { blocks, rods };
}

/* ---- Transformer: Vaswani et al. 2017, Section 3.1 and Figure 1. ---- */
const HEIGHT = { attn: 0.27, cross: 0.27, ffn: 0.19, norm: 0.045 };
type Part = keyof typeof HEIGHT;
const SHADE: Record<Part, number> = { attn: 0.5, cross: 1, ffn: 0.3, norm: 0.75 };
export function transformer(layers: number, heads: number): Layout {
  const W = 3.2,
    D = 2.2,
    X = 2.9,
    blocks: Block[] = [],
    rods: Rod[] = [],
    crossings: number[] = [];
  const tower = (x: number, parts: Part[], from: number) => {
    const mine: Block[] = [];
    let y = -4.6;
    for (let l = 0; l < layers; l++) {
      for (const part of parts) {
        const h = HEIGHT[part],
          split = part === "attn" || part === "cross" ? heads : 1,
          slot = W / split;
        for (let k = 0; k < split; k++)
          mine.push({
            x: x + (k - (split - 1) / 2) * slot,
            y: y + h / 2,
            z: 0,
            w: split > 1 ? slot * 0.72 : W,
            h,
            d: D,
            shade: SHADE[part],
            part: part === "attn" || part === "cross" ? 1 : 2,
          });
        if (part === "cross") crossings.push(y + h / 2);
        y += h + 0.05;
      }
      y += 0.16;
    }
    for (const b of mine) b.phase = from + ((b.y + 4.6) / (y + 4.6)) * 0.4;
    blocks.push(...mine);
    return y;
  };
  const top = tower(-X, ["attn", "norm", "ffn", "norm"], 0);
  tower(X, ["attn", "norm", "cross", "norm", "ffn", "norm"], 0.5);
  // The encoder's output feeds the middle attention block of every decoder layer.
  for (const y of crossings)
    rods.push({
      from: [-X, top, 0],
      to: [X - W / 2, y, 0],
      bend: [0.3, 1.1 + (top - y) * 0.25, 0],
      shade: 0.9,
      phase: [0.4, 0.55],
      part: 3,
    });
  return { blocks, rods };
}

/* ---- A page of a paper: words as strokes, a title, a figure and an equation. No real text. ---- */
export function paperLayout(): Layout {
  const rand = random(5),
    blocks: Block[] = [],
    rods: Rod[] = [];
  const W = 6.6,
    H = 8.8,
    line = (x: number, y: number, width: number, h: number, shade: number) => {
      for (let at = 0; at < width - 0.12;) {
        const w = Math.min(width - at, 0.14 + rand() * 0.42);
        blocks.push({ x: x + at + w / 2, y, z: 0, w, h, d: 0.01, shade });
        at += w + 0.09;
      }
    };
  const corner: Vec[] = [
    [-W / 2, H / 2, 0],
    [W / 2, H / 2, 0],
    [W / 2, -H / 2, 0],
    [-W / 2, -H / 2, 0],
  ];
  corner.forEach((c, i) => rods.push({ from: c, to: corner[(i + 1) % 4], shade: 0.6 }));
  line(-2.3, 3.75, 4.6, 0.2, 1);
  line(-1.5, 3.4, 3, 0.2, 1);
  line(-1.1, 2.95, 2.2, 0.08, 0.55);
  for (let i = 0; i < 5; i++) line(-2.2, 2.45 - i * 0.19, i === 4 ? 2.6 : 4.4, 0.075, 0.6);
  for (const x of [-2.75, 0.15])
    for (let i = 0; i < 26; i++) {
      const y = 1.2 - i * 0.2;
      if (x > 0 && i < 11) continue; // space for the figure
      if (x < 0 && i > 13 && i < 18) continue; // space for the equation
      line(x, y, i % 9 === 8 ? 1.4 : 2.6, 0.075, i % 9 === 0 ? 0.95 : 0.6);
    }
  line(-2.2, -2.0, 1.5, 0.15, 1);
  // A small network drawn as the page's figure.
  const layer = [3, 4, 4, 2].map((n, l) => Array.from({ length: n }, (_, k): Vec => [0.4 + l * 0.7, 0.2 + (k - (n - 1) / 2) * 0.42, 0]));
  layer.forEach((nodes, l) =>
    nodes.forEach((a) => {
      blocks.push({ x: a[0], y: a[1], z: 0, w: 0.2, h: 0.2, d: 0.2, shade: 1, round: true });
      layer[l + 1]?.forEach((b) => rods.push({ from: a, to: b, shade: 0.4 }));
    }),
  );
  return { blocks, rods };
}
