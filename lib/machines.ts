import type { Link, Machine, Sign, Tile } from "../components/Stage";
import { halves, LETTERS, LONG, MAPS, type Reads, type Sees, SHAPES, SIDE } from "./live";
import { type Fills, SHEET_SIDE, SHEETS } from "./live-more";

const share = (v: ArrayLike<number>, top: number) => Float32Array.from(v, (x) => Math.min(1, Math.max(0, x / (top || 1))));
const best = (v: ArrayLike<number>) => {
  let b = 0;
  for (let i = 1; i < v.length; i++) if (v[i] > v[b]) b = i;
  return b;
};
const odds = (scores: ArrayLike<number>) => {
  const top = Math.max(...Array.from(scores)),
    e = Array.from(scores, (s) => Math.exp(s - top)),
    sum = e.reduce((a, b) => a + b);
  return e.map((x) => x / sum);
};

/** The picture network laid out from left to right: the drawing, one column per layer, then the answers. */
export function seeing(
  net: Sees,
  picture: Float32Array<ArrayBuffer>,
  off: ReadonlySet<number>,
  picked?: number,
): { machine: Machine; answer: number; sure: number } {
  const { layers } = net.set,
    { maps, scores } = net.run(picture, off),
    gap = 1.18,
    step = layers > 4 ? 1.75 : 2.2,
    y = (m: number) => ((MAPS - 1) / 2 - m) * gap,
    x = (l: number) => 3.5 + l * step;
  const tiles: Tile[] = [{ id: -1, x: 0, y: 0, w: 3.6, cols: SIDE, rows: SIDE, stage: 0, name: "Your drawing" }],
    values = [share(picture, 1)],
    links: Link[] = [];
  const mean = maps.map((t) =>
    Array.from({ length: MAPS }, (_, m) => {
      let s = 0;
      for (let i = 0; i < t.c; i++) s += Math.max(0, t.v[m * t.c + i]);
      return s / t.c;
    }),
  );
  maps.forEach((t, l) => {
    const n = Math.sqrt(t.c),
      top = Math.max(...t.v);
    for (let m = 0; m < MAPS; m++) {
      tiles.push({ id: l * 100 + m, x: x(l), y: y(m), w: 0.94, cols: n, rows: n, stage: l + 1, name: `Layer ${l + 1}, detector ${m + 1}` });
      values.push(share(t.v.subarray(m * t.c, (m + 1) * t.c), top));
    }
    // How much each detector passes on: how lit it is, times how strongly the next one listens.
    const w = net.weights[l * 2],
      from = l ? MAPS : 1,
      all: [number, number, number][] = [];
    for (let d = 0; d < MAPS; d++)
      for (let s = 0; s < from; s++) {
        let k = 0;
        for (let i = 0; i < 9; i++) k += Math.abs(w.v[d * w.c + s * 9 + i]);
        all.push([s, d, k * (l ? mean[l - 1][s] : 1)]);
      }
    const most = Math.max(...all.map((a) => a[2]), 1e-6),
      mine = picked === undefined || picked < 0 ? undefined : picked;
    for (const [s, d, k] of all)
      if (mine === undefined ? !l || k / most > 0.3 : mine === l * 100 + d || (l && mine === (l - 1) * 100 + s))
        links.push({
          from: l ? [x(l - 1) + 0.5, y(s)] : [1.85, y(d) * 0.4],
          to: [x(l) - 0.5, y(d)],
          weight: off.has(l * 100 + d) || (l && off.has((l - 1) * 100 + s)) ? 0 : k / most,
        });
  });
  const p = odds(scores.v),
    top = best(p),
    end = x(layers - 1),
    W = net.weights.at(-2)!,
    pull = SHAPES.flatMap((_, k) => mean[layers - 1].map((a, m) => [k, m, Math.max(0, W.v[k * MAPS + m] * a)] as const)),
    most = Math.max(...pull.map((q) => q[2]), 1e-6);
  const ay = (k: number) => (2 - k) * 1.5,
    signs: Sign[] = [
      { text: "Your drawing", x: 0, y: -2.35, size: 0.5, look: "faint" },
      {
        text: layers > 1 ? `${layers} layers of detectors` : "1 layer of detectors",
        x: (x(0) + end) / 2,
        y: -5.05,
        size: 0.5,
        look: "faint",
      },
      ...SHAPES.map((s, k): Sign => ({
        text: `${s} ${Math.round(p[k] * 100)}%`,
        x: end + 3.2,
        y: ay(k) + 0.42,
        size: 0.62,
        look: k === top ? undefined : "faint",
      })),
    ];
  for (const [k, m, v] of pull)
    if (picked === undefined || picked < 0 ? k === top && v / most > 0.1 : picked === (layers - 1) * 100 + m)
      links.push({ from: [end + 0.5, y(m)], to: [end + 1.7, ay(k)], weight: v / most });
  return {
    machine: { tiles, values, links, signs, bars: SHAPES.map((_, k) => ({ x: end + 1.8, y: ay(k), w: 2.8, value: p[k] })) },
    answer: top,
    sure: p[top],
  };
}
/** Which shape makes a detector light up the most, measured on fresh drawings. */
export function likes(net: Sees, id: number, drawings: [Float32Array<ArrayBuffer>, number][]) {
  const sum = SHAPES.map(() => 0);
  for (const [p, k] of drawings) {
    const t = net.run(p).maps[Math.floor(id / 100)],
      m = id % 100;
    for (let i = 0; i < t.c; i++) sum[k] += Math.max(0, t.v[m * t.c + i]);
  }
  const total = sum.reduce((a, b) => a + b);
  return total < 1e-3 ? undefined : { shape: best(sum), share: Math.max(...sum) / total };
}
export const pooled = (layers: number, l: number) => SIDE / 2 ** halves(layers).filter((h) => h < l).length;

