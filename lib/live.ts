import {
  add,
  conv,
  flip,
  learner,
  level,
  make,
  mul,
  normal,
  random,
  relu,
  scale,
  seeded,
  shrink,
  softmax,
  type T,
  trace,
  wrong,
} from "./tensor";

/** Small models that really learn, in the browser. Each keeps the design of its kind and is shrunk until it can run here. */
export type Setup = {
  layers: number;
  heads: number;
  shortcuts: boolean;
  /** Tells a Transformer where each letter stands. */ order: boolean;
  /** What it must learn. */ task: number;
};
export type Live = {
  weights: T[];
  /** One round of practice. Returns how wrong it was. */ step: () => number;
  /** Share right on examples it has not practised on. */ test: () => number;
};

// ---------- Pictures ----------
export const SHAPES = ["Circle", "Square", "Triangle", "Cross", "Zigzag"],
  SIDE = 16,
  MAPS = 8;
type Line = [number, number][];
const OUTLINE: Line[][] = [
  [Array.from({ length: 25 }, (_, i) => [Math.cos(i * 0.2618), Math.sin(i * 0.2618)])],
  [
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
      [-1, -1],
    ],
  ],
  [
    [
      [0, -1],
      [1, 0.9],
      [-1, 0.9],
      [0, -1],
    ],
  ],
  [
    [
      [-1, -1],
      [1, 1],
    ],
    [
      [1, -1],
      [-1, 1],
    ],
  ],
  [
    [
      [-1, 0.7],
      [-0.4, -0.7],
      [0.1, 0.7],
      [0.5, -0.7],
      [1, 0.7],
    ],
  ],
];
/** Lines drawn small, always centred and at one size, so it does not matter where or how large they were drawn. */
export function sketch(lines: Line[], thick = 0.85): Float32Array<ArrayBuffer> {
  const all = lines.flat(),
    out = new Float32Array(SIDE * SIDE);
  if (!all.length) return out;
  const xs = all.map((p) => p[0]),
    ys = all.map((p) => p[1]),
    l = Math.min(...xs),
    t = Math.min(...ys),
    w = Math.max(...xs) - l,
    h = Math.max(...ys) - t,
    k = (SIDE - 5) / Math.max(w, h, 1e-3),
    X = (x: number) => (x - l - w / 2) * k + SIDE / 2 - 0.5,
    Y = (y: number) => (y - t - h / 2) * k + SIDE / 2 - 0.5;
  for (const line of lines)
    for (let i = 0; i < Math.max(1, line.length - 1); i++) {
      const [ax, ay] = [X(line[i][0]), Y(line[i][1])],
        q = line[i + 1] ?? line[i],
        dx = X(q[0]) - ax,
        dy = Y(q[1]) - ay,
        d = dx * dx + dy * dy || 1;
      for (let p = 0; p < out.length; p++) {
        const x = p % SIDE,
          y = (p / SIDE) | 0,
          u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / d));
        out[p] = Math.max(out[p], Math.min(1, Math.max(0, 1 + thick - Math.hypot(x - ax - u * dx, y - ay - u * dy))));
      }
    }
  return out;
}
/** A shape as an unsteady hand might draw it. */
export function scribble(kind: number, rnd: () => number): Line[] {
  const a = (rnd() - 0.5) * 0.55,
    sx = 0.75 + rnd() * 0.5,
    sy = 0.75 + rnd() * 0.5,
    lean = (rnd() - 0.5) * 0.35;
  return OUTLINE[kind].map((line) =>
    line.map(([x, y]) => {
      const u = x * sx + y * lean + normal(rnd) * 0.05,
        v = y * sy + normal(rnd) * 0.05;
      return [u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)];
    }),
  );
}
/** Where the picture is halved: after the first layer, and again after a third of them. */
export const halves = (layers: number) => [0, Math.max(1, Math.floor(layers / 3))];
export class Sees implements Live {
  weights: T[];
  private learn: () => void;
  private exam: [Float32Array<ArrayBuffer>, number][];
  constructor(
    readonly set: Setup,
    private rnd = seeded(5),
  ) {
    this.weights = Array.from({ length: set.layers }, (_, i) => [
      random(MAPS, (i ? MAPS : 1) * 9, Math.sqrt(2 / ((i ? MAPS : 1) * 9)) * (set.shortcuts && i ? 0.3 : 1), rnd),
      make(MAPS, 1),
    ]).flat();
    this.weights.push(random(SHAPES.length, MAPS, 0.3, rnd), make(SHAPES.length, 1));
    this.learn = learner(this.weights, 0.004);
    const other = seeded(99);
    this.exam = Array.from({ length: 100 }, (_, i) => [sketch(scribble(i % 5, other)), i % 5]);
  }
  /** What every layer sees, and the scores. `off` silences one detector: its layer times 100, plus its place. */
  run(picture: Float32Array<ArrayBuffer>, off?: ReadonlySet<number>) {
    const maps: T[] = [],
      { layers, shortcuts } = this.set;
    let x = make(1, SIDE * SIDE, picture);
    for (let i = 0; i < layers; i++) {
      const y = relu(add(conv(x, this.weights[i * 2]), this.weights[i * 2 + 1]), 0.02);
      x = shortcuts && i ? add(x, y) : y;
      if (off) for (let m = 0; m < MAPS; m++) if (off.has(i * 100 + m)) x.v.fill(0, m * x.c, (m + 1) * x.c);
      maps.push(x);
      if (halves(layers).includes(i) && x.c > 16) x = shrink(x);
    }
    const scores = flip(add(mul(this.weights.at(-2)!, shrink(x, true)), this.weights.at(-1)!));
    return { maps, scores };
  }
  step() {
    let loss = 0;
    for (let i = 0; i < 16; i++) {
      const k = (this.rnd() * 5) | 0,
        { scores } = this.run(sketch(scribble(k, this.rnd)));
      loss += wrong(scores, [k], 1 / 16) / 16;
      trace(scores);
    }
    this.learn();
    return loss;
  }
  test(off?: ReadonlySet<number>) {
    return (
      this.exam.filter(([p, k]) => {
        const s = this.run(p, off).scores.v;
        return s.indexOf(Math.max(...s)) === k;
      }).length / this.exam.length
    );
  }
}

