import { GRID, type Live, match, REACH, Reads, Restores, Rivals, Sees, SHEET, TIMES } from "./live";
import { Fills, Listens, Recalls, Squeezes } from "./live-more";
import { Bends, Splits, Words } from "./live-new";
import { make, normal, seeded } from "./tensor";

/** Models taught in the background: how to make each, the most rounds it needs, and rounds per picture for one that would otherwise finish too fast to watch. */
const TAUGHT = {
  sees: [Sees, 1200],
  reads: [Reads, 700],
  recalls: [Recalls, 1200],
  squeezes: [Squeezes, 1200],
  fills: [Fills, 500],
  listens: [Listens, 120, 3],
  bends: [Bends, 1500, 12],
  splits: [Splits, 1500, 12],
  words: [Words, 1000, 6],
} as const;
export type Taught = keyof typeof TAUGHT;
export type Order =
  | { kind: Taught; set: unknown }
  | { kind: "rivals"; real: [number, number][] }
  | { kind: "restores"; real: [number, number][] }
  | { judge: number; forger: number }
  | Walks;
/** How to walk points back: in how many steps, from which noise, and any points the visitor dropped. */
export type Walks = { take: number; from: number; dropped: { x: number; y: number; t: number }[] };
export type Return = {
  paths: Float32Array;
  mine: { t: number; path: Float32Array }[];
  arrows: Float32Array;
  take: number;
  from: number;
  right: number;
  /** The same network's score from the same noise in all its steps, for a fair comparison. */ slow: number;
  rounds: number;
  done: boolean;
};
export type Lesson = {
  weights: Float32Array;
  right: number;
  rounds: number;
  done: boolean;
  /** Ran out of time, so the score is not final. */ early: boolean;
};
export type Duel = { field: Float32Array; forged: Float32Array; real: Float32Array; right: number; rounds: number };
const rest = () => new Promise((r) => setTimeout(r, 0));
let pace = { judge: 1, forger: 1 },
  changed = false;

/** Practises until it is nearly perfect twice running, or has had enough rounds or time. */
async function teach(m: Live, most: number, slow?: number) {
  let perfect = 0;
  const start = performance.now();
  for (let rounds = 0; ;) {
    const began = performance.now(),
      right = m.test(),
      exam = performance.now() - began;
    perfect = right >= 0.99 ? perfect + 1 : 0;
    const full = perfect > 1 || rounds >= most,
      done = full || performance.now() - start > 60000,
      weights = new Float32Array(m.weights.reduce((n, w) => n + w.v.length, 0));
    let at = 0;
    for (const w of m.weights) {
      weights.set(w.v, at);
      at += w.v.length;
    }
    postMessage({ weights, right, rounds, done, early: done && !full } satisfies Lesson, { transfer: [weights.buffer] });
    if (done) return;
    if (slow) {
      for (let i = 0; i < slow && rounds < most; i++, rounds++) m.step();
      await new Promise((r) => setTimeout(r, 45));
      continue;
    }
    // Testing must never take more than a small part of the time, even on a slow device.
    const until = performance.now() + Math.max(200, exam * 4);
    while (performance.now() < until && rounds < most) {
      m.step();
      rounds++;
    }
    await rest();
  }
}
async function duel(real: [number, number][]) {
  const pick = seeded(8),
    r = new Rivals(() => {
      const p = real[Math.floor(pick() * real.length)];
      return [p[0] + normal(pick) * 0.03, p[1] + normal(pick) * 0.03];
    });
  const grid = make(
    GRID * GRID,
    2,
    Float32Array.from(
      { length: GRID * GRID * 2 },
      (_, i) => (((i % 2 ? Math.floor((i >> 1) / GRID) : (i >> 1) % GRID) / (GRID - 1)) * 2 - 1) * REACH,
    ),
  );
  const noise = r.noise(220, seeded(21)),
    seen = r.sample(220).v;
  let stop = 6000;
  for (;;) {
    // A new pace always gets its own full run, however long the last one was.
    if (changed) {
      stop = r.rounds + 6000;
      changed = false;
    }
    postMessage({ field: r.score(grid), forged: r.forge(noise).v, real: seen, right: r.right(), rounds: r.rounds } satisfies Duel);
    const until = performance.now() + 90;
    while (performance.now() < until && r.rounds < stop) r.step(pace.judge, pace.forger);
    do await new Promise((f) => setTimeout(f, 10));
    while (!changed && (r.rounds >= stop || pace.judge + pace.forger === 0));
  }
}
let walks: Walks = { take: TIMES, from: 1, dropped: [] },
  asked = true;
/** Learns to undo noise, and keeps showing how it would walk the same points back. */
async function restore(real: [number, number][]) {
  const m = new Restores(real),
    start = performance.now(),
    sheets = Array.from({ length: TIMES / 5 + 1 }, (_, i) => i * 5);
  for (;;) {
    const began = performance.now(),
      { take, from, dropped } = walks,
      rnd = seeded(from),
      done = m.rounds >= 4500 || began - start > 120000;
    asked = false;
    const noise = Float32Array.from({ length: 440 }, () => normal(rnd)),
      paths = m.back(noise, take),
      right = match(paths.subarray(0, 440), real),
      slow = take === TIMES ? right : match(m.back(noise, TIMES).subarray(0, 440), real);
    const arrows = new Float32Array(sheets.length * SHEET.length);
    sheets.forEach((t, i) => arrows.set(m.toward(SHEET, Math.max(1, t)), i * SHEET.length));
    postMessage({
      paths,
      mine: dropped.map(({ x, y, t }) => ({ t, path: m.back(Float32Array.of(x, y), Math.max(1, Math.round((take * t) / TIMES)), t) })),
      arrows,
      take,
      from,
      right,
      slow,
      rounds: m.rounds,
      done,
    } satisfies Return);
    // Showing its work must stay a small part of the time, even on a slow device.
    const until = performance.now() + Math.max(250, (performance.now() - began) * 3);
    while (!done && !asked && performance.now() < until) {
      m.step();
      if (m.rounds % 10 === 0) await rest();
    }
    while (done && !asked) await new Promise((f) => setTimeout(f, 30));
    await rest();
  }
}
onmessage = ({ data }: MessageEvent<Order>) => {
  if ("take" in data) {
    walks = data;
    asked = true;
  } else if (!("kind" in data)) {
    pace = data;
    changed = true;
  } else if (data.kind === "restores") restore(data.real);
  else if (data.kind === "rivals") duel(data.real);
  else {
    const [Model, most, slow] = TAUGHT[data.kind] as unknown as [new (set: unknown) => Live, number, number?];
    teach(new Model(data.set), most, slow);
  }
};
