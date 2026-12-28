import { type Live, SIDE } from "./live";
import { add, learner, make, mul, random, seeded, sigmoid, softmax, type T, tanh, times, trace, wrong } from "./tensor";

/** Five more small models. Same rules as `live.ts`: they really learn, or really remember, on the visitor's device. */
type Rnd = () => number;
const start = (r: number, c: number, rnd: Rnd) => random(r, c, Math.sqrt(1 / r), rnd),
  layer = (a: number, b: number, rnd: Rnd) => [start(a, b, rnd), make(1, b)];
const best = (v: ArrayLike<number>) => {
  let k = 0;
  for (let i = 1; i < v.length; i++) if (v[i] > v[k]) k = i;
  return k;
};
/** Places on a floor that runs from -1 to 1 each way, and which of two groups each belongs to. */
export type Points = { at: Float32Array<ArrayBuffer>; group: number[] };
const gather = (n: number, one: () => [number, number, number]): Points => {
  const all = Array.from({ length: n }, one);
  return { at: Float32Array.from(all.flatMap(([x, y]) => [x, y])), group: all.map((p) => p[2]) };
};

// ---------- A plain network that bends a line ----------
export const LAYOUTS = ["Two halves", "Ring", "Spiral"],
  HIDDEN = [0, 1, 2],
  NEURONS = [2, 4, 8];
export type Bend = { layout: number; layers: number; neurons: number };
export const scatter = (layout: number, n: number, rnd: Rnd) =>
  gather(n, () => {
    const k = rnd() < 0.5 ? 0 : 1,
      a = rnd() * 6.2832;
    if (layout === 0) {
      const x = rnd() * 1.8 - 0.9,
        far = 0.1 + rnd() * 0.6;
      return [x, Math.max(-0.95, Math.min(0.95, x * 0.5 + (k ? far : -far))), k];
    }
    if (layout === 1) {
      const r = k ? Math.sqrt(rnd()) * 0.42 : 0.62 + rnd() * 0.3;
      return [Math.cos(a) * r, Math.sin(a) * r, k];
    }
    const t = Math.sqrt(rnd()),
      r = 0.1 + t * 0.82 + (rnd() - 0.5) * 0.08,
      b = t * 7.6 + k * 3.1416;
    return [Math.cos(b) * r, Math.sin(b) * r, k];
  });
export class Bends implements Live {
  weights: T[];
  exam: Points;
  private learn: () => void;
  constructor(
    readonly set: Bend,
    private rnd = seeded(5),
  ) {
    const wide = Array(set.layers).fill(set.neurons) as number[],
      sizes = [2, ...wide, 2];
    this.weights = sizes.slice(1).flatMap((b, i) => {
      const w = layer(sizes[i], b, rnd);
      if (i < set.layers) for (const v of w) for (let k = 0; k < v.v.length; k++) v.v[k] = v.v[k] * 2 + (v.r === 1 ? rnd() - 0.5 : 0);
      return w;
    });
    this.learn = learner(this.weights, 0.012);
    this.exam = scatter(set.layout, 220, seeded(77));
  }
  private run(at: Float32Array<ArrayBuffer>) {
    let h = make(at.length / 2, 2, at);
    for (let i = 0; i <= this.set.layers; i++) {
      h = add(mul(h, this.weights[i * 2]), this.weights[i * 2 + 1]);
      if (i < this.set.layers) h = tanh(h);
    }
    return h;
  }
  /** How sure it is that each place belongs to the dark group. */
  believe(at: Float32Array<ArrayBuffer>) {
    const p = softmax(this.run(at)).v;
    return Float32Array.from({ length: p.length / 2 }, (_, i) => p[i * 2 + 1]);
  }
  step() {
    const p = scatter(this.set.layout, 64, this.rnd),
      s = this.run(p.at),
      loss = wrong(s, p.group);
    trace(s);
    this.learn();
    return loss;
  }
  test() {
    const p = this.believe(this.exam.at);
    return this.exam.group.filter((g, i) => +(p[i] > 0.5) === g).length / p.length;
  }
}