// ---------- Letters ----------
export const LETTERS = "ABCDEFGH",
  LONG = 6,
  TASKS = ["Write it backwards", "Put it in order", "Shift by one"];
export const solve = (word: number[], task: number) =>
  task === 0 ? [...word].reverse() : task === 1 ? [...word].sort((a, b) => a - b) : word.map((_, i) => word[(i + 1) % word.length]);
const WIDE = 32;
export class Reads implements Live {
  weights: T[];
  private learn: () => void;
  private exam: number[][];
  private letters: T;
  private places: T;
  private out: T;
  private blocks: { q: T[]; k: T[]; v: T[]; o: T; a: T; ab: T; b: T }[];
  constructor(
    readonly set: Setup,
    private rnd = seeded(3),
  ) {
    const w = (r: number, c: number) => random(r, c, Math.sqrt(1 / r), rnd),
      h = set.heads,
      d = WIDE / h,
      many = (n: number, f: () => T) => Array.from({ length: n }, f);
    this.letters = random(LETTERS.length, WIDE, 0.5, rnd);
    this.places = random(LONG, WIDE, 0.5, rnd);
    this.out = random(WIDE, LETTERS.length, 0.1, rnd);
    this.blocks = many2(set.layers, () => ({
      q: many(h, () => w(WIDE, d)),
      k: many(h, () => w(WIDE, d)),
      v: many(h, () => w(WIDE, d)),
      o: w(d, WIDE),
      a: w(WIDE, 48),
      ab: make(1, 48),
      b: w(48, WIDE),
    }));
    this.weights = [this.letters, this.places, this.out, ...this.blocks.flatMap((b) => [...b.q, ...b.k, ...b.v, b.o, b.a, b.ab, b.b])];
    this.learn = learner(this.weights, 0.003);
    const other = seeded(77);
    this.exam = Array.from({ length: 60 }, () => word(other));
  }
  /** Every layer's attention (one grid per head), each letter's numbers after every layer, and the scores. */
  run(letters: number[], off?: ReadonlySet<number>) {
    const pickRow = (t: T, rows: number[]) =>
      mul(
        make(
          rows.length,
          t.r,
          Float32Array.from({ length: rows.length * t.r }, (_, i) => (i % t.r === rows[(i / t.r) | 0] ? 1 : 0)),
        ),
        t,
      );
    let x = pickRow(this.letters, letters);
    if (this.set.order) x = add(x, this.places);
    const looks: T[][] = [],
      states: T[] = [x],
      join = (a: T, b: T) => (this.set.shortcuts ? add(a, b) : b);
    this.blocks.forEach((b, l) => {
      const n = level(x),
        mine: T[] = [];
      let sum: T | undefined;
      b.q.forEach((_, h) => {
        const a = softmax(scale(mul(mul(n, b.q[h]), flip(mul(n, b.k[h]))), Math.sqrt(this.set.heads / WIDE)));
        mine.push(a);
        const y = scale(mul(mul(a, mul(n, b.v[h])), b.o), off?.has(l * 100 + h) ? 0 : 1);
        sum = sum ? add(sum, y) : y;
      });
      looks.push(mine);
      x = join(x, sum!);
      x = join(x, mul(relu(add(mul(level(x), b.a), b.ab)), b.b));
      states.push(x);
    });
    return { looks, states, scores: mul(level(x), this.out) };
  }
  step() {
    let loss = 0;
    for (let i = 0; i < 16; i++) {
      const w = word(this.rnd),
        { scores } = this.run(w);
      loss += wrong(scores, solve(w, this.set.task), 1 / 16) / 16;
      trace(scores);
    }
    this.learn();
    return loss;
  }
  /** Share of single letters right. */
  test(off?: ReadonlySet<number>) {
    let ok = 0;
    for (const w of this.exam) {
      const s = this.run(w, off).scores,
        want = solve(w, this.set.task);
      want.forEach((k, i) => {
        const line = s.v.subarray(i * s.c, (i + 1) * s.c);
        if (line.indexOf(Math.max(...line)) === k) ok++;
      });
    }
    return ok / (this.exam.length * LONG);
  }
}
const many2 = <X>(n: number, f: () => X) => Array.from({ length: n }, f),
  word = (rnd: () => number) => Array.from({ length: LONG }, () => (rnd() * LETTERS.length) | 0);

