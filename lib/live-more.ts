import { type Live, scribble, SHAPES, SIDE, sketch } from "./live";
import {
  add,
  conv,
  grow,
  learner,
  make,
  mul,
  normal,
  over,
  random,
  relu,
  rows,
  seeded,
  shrink,
  sigmoid,
  type T,
  tanh,
  times,
  trace,
  wrong,
} from "./tensor";
import data from "../data/inside-graph.json";

/** Four more small models that really learn. Same rules as `live.ts`. */
type Rnd = () => number;
const start = (r: number, c: number, rnd: Rnd) => random(r, c, Math.sqrt(1 / r), rnd);
/** Blame for shares of ink, one per dot. Returns nothing: only the direction matters. */
const blot = (said: T, want: Float32Array, share: number) => {
  for (let i = 0; i < want.length; i++) said.g[i] = (1 / (1 + Math.exp(-said.v[i])) - want[i]) * share;
};

// ---------- A memory carried along ----------
export const SYMBOLS = "ABCD",
  CELLS = 16,
  WAITS = [4, 8, 16, 24];
export type Memory = { gated: boolean; /** How many letters come after the one to remember. */ wait: number };
/** Reads letters one at a time, then must name the first one. */
export class Recalls implements Live {
  weights: T[];
  private learn: () => void;
  private exam: number[][];
  constructor(
    readonly set: Memory,
    private rnd = seeded(6),
  ) {
    const gates = set.gated ? 4 : 1;
    this.weights = Array.from({ length: gates }, (_, g) => [
      start(SYMBOLS.length, CELLS, rnd),
      start(CELLS, CELLS, rnd),
      make(1, CELLS, new Float32Array(CELLS).fill(g === 1 ? 2 : 0)),
    ]).flat();
    this.weights.push(start(CELLS, SYMBOLS.length, rnd));
    this.learn = learner(this.weights, 0.01);
    const other = seeded(41);
    this.exam = Array.from({ length: 100 }, () => this.word(other));
  }
  private word(rnd: Rnd) {
    return Array.from({ length: this.set.wait + 1 }, () => Math.floor(rnd() * SYMBOLS.length));
  }
  /** The memory after every letter. `wipe` empties it just after that letter. */
  run(words: number[][], wipe?: number) {
    const n = words.length,
      [Wx, Wh, Wb] = [0, 1, 2],
      w = this.weights,
      long = words[0].length,
      states: T[] = [];
    let h = make(n, CELLS),
      c = make(n, CELLS);
    for (let t = 0; t < long; t++) {
      const x = make(n, SYMBOLS.length);
      words.forEach((q, i) => {
        x.v[i * SYMBOLS.length + q[t]] = 1;
      });
      const gate = (g: number) => add(add(mul(x, w[g * 3 + Wx]), mul(h, w[g * 3 + Wh])), w[g * 3 + Wb]);
      if (this.set.gated) {
        const next = tanh(gate(0)),
          keep = sigmoid(gate(1)),
          let_in = sigmoid(gate(2)),
          out = sigmoid(gate(3));
        c = add(times(keep, c), times(let_in, next));
        states.push(c);
        if (t === wipe) c = make(n, CELLS);
        h = t === wipe ? make(n, CELLS) : times(out, tanh(c));
      } else {
        h = tanh(gate(0));
        states.push(h);
        if (t === wipe) h = make(n, CELLS);
      }
    }
    return { states, scores: mul(h, w.at(-1)!) };
  }
  step() {
    const words = Array.from({ length: 24 }, () => this.word(this.rnd)),
      { scores } = this.run(words),
      loss = wrong(
        scores,
        words.map((q) => q[0]),
      );
    trace(scores);
    // One huge correction can undo everything learned so far, so the size is held down.
    let size = 0;
    for (const w of this.weights) for (const g of w.g) size += g * g;
    const k = Math.min(1, 1 / Math.sqrt(size + 1e-12));
    if (k < 1) for (const w of this.weights) for (let i = 0; i < w.g.length; i++) w.g[i] *= k;
    this.learn();
    return loss;
  }
  test(wipe?: number) {
    const { scores } = this.run(this.exam, wipe);
    return (
      this.exam.filter((q, i) => {
        const s = scores.v.subarray(i * 4, i * 4 + 4);
        return s.indexOf(Math.max(...s)) === q[0];
      }).length / this.exam.length
    );
  }
  /** How much of the blame for the answer reaches the memory at each letter, averaged over the exam. */
  blame() {
    const { states, scores } = this.run(this.exam);
    wrong(
      scores,
      this.exam.map((q) => q[0]),
    );
    trace(scores);
    for (const w of this.weights) w.g.fill(0);
    return states.map((s) =>
      Float32Array.from({ length: CELLS }, (_, c) => {
        let sum = 0;
        for (let i = 0; i < s.r; i++) sum += Math.abs(s.g[i * CELLS + c]);
        return sum;
      }),
    );
  }
}