// ---------- A team of specialists ----------
export const TEAMS = [1, 2, 4, 8];
export type Team = { experts: number };
const wave = (x: number) => 0.5 * Math.sin(x * 6.6);
const tide = (n: number, rnd: Rnd) =>
  gather(n, () => {
    const x = rnd() * 2 - 1,
      k = rnd() < 0.5 ? 0 : 1,
      far = 0.05 + rnd() * 0.4;
    return [x, wave(x) + (k ? far : -far), k];
  });
/** Each expert can only make one straight cut. The router learns which of them to ask about each place. */
export class Splits implements Live {
  weights: T[];
  exam: Points;
  private learn: () => void;
  private ones: T;
  constructor(
    readonly set: Team,
    private rnd = seeded(3),
  ) {
    const E = set.experts;
    this.weights = [layer(2, E, rnd), layer(2, E, rnd)].flat();
    this.learn = learner(this.weights, 0.03);
    this.ones = make(E, 1, new Float32Array(E).fill(1));
    this.exam = tide(220, seeded(78));
    // They start out spread along the floor, so that they do not all want the same part.
    for (let e = 0; e < E; e++) {
      const c = E > 1 ? (e / (E - 1)) * 1.6 - 0.8 : 0;
      this.weights[0].v[e] = c * 8;
      this.weights[0].v[E + e] = 0;
      this.weights[1].v[e] = -c * c * 4;
    }
  }
  private parts(at: Float32Array<ArrayBuffer>) {
    const x = make(at.length / 2, 2, at),
      [R, r, W, w] = this.weights;
    return { gate: softmax(add(mul(x, R), r)), says: sigmoid(add(mul(x, W), w)) };
  }
  /** Only the one expert the router picks gives the answer. `off` are the ones sent home. */
  ask(at: Float32Array<ArrayBuffer>, off: readonly number[] = []) {
    const E = this.set.experts,
      { gate, says } = this.parts(at),
      who = Array.from({ length: gate.r }, (_, i) => best(Array.from({ length: E }, (_, e) => (off.includes(e) ? -1 : gate.v[i * E + e]))));
    return { who, belief: Float32Array.from(who, (e, i) => says.v[i * E + e]) };
  }
  step() {
    const p = tide(64, this.rnd),
      { gate, says } = this.parts(p.at),
      said = mul(times(gate, says), this.ones);
    let loss = 0;
    p.group.forEach((y, i) => {
      const v = Math.min(0.999, Math.max(0.001, said.v[i]));
      loss -= Math.log(y ? v : 1 - v) / 64;
      said.g[i] = (v - y) / (v * (1 - v)) / 64;
    });
    trace(said);
    this.learn();
    return loss;
  }
  test(off: readonly number[] = []) {
    const { belief } = this.ask(this.exam.at, off);
    return this.exam.group.filter((g, i) => +(belief[i] > 0.5) === g).length / belief.length;
  }
}

// ---------- A map of words ----------
export const GROUPS = ["Animals", "Food", "Places", "People"],
  NEW = "blick";
const NOUNS = [
  ["cat", "dog", "cow", "horse"],
  ["bread", "apple", "cheese", "soup"],
  ["park", "school", "shop", "farm"],
  ["girl", "boy", "nurse", "baker"],
];
/** Every sentence is made from one of these. A number stands for any word of that group. */
const SAYINGS: (string | number)[][] = [
  [3, "feeds", 0],
  [3, "strokes", 0],
  [0, "chases", 0],
  [0, "runs", "around", 2],
  [3, "cooks", 1],
  [3, "buys", 1],
  ["some", "fresh", 1],
  [3, "walks", "to", 2],
  [3, "works", "at", 2],
  [3, "greets", 3],
  [0, "smells", 1],
  ["hungry", 0],
];
export const NAMES = [...NOUNS.flat(), NEW],
  KNOWN = NOUNS.flat().length;