// ---------- Two rivals ----------
/** The judge's opinion is sampled on a grid this fine, reaching this far each way. */
export const GRID = 49,
  REACH = 1.25;
const net = (sizes: number[], rnd: () => number) =>
  sizes.slice(1).flatMap((n, i) => [random(sizes[i], n, Math.sqrt(2 / sizes[i]), rnd), make(1, n)]);
const pass = (w: T[], x: T) => {
  for (let i = 0; i < w.length; i += 2) {
    x = add(mul(x, w[i]), w[i + 1]);
    if (i + 2 < w.length) x = relu(x, 0.1);
  }
  return x;
};
/** A forger that turns noise into points, and a judge that tells real points from forged ones. */
export class Rivals {
  forger: T[];
  judge: T[];
  rounds = 0;
  private a: () => void;
  private b: () => void;
  constructor(
    public real: () => [number, number],
    readonly rnd = seeded(11),
    forger = 0.002,
    judge = 0.006,
  ) {
    this.forger = net([4, 32, 32, 2], rnd);
    this.judge = net([2, 32, 32, 1], rnd);
    this.a = learner(this.forger, forger, 0.5);
    this.b = learner(this.judge, judge, 0.5);
  }
  noise(n: number, rnd = this.rnd) {
    return make(
      n,
      4,
      Float32Array.from({ length: n * 4 }, () => normal(rnd)),
    );
  }
  forge(z: T) {
    return pass(this.forger, z);
  }
  /** How sure the judge is that each point is real, from 0 to 1. */
  score(points: T) {
    return Float32Array.from(pass(this.judge, points).v, (s) => 1 / (1 + Math.exp(-s)));
  }
  sample(n: number) {
    return make(n, 2, Float32Array.from(Array.from({ length: n }, () => this.real()).flat()));
  }
  private blame(x: T, want: number) {
    const s = pass(this.judge, x);
    for (let i = 0; i < s.r; i++) s.g[i] = (1 / (1 + Math.exp(-s.v[i])) - want) / s.r;
    trace(s);
  }
  step(judge = 1, forger = 1) {
    const n = 64;
    this.rounds++;
    for (let i = 0; i < judge; i++) {
      this.blame(this.sample(n), 0.9);
      this.blame(make(n, 2, this.forge(this.noise(n)).v), 0);
      this.b();
    }
    for (let i = 0; i < forger; i++) {
      this.judge.forEach((w) => w.g.fill(0));
      this.blame(this.forge(this.noise(n)), 1);
      this.judge.forEach((w) => w.g.fill(0));
      this.a();
    }
  }
  /** How often the judge tells real from forged. A half means it is guessing. */
  right(n = 200) {
    return (
      ([...this.score(this.sample(n))].filter((p) => p > 0.5).length +
        [...this.score(this.forge(this.noise(n)))].filter((p) => p <= 0.5).length) /
      (2 * n)
    );
  }
}

// ---------- Noise and back ----------
/** Noise is added over this many steps, and `KEPT` is how much of the original is left after each: alpha-bar in Ho et al. */
export const TIMES = 50,
  KEPT = [1];