// ---------- A picture squeezed into a few numbers ----------
export type Squeeze = {
  code: number;
  /** Keep the codes close together, so that every place on the map means something. */ close: boolean;
};
export class Squeezes implements Live {
  weights: T[];
  exam: [Float32Array<ArrayBuffer>, number][];
  private pool: Float32Array<ArrayBuffer>[] = [];
  private learn: () => void;
  private rounds = 0;
  private slow: () => void;
  constructor(
    readonly set: Squeeze,
    private rnd = seeded(9),
  ) {
    const D = SIDE * SIDE,
      layer = (a: number, b: number) => [start(a, b, rnd), make(1, b)];
    this.weights = [layer(D, 64), layer(64, set.code), layer(64, set.code), layer(set.code, 64), layer(64, D)].flat();
    this.weights[4].v.fill(0);
    this.weights[5].v.fill(-3);
    this.learn = learner(this.weights, 0.003);
    this.slow = learner(this.weights, 0.001);
    const other = seeded(98);
    this.exam = Array.from({ length: 100 }, (_, i) => [sketch(scribble(i % SHAPES.length, other)), i % SHAPES.length]);
  }
  private layer(x: T, k: number) {
    return add(mul(x, this.weights[k * 2]), this.weights[k * 2 + 1]);
  }
  encode(p: Float32Array<ArrayBuffer>) {
    const h = relu(this.layer(make(p.length / (SIDE * SIDE), SIDE * SIDE, p), 0), 0.05);
    return { h, code: this.layer(h, 1) };
  }
  decode(code: T) {
    return this.layer(relu(this.layer(code, 3), 0.05), 4);
  }
  draw(code: ArrayLike<number>) {
    return sigmoid(this.decode(make(code.length / this.set.code, this.set.code, Float32Array.from(code)))).v;
  }
  step(n = 24) {
    // Drawing is slower than learning, so it practises on up to 1,000 drawings, over and over.
    for (let i = 0; i < 4 && this.pool.length < 1000; i++) this.pool.push(sketch(scribble(this.pool.length % SHAPES.length, this.rnd)));
    const real = new Float32Array(n * SIDE * SIDE);
    for (let i = 0; i < n; i++) real.set(this.pool[Math.floor(this.rnd() * this.pool.length)], i * SIDE * SIDE);
    const { h, code } = this.encode(real),
      k = 1 / n;
    let said: T;
    if (this.set.close) {
      // The variational rule: blur each code a little, and pull all codes towards the middle.
      const wide = this.layer(h, 2),
        noise = make(
          n,
          this.set.code,
          Float32Array.from({ length: n * this.set.code }, () => normal(this.rnd)),
        ),
        size = make(
          n,
          this.set.code,
          wide.v.map((v) => Math.exp(v / 2)),
          [wide],
        );
      size.back = () => {
        for (let i = 0; i < wide.v.length; i++) wide.g[i] += (size.g[i] * size.v[i]) / 2;
      };
      said = this.decode(add(code, times(size, noise)));
      blot(said, real, k);
      for (let i = 0; i < code.v.length; i++) {
        code.g[i] += code.v[i] * k;
        wide.g[i] += ((Math.exp(wide.v[i]) - 1) / 2) * k;
      }
    } else {
      said = this.decode(code);
      blot(said, real, k);
    }
    trace(said);
    (this.rounds++ < 1200 ? this.learn : this.slow)();
    return 0;
  }
  /** How well redrawn pictures cover the originals: shared ink over all ink. */
  test() {
    let same = 0,
      all = 0;
    for (const [p] of this.exam) {
      const q = this.draw(this.encode(p).code.v);
      for (let i = 0; i < p.length; i++) {
        same += Math.min(p[i], q[i]);
        all += Math.max(p[i], q[i]);
      }
    }
    return same / all;
  }
}

// ---------- Down, across and up again ----------
export const SHEET_SIDE = 24,
  SHEETS = 6;