const ALL = [...NAMES, ...new Set(SAYINGS.flat().filter((w): w is string => typeof w === "string"))],
  V = ALL.length;
export type Reader = { /** The group whose place the made-up word takes, or -1 when it is never used. */ as: number; mixed: boolean };
export class Words implements Live {
  weights: T[];
  private learn: () => void;
  constructor(
    readonly set: Reader,
    private rnd = seeded(12),
  ) {
    this.weights = [random(V, 3, 0.5, rnd), random(3, V, 0.5, rnd)];
    this.learn = learner(this.weights, 0.02);
  }
  /** One sentence. Mixed up, its words are drawn from anywhere, so no word keeps its usual company. */
  say(rnd = this.rnd) {
    const s = SAYINGS[Math.floor(rnd() * SAYINGS.length)].map((w) => {
      if (typeof w === "string") return w;
      const all = this.set.as === w ? [...NOUNS[w], NEW] : NOUNS[w];
      return all[Math.floor(rnd() * all.length)];
    });
    return this.set.mixed
      ? s.map(() => {
          let w = ALL[Math.floor(rnd() * V)];
          while (w === NEW && this.set.as < 0) w = ALL[Math.floor(rnd() * V)];
          return w;
        })
      : s;
  }
  step() {
    const from: number[] = [],
      to: number[] = [];
    for (let i = 0; i < 16; i++) {
      const s = this.say().map((w) => ALL.indexOf(w));
      s.forEach((a, k) =>
        s.forEach((b, j) => {
          if (k !== j && Math.abs(k - j) <= 2) {
            from.push(a);
            to.push(b);
          }
        }),
      );
    }
    const x = make(from.length, V);
    from.forEach((w, i) => {
      x.v[i * V + w] = 1;
    });
    const s = mul(mul(x, this.weights[0]), this.weights[1]),
      loss = wrong(s, to);
    trace(s);
    this.learn();
    return loss;
  }
  /** Where every shown word sits on a ball: the direction of its three numbers, seen from the middle of them all. */
  places() {
    const v = this.weights[0].v,
      mid = [0, 1, 2].map((d) => {
        let s = 0;
        for (let i = 0; i < KNOWN; i++) s += v[i * 3 + d];
        return s / KNOWN;
      });
    return NAMES.map((_, i): [number, number, number] => {
      const p = mid.map((m, d) => v[i * 3 + d] - m),
        n = Math.hypot(...p) || 1;
      return [p[0] / n, p[1] / n, p[2] / n];
    });
  }
  /** The other words, nearest first. The made-up one only counts once it has been used. */
  near(i: number) {
    const p = this.places(),
      like = (k: number) => p[k][0] * p[i][0] + p[k][1] * p[i][1] + p[k][2] * p[i][2];
    return NAMES.map((_, k) => k)
      .filter((k) => k !== i && (k < KNOWN || this.set.as >= 0))
      .sort((a, b) => like(b) - like(a));
  }
  /** The share of words whose nearest neighbour is one of their own kind. */
  test() {
    const kind = (i: number) => (i < KNOWN ? i >> 2 : this.set.as),
      all = NAMES.map((_, i) => i).filter((i) => kind(i) >= 0);
    return all.filter((i) => kind(this.near(i)[0]) === kind(i)).length / all.length;
  }
}

// ---------- Learning by trying ----------
export const ACROSS = 9,
  DOWN = 7,
  FROM = 28,
  CRUMB = 46,
  FEAST = 34,
  SQUARES = ACROSS * DOWN,
  PRIZE: Record<number, number> = { [CRUMB]: 1, [FEAST]: 10 };
export const CURIOUS = [0, 0.7, 1],
  PATIENT = [0.95, 0.5],
  MOST = 80;