/** The letter network laid out from the bottom up: letters in, one row per layer, letters out. */
export function reading(
  net: Reads,
  word: number[],
  want: number[],
  off: ReadonlySet<number>,
  picked?: number,
): { machine: Machine; said: number[] } {
  const { layers, heads } = net.set,
    { looks, states, scores } = net.run(word, off),
    step = 2.3,
    x = (i: number) => (i - (LONG - 1) / 2) * 1.95,
    y = (l: number) => (l - layers / 2) * step;
  const tiles: Tile[] = [],
    values: Float32Array[] = [],
    links: Link[] = [],
    signs: Sign[] = [],
    said = want.map((_, i) => best(scores.v.subarray(i * scores.c, (i + 1) * scores.c)));
  states.forEach((s, l) => {
    const top = s.v.reduce((a, b) => Math.max(a, Math.abs(b)), 0);
    for (let i = 0; i < LONG; i++) {
      tiles.push({
        id: l * 100 + i,
        x: x(i),
        y: y(l),
        w: 1.5,
        cols: 8,
        rows: 4,
        stage: l * 2,
        name: l ? `Place ${i + 1} after layer ${l}` : `Letter ${LETTERS[word[i]]} as numbers`,
      });
      values.push(share(s.v.subarray(i * s.c, (i + 1) * s.c).map(Math.abs), top));
    }
  });
  looks.forEach((mine, l) => {
    for (let i = 0; i < LONG; i++)
      for (let j = 0; j < LONG; j++) {
        let w = 0;
        for (let h = 0; h < heads; h++) if (!off.has(l * 100 + h)) w = Math.max(w, mine[h].v[i * LONG + j]);
        if (picked === undefined ? w > 0.12 : picked === (l + 1) * 100 + i || picked === l * 100 + j)
          links.push({ from: [x(j), y(l) + 0.42], to: [x(i), y(l + 1) - 0.42], weight: w });
      }
  });
  word.forEach((k, i) => signs.push({ text: LETTERS[k], x: x(i), y: y(0) - 1.12, size: 0.85, look: "box" }));
  said.forEach((k, i) => signs.push({ text: LETTERS[k], x: x(i), y: y(layers) + 1.12, size: 0.85, look: k === want[i] ? "lit" : "box" }));
  return { machine: { tiles, values, links, signs, bars: [] }, said };
}