type Line = [number, number][];
/** Lines drawn where they are, from -1 to 1 across the sheet. */
export function trail(lines: Line[], thick = 0.75, n = SHEET_SIDE): Float32Array<ArrayBuffer> {
  const out = new Float32Array(n * n),
    at = (v: number) => ((v + 1) / 2) * n - 0.5;
  for (const l of lines)
    for (let i = 0; i < Math.max(1, l.length - 1); i++) {
      const ax = at(l[i][0]),
        ay = at(l[i][1]),
        q = l[i + 1] ?? l[i],
        dx = at(q[0]) - ax,
        dy = at(q[1]) - ay,
        d = dx * dx + dy * dy || 1,
        reach = thick + 1;
      for (let y = Math.max(0, Math.ceil(Math.min(ay, ay + dy) - reach)); y <= Math.min(n - 1, Math.max(ay, ay + dy) + reach); y++)
        for (let x = Math.max(0, Math.ceil(Math.min(ax, ax + dx) - reach)); x <= Math.min(n - 1, Math.max(ax, ax + dx) + reach); x++) {
          const u = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / d));
          out[y * n + x] = Math.max(out[y * n + x], Math.min(1, Math.max(0, 1 + thick - Math.hypot(x - ax - u * dx, y - ay - u * dy))));
        }
    }
  return out;
}
/** The true answer: every blank dot that cannot be reached from the edge without crossing a line. */
export function inside(p: ArrayLike<number>, n = SHEET_SIDE) {
  const out = new Float32Array(n * n).fill(1),
    next: number[] = [],
    go = (i: number) => {
      if (out[i] && p[i] < 0.5) {
        out[i] = 0;
        next.push(i);
      }
    };
  for (let i = 0; i < n; i++) {
    go(i);
    go(n * (n - 1) + i);
    go(i * n);
    go(i * n + n - 1);
  }
  while (next.length) {
    const i = next.pop()!,
      x = i % n;
    if (x) go(i - 1);
    if (x < n - 1) go(i + 1);
    if (i >= n) go(i - n);
    if (i < n * (n - 1)) go(i + n);
  }
  for (let i = 0; i < out.length; i++) if (p[i] >= 0.5) out[i] = 0;
  return out;
}
/** One or two shapes, or an open line, anywhere on the sheet. */
export function scene(rnd: Rnd): Line[] {
  const one = (size: number, x: number, y: number) =>
    scribble(Math.floor(rnd() * 5), rnd).map((l) => l.map(([a, b]): [number, number] => [x + a * size, y + b * size]));
  if (rnd() < 0.4) return [...one(0.24 + rnd() * 0.08, -0.45, (rnd() - 0.5) * 0.9), ...one(0.24 + rnd() * 0.08, 0.45, (rnd() - 0.5) * 0.9)];
  const s = 0.3 + rnd() * 0.35;
  return one(s, (rnd() - 0.5) * (1.5 - 2 * s), (rnd() - 0.5) * (1.5 - 2 * s));
}
export type Valley = { /** How often the picture is halved. */ levels: number; shortcuts: boolean };
export class Fills implements Live {
  weights: T[];
  private learn: () => void;
  private exam: Float32Array<ArrayBuffer>[];
  private pool: [Float32Array<ArrayBuffer>, Float32Array<ArrayBuffer>][] = [];
  constructor(
    readonly set: Valley,
    private rnd = seeded(15),
  ) {
    const w = (from: number, to = SHEETS) => [random(to, from * 9, Math.sqrt(2 / (from * 9)), rnd), make(to, 1)],
      L = set.levels;
    // Down, the bottom, then up: the last layer has a single detector, the answer.
    this.weights = [
      ...Array.from({ length: L + 1 }, (_, i) => w(i ? SHEETS : 1)),
      ...Array.from({ length: L }, () => w(SHEETS * 2)),
      w(SHEETS, 1),
    ].flat();
    this.learn = learner(this.weights, 0.006);
    const other = seeded(97);
    this.exam = Array.from({ length: 40 }, () => trail(scene(other)));
  }
  /** Every level's sheets on the way down and up, and the answer. `off` silences one sheet: its stage times 100, plus its place. */
  run(p: Float32Array<ArrayBuffer>, off?: ReadonlySet<number>) {
    const { levels: L, shortcuts } = this.set,
      maps: T[] = [],
      layer = (x: T, k: number) => add(conv(x, this.weights[k * 2]), this.weights[k * 2 + 1]);
    const keep = (x: T) => {
      if (off) for (let m = 0; m < SHEETS; m++) if (off.has(maps.length * 100 + m)) x.v.fill(0, m * x.c, (m + 1) * x.c);
      maps.push(x);
      return x;
    };
    let x: T = make(1, p.length, p);
    for (let i = 0; i <= L; i++) x = keep(relu(layer(i ? shrink(x) : x, i), 0.05));
    for (let i = 0; i < L; i++) {
      const wide = grow(x),
        across = maps[L - 1 - i];
      x = keep(relu(layer(over(wide, shortcuts ? across : make(SHEETS, wide.c)), L + 1 + i), 0.05));
    }
    return { maps, said: layer(x, 2 * L + 1) };
  }
  step() {
    for (let i = 0; i < 4; i++) {
      if (this.pool.length < 800) {
        const p = trail(scene(this.rnd));
        this.pool.push([p, inside(p)]);
      }
      const [p, want] = this.pool[Math.floor(this.rnd() * this.pool.length)],
        { said } = this.run(p);
      blot(said, want, 1 / 400);
      trace(said);
    }
    this.learn();
    return 0;
  }
  /** Dots rightly filled, over all dots filled or that should have been. */
  test(off?: ReadonlySet<number>) {
    let same = 0,
      all = 0;
    for (const p of this.exam) {
      const s = this.run(p, off).said.v,
        q = inside(p);
      for (let i = 0; i < q.length; i++) {
        const a = s[i] > 0,
          b = q[i] > 0;
        if (a && b) same++;
        if (a || b) all++;
      }
    }
    return same / all;
  }
}