export const beside = (s: number, move: number) => {
  const x = s % ACROSS;
  return move === 0
    ? x < ACROSS - 1
      ? s + 1
      : s
    : move === 1
      ? x
        ? s - 1
        : s
      : move === 2
        ? s + ACROSS < SQUARES
          ? s + ACROSS
          : s
        : s >= ACROSS
          ? s - ACROSS
          : s;
};
/** Walks until it finds a prize or runs out of steps, and updates what it expects from every move it makes. */
export class Tries {
  worth = new Float32Array(SQUARES * 4);
  count = 0;
  last: number[] = [FROM];
  constructor(
    readonly curious: number,
    readonly patient: number,
    private rnd = seeded(2),
  ) {}
  private pick(s: number, curious: number) {
    if (this.rnd() < curious) return Math.floor(this.rnd() * 4);
    const w = this.worth.subarray(s * 4, s * 4 + 4),
      top = Math.max(...w),
      same = [0, 1, 2, 3].filter((m) => w[m] === top);
    return same[Math.floor(this.rnd() * same.length)];
  }
  top(s: number) {
    return Math.max(...this.worth.subarray(s * 4, s * 4 + 4));
  }
  step(wall: readonly boolean[]) {
    let s = FROM;
    this.last = [s];
    this.count++;
    for (let i = 0; i < MOST && !(s in PRIZE); i++) {
      const m = this.pick(s, this.curious),
        to = beside(s, m),
        next = wall[to] ? s : to,
        k = s * 4 + m;
      this.worth[k] += 0.5 * ((PRIZE[next] ?? this.patient * this.top(next)) - this.worth[k]);
      s = next;
      this.last.push(s);
    }
  }
  /** Where its best guesses lead, without any trying out. */
  plan(wall: readonly boolean[]) {
    const path = [FROM];
    let s = FROM;
    while (!(s in PRIZE) && path.length < MOST) {
      const w = this.worth.subarray(s * 4, s * 4 + 4),
        m = best(w);
      if (!w[m]) break;
      const to = beside(s, m);
      if (wall[to] || path.includes(to)) break;
      path.push((s = to));
    }
    return path;
  }
}

// ---------- A memory you can damage ----------
/** Ink is 1 and empty is -1. */
const signs = (p: Float32Array) => Float32Array.from(p, (v) => (v > 0.4 ? 1 : -1)),
  DOTS = SIDE * SIDE;
/** Finds the stored picture that a damaged one belongs to. `modern` is the rule from 2020, otherwise the one from 1982. */
export function recall(stored: Float32Array[], cue: Float32Array, modern: boolean) {
  const X = stored.map(signs);
  let s = signs(cue),
    pull: number[] = X.map(() => 0);
  for (let turn = 0; turn < 12; turn++) {
    const like = X.map((x) => x.reduce((a, v, i) => a + v * s[i], 0) / DOTS);
    if (modern) {
      const e = like.map((v) => Math.exp((v - Math.max(...like)) * 40)),
        sum = e.reduce((a, b) => a + b, 0);
      pull = e.map((v) => v / sum);
    } else pull = like;
    const next = s.map((old, i) => {
      const h = X.reduce((a, x, k) => a + x[i] * pull[k], 0);
      return h > 1e-6 ? 1 : h < -1e-6 ? -1 : old;
    });
    if (next.every((v, i) => v === s[i])) break;
    s = next;
  }
  return { picture: s.map((v) => (v > 0 ? 1 : 0)), pull: pull.map((v) => Math.max(0, v)) };
}
/** Shared ink over all ink. */
export const alike = (a: Float32Array, b: Float32Array) => {
  let both = 0,
    any = 0;
  const x = signs(a),
    y = signs(b);
  for (let i = 0; i < x.length; i++) {
    both += +(x[i] > 0 && y[i] > 0);
    any += +(x[i] > 0 || y[i] > 0);
  }
  return any ? both / any : 1;
};