for (let t = 1; t <= TIMES; t++) KEPT.push(KEPT[t - 1] * (1 - (0.002 + (0.248 * (t - 1)) / (TIMES - 1))));
type Dots = [number, number][];
/** Moves a drawing to the middle and gives it the same spread as the noise. */
export function centred(dots: Dots): Dots {
  const n = dots.length,
    mx = dots.reduce((s, p) => s + p[0], 0) / n,
    my = dots.reduce((s, p) => s + p[1], 0) / n,
    sd = Math.sqrt(dots.reduce((s, p) => s + (p[0] - mx) ** 2 + (p[1] - my) ** 2, 0) / n / 2) || 1;
  return dots.map(([x, y]) => [(x - mx) / sd, (y - my) / sd]);
}
/** Learns to say which noise was added to a point, then uses that to walk new points back to the shape. */
export class Restores {
  weights: T[];
  rounds = 0;
  private learn: () => void;
  private slow: () => void;
  constructor(
    readonly real: Dots,
    private rnd = seeded(12),
  ) {
    this.weights = net([9, 64, 64, 64, 2], rnd);
    this.learn = learner(this.weights, 0.003);
    this.slow = learner(this.weights, 0.0006);
  }
  /** The noise it believes is in each point, given how far along the point is. */
  guess(points: ArrayLike<number>, time: (i: number) => number) {
    const n = points.length / 2,
      x = make(n, 9);
    for (let i = 0; i < n; i++) {
      const s = time(i) / TIMES;
      x.v.set(
        [points[i * 2], points[i * 2 + 1], s * 2 - 1, ...[1, 2, 4].flatMap((k) => [Math.sin(k * 3.1416 * s), Math.cos(k * 3.1416 * s)])],
        i * 9,
      );
    }
    return pass(this.weights, x);
  }
  step(n = 128) {
    const when = Array.from({ length: n }, () => 1 + Math.floor(this.rnd() * TIMES)),
      added = Float32Array.from({ length: n * 2 }, () => normal(this.rnd));
    const mixed = Float32Array.from(
      when.flatMap((t, i) => {
        const p = this.real[Math.floor(this.rnd() * this.real.length)],
          a = Math.sqrt(KEPT[t]),
          b = Math.sqrt(1 - KEPT[t]);
        return [p[0] * a + added[i * 2] * b, p[1] * a + added[i * 2 + 1] * b];
      }),
    );
    const said = this.guess(mixed, (i) => when[i]);
    let loss = 0;
    for (let i = 0; i < n * 2; i++) {
      const e = said.v[i] - added[i];
      loss += (e * e) / (n * 2);
      said.g[i] = (2 * e) / (n * 2);
    }
    trace(said);
    (this.rounds++ < 2500 ? this.learn : this.slow)();
    return loss;
  }
  /** Which way, and how far, each point would have to go to be clean. */
  toward(points: Float32Array, t: number) {
    const e = this.guess(points, () => t).v,
      a = Math.sqrt(KEPT[t]),
      b = Math.sqrt(1 - KEPT[t]);
    return points.map((v, i) => Math.max(-3, Math.min(3, (v - b * e[i]) / a)) - v);
  }
  /** Walks points back from step `from` in `take` steps. Gives where each one is at every step, from 0 (clean) to `TIMES`. */
  back(start: Float32Array, take: number, from = TIMES) {
    const n = start.length,
      path = new Float32Array(n * (TIMES + 1));
    for (let t = from; t <= TIMES; t++) path.set(start, t * n);
    const stops = Array.from({ length: take + 1 }, (_, i) => Math.round(from * (1 - i / take))).filter((t, i, all) => t !== all[i - 1]);
    let x = start;
    for (let k = 1; k < stops.length; k++) {
      const [t, s] = [stops[k - 1], stops[k]],
        e = this.guess(x, () => t).v,
        now = x;
      const next = now.map((v, i) => {
        const clean = Math.max(-3, Math.min(3, (v - Math.sqrt(1 - KEPT[t]) * e[i]) / Math.sqrt(KEPT[t])));
        return Math.sqrt(KEPT[s]) * clean + Math.sqrt(1 - KEPT[s]) * ((v - Math.sqrt(KEPT[t]) * clean) / Math.sqrt(1 - KEPT[t]));
      });
      for (let u = s; u < t; u++)
        path.set(
          now.map((v, i) => v + ((next[i] - v) * (t - u)) / (t - s)),
          u * n,
        );
      x = next;
    }
    return path;
  }
}
/** Places on the moving sheet where we ask the network which way it would go. */
export const SHEET = Float32Array.from({ length: 242 }, (_, i) => (i % 2 ? Math.floor((i >> 1) / 11) : (i >> 1) % 11) * 0.56 - 2.8);
/** How well new points copy a shape: the lower of how many land on it, and how much of it gets a point nearby. */
export function match(points: ArrayLike<number>, real: Dots, near = 0.2) {
  const n = points.length / 2,
    seen = real.filter((_, i) => i % Math.ceil(real.length / 150) === 0),
    close = (x: number, y: number, i: number) => (points[i * 2] - x) ** 2 + (points[i * 2 + 1] - y) ** 2 < near * near;
  let on = 0;
  for (let i = 0; i < n; i++) if (real.some(([x, y]) => close(x, y, i))) on++;
  return Math.min(
    on / n,
    seen.filter(([x, y]) => {
      for (let i = 0; i < n; i++) if (close(x, y, i)) return true;
      return false;
    }).length / seen.length,
  );
}