// ---------- People who listen to their friends ----------
export const CLUB = { size: data.club.side.length, side: data.club.side, links: data.club.links as [number, number][] };
export type Friends = {
  layers: number;
  /** Members whose side the network is told. */ told: number[];
  /** Friendships added to, or taken from, the real ones: first member times 100, plus the second. */ changed: number[];
};
export const linked = (changed: number[]) => {
  const all = new Set(CLUB.links.map(([a, b]) => a * 100 + b));
  for (const c of changed) if (!all.delete(c)) all.add(c);
  return [...all].map((c): [number, number] => [Math.floor(c / 100), c % 100]);
};
/** The graph rule: each member averages itself and its friends, and busy friends count for less. */
export function mixing(changed: number[]) {
  const n = CLUB.size,
    m = make(n, n),
    busy = new Float32Array(n).fill(1);
  for (let i = 0; i < n; i++) m.v[i * n + i] = 1;
  for (const [a, b] of linked(changed)) {
    m.v[a * n + b] = m.v[b * n + a] = 1;
    busy[a]++;
    busy[b]++;
  }
  for (let i = 0; i < n * n; i++) m.v[i] /= Math.sqrt(busy[Math.floor(i / n)] * busy[i % n]);
  return m;
}
export class Listens implements Live {
  weights: T[];
  private learn: () => void;
  private mix: Float32Array;
  constructor(
    readonly set: Friends,
    rnd = seeded(2),
  ) {
    this.mix = mixing(set.changed).v;
    this.weights = [
      random(CLUB.size, 16, 0.25, rnd),
      ...Array.from({ length: Math.max(0, set.layers - 1) }, () => start(16, 16, rnd)),
      start(16, 2, rnd),
    ];
    this.learn = learner(this.weights, 0.01);
  }
  run() {
    const n = CLUB.size,
      mix = () => make(n, n, this.mix as Float32Array<ArrayBuffer>);
    let x = this.weights[0];
    for (let l = 0; l < this.set.layers; l++) {
      x = mul(mix(), x);
      if (l < this.set.layers - 1) x = tanh(mul(x, this.weights[l + 1]));
    }
    return mul(x, this.weights.at(-1)!);
  }
  /** Each member's leaning, from 0 (first side) to 1 (second side). */
  leaning() {
    const s = this.run().v;
    return Float32Array.from({ length: CLUB.size }, (_, i) => 1 / (1 + Math.exp(s[i * 2] - s[i * 2 + 1])));
  }
  step() {
    const said = this.run(),
      only = rows(said, this.set.told),
      loss = wrong(
        only,
        this.set.told.map((i) => CLUB.side[i]),
      );
    trace(only);
    this.learn();
    return loss;
  }
  /** Right about the members it was not told about. */
  test() {
    const p = this.leaning(),
      rest = CLUB.side.flatMap((s, i) => (this.set.told.includes(i) ? [] : [+(p[i] > 0.5) === s]));
    return rest.length ? rest.filter(Boolean).length / rest.length : 0;
  }
  /** How much of what a member ends up with came from each other member. */
  heard(who: number) {
    const n = CLUB.size;
    let row = Float32Array.from({ length: n }, (_, i) => +(i === who));
    for (let l = 0; l < this.set.layers; l++)
      row = Float32Array.from({ length: n }, (_, j) => {
        let s = 0;
        for (let i = 0; i < n; i++) s += row[i] * this.mix[i * n + j];
        return s;
      });
    return row;
  }
}