/** The U-Net laid out as a valley: down on the left, up on the right, with the shortcuts straight across. */
export function filling(
  net: Fills,
  picture: Float32Array<ArrayBuffer>,
  off: ReadonlySet<number>,
): { machine: Machine; filled: Float32Array } {
  const { levels: L, shortcuts } = net.set,
    { maps, said } = net.run(picture, off),
    stages = 2 * L + 1,
    step = 2.35,
    first = -L * step,
    deep = (i: number) => L - Math.abs(L - i),
    w = (i: number) => [1.02, 0.86, 0.7, 0.56][deep(i)],
    x = (i: number) => first + i * step,
    y = (i: number) => -deep(i) * 2.5,
    tall = (i: number) => w(i) * 1.62,
    wide = (i: number) => w(i) * 1.08;
  const filled = Float32Array.from(said.v, (v) => 1 / (1 + Math.exp(-v))),
    end = L * step,
    big = 3.7,
    high = 4.1;
  const tiles: Tile[] = [{ id: -1, x: -end, y: high, w: big, cols: SHEET_SIDE, rows: SHEET_SIDE, stage: 0, name: "Your drawing" }],
    values = [picture as Float32Array],
    links: Link[] = [];
  maps.forEach((t, i) => {
    const n = Math.sqrt(t.c),
      top = Math.max(...t.v);
    for (let m = 0; m < SHEETS; m++) {
      tiles.push({
        id: i * 100 + m,
        x: x(i) + ((m % 2) - 0.5) * w(i) * 1.08,
        y: y(i) + (1 - Math.floor(m / 2)) * w(i) * 1.08,
        w: w(i),
        cols: n,
        rows: n,
        stage: i * 1.5 + 1,
        name: `Stage ${i + 1}, sheet ${m + 1}`,
      });
      values.push(share(t.v.subarray(m * t.c, (m + 1) * t.c), top));
    }
  });
  tiles.push({ id: -2, x: end, y: high, w: big, cols: SHEET_SIDE, rows: SHEET_SIDE, stage: stages * 1.5 + 1, name: "What it filled" });
  values.push(filled.map((v, i) => Math.max(v, picture[i] * 0.3)));
  const lead = (a: number, b: number) => {
    const down = y(b) < y(a);
    links.push({
      from: [x(a), y(a) + (down ? -tall(a) : tall(a))],
      to: [x(b) - (down ? 0 : wide(b)), down ? y(b) + tall(b) : y(b)],
      weight: 0.55,
    });
  };
  links.push(
    { from: [-end, high - big / 2], to: [x(0), tall(0)], weight: 0.55 },
    { from: [end, tall(0)], to: [end, high - big / 2], weight: 0.55 },
  );
  for (let i = 1; i < stages; i++) lead(i - 1, i);
  if (shortcuts)
    for (let i = 0; i < L; i++)
      for (const s of [-0.5, 0.5])
        links.push({ from: [x(i) + wide(i), y(i) + s * w(i)], to: [x(stages - 1 - i) - wide(i), y(i) + s * w(i)], weight: 0.9 });
  const signs: Sign[] = [
    { text: "Your drawing", x: -end, y: high + big / 2 + 0.5, size: 0.6, look: "faint" },
    { text: "What it fills", x: end, y: high + big / 2 + 0.5, size: 0.6, look: "faint" },
    ...(shortcuts ? [{ text: "Shortcuts", x: 0, y: 1.1, size: 0.6, look: "faint" } as Sign] : []),
  ];
  return { machine: { tiles, values, links, signs, bars: [] }, filled };
}
