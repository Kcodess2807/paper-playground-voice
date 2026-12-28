import { add, learner, make, mul, normal, type T, seeded, softmax, tanh, trace } from "./tensor.ts";

/** Proximal Policy Optimization on the pole-balancing game, small enough to learn while you watch. The loop follows Algorithm 1 of the paper. */
export const PLAYERS = 8,
  STEPS = 128,
  TICK = 0.02;
const PASSES = 6,
  PART = 128,
  WIDE = 16,
  LATER = 0.98,
  BLEND = 0.95,
  RATE = 0.004,
  LONGEST = 500,
  EDGE = 2.4,
  FALLEN = (12 * Math.PI) / 180;

/** One tick of the game: a cart is pushed left or right with a pole standing on it. The physics is the classic CartPole task. */
export function push([x, v, a, w]: number[], right: boolean) {
  const cos = Math.cos(a),
    sin = Math.sin(a),
    t = ((right ? 10 : -10) + 0.05 * w * w * sin) / 1.1,
    spin = (9.8 * sin - cos * t) / (0.5 * (4 / 3 - (0.1 * cos * cos) / 1.1)),
    go = t - (0.05 * spin * cos) / 1.1;
  return [x + TICK * v, v + TICK * go, a + TICK * w, w + TICK * spin];
}
export const lost = ([x, , a]: number[]) => Math.abs(x) > EDGE || Math.abs(a) > FALLEN;

const net = (out: number, last: number, rnd: () => number): T[] => {
  const grid = (r: number, c: number, size: number) =>
    make(
      r,
      c,
      Float32Array.from({ length: r * c }, () => normal(rnd) * size),
    );
  return [grid(4, WIDE, 0.7), make(1, WIDE), grid(WIDE, WIDE, 0.22), make(1, WIDE), grid(WIDE, out, last), make(1, out)];
};
const ask = (w: T[], x: T) => add(mul(tanh(add(mul(tanh(add(mul(x, w[0]), w[1])), w[2]), w[3])), w[4]), w[5]);

/** What one round of playing and learning did. `film` holds each cart's place and its pole's lean, for every step of every player. */
export type Round = {
  film: Float32Array;
  /** Steps the last 20 finished games lasted, on average. */ lasted: number;
  /** Share of the practice that the limit cut off. */ cut: number;
  /** The largest change in the chance of any one action, as a ratio. */ moved: number;
};

export class Balancer {
  rounds = 0;
  private policy: T[];
  private value: T[];
  private learnPolicy: () => void;
  private learnValue: () => void;
  private rnd: () => number;
  private at: number[][];
  private age = new Array(PLAYERS).fill(0);
  private ended: number[] = [];
  /** The paper's epsilon. Leave it out to learn without any limit. */
  limit?: number;
  constructor(limit?: number, seed = 1) {
    this.limit = limit;
    this.rnd = seeded(seed);
    this.policy = net(2, 0.01, this.rnd);
    this.value = net(1, 0.2, this.rnd);
    this.learnPolicy = learner(this.policy, RATE);
    this.learnValue = learner(this.value, RATE);
    this.at = Array.from({ length: PLAYERS }, () => this.fresh());
  }
  private fresh() {
    return [0, 0, 0, 0].map(() => (this.rnd() - 0.5) * 0.1);
  }
  round() {
    const work = this.slices();
    for (;;) {
      const { done, value } = work.next();
      if (done) return value;
    }
  }
  /** One round, in slices short enough to fit between two frames. */
  *slices(): Generator<undefined, Round> {
    const total = PLAYERS * STEPS,
      seen = new Float32Array(total * 4),
      did = new Uint8Array(total),
      chance = new Float32Array(total),
      guess = new Float32Array(total),
      over = new Uint8Array(total),
      film = new Float32Array(total * 2);
    // Play: every player takes the same number of steps with the current policy.
    for (let t = 0; t < STEPS; t++) {
      const now = make(PLAYERS, 4, Float32Array.from(this.at.flat())),
        odds = softmax(ask(this.policy, now)).v,
        worth = ask(this.value, now).v;
      for (let p = 0; p < PLAYERS; p++) {
        const i = t * PLAYERS + p,
          right = this.rnd() < odds[p * 2 + 1];
        seen.set(this.at[p], i * 4);
        film.set([this.at[p][0], this.at[p][2]], i * 2);
        did[i] = +right;
        chance[i] = odds[p * 2 + did[i]];
        guess[i] = worth[p];
        this.at[p] = push(this.at[p], right);
        if (lost(this.at[p]) || ++this.age[p] >= LONGEST) {
          over[i] = 1;
          this.ended.push(this.age[p]);
          this.age[p] = 0;
          this.at[p] = this.fresh();
        }
      }
      if (t % 32 === 31) yield;
    }
    // Score: how much better each action did than expected, working backwards.
    const last = ask(this.value, make(PLAYERS, 4, Float32Array.from(this.at.flat()))).v,
      better = new Float32Array(total),
      target = new Float32Array(total);
    for (let p = 0; p < PLAYERS; p++)
      for (let t = STEPS - 1, sum = 0; t >= 0; t--) {
        const i = t * PLAYERS + p,
          on = 1 - over[i],
          next = t === STEPS - 1 ? last[p] : guess[i + PLAYERS];
        sum = 1 + LATER * next * on - guess[i] + LATER * BLEND * on * sum;
        better[i] = sum;
        target[i] = sum + guess[i];
      }
    const mean = better.reduce((a, b) => a + b) / total,
      sd = Math.sqrt(better.reduce((a, b) => a + (b - mean) ** 2, 0) / total) + 1e-8;
    // Learn: several passes over the same steps, each action held near the chance it had.
    const order = Array.from({ length: total }, (_, i) => i);
    let cut = 0,
      asked = 0,
      moved = 1;
    for (let pass = 0; pass < PASSES; pass++) {
      for (let i = total - 1; i > 0; i--) {
        const j = (this.rnd() * (i + 1)) | 0;
        [order[i], order[j]] = [order[j], order[i]];
      }
      for (let from = 0; from < total; from += PART) {
        const some = order.slice(from, from + PART),
          x = make(PART, 4);
        some.forEach((i, k) => x.v.set(seen.subarray(i * 4, i * 4 + 4), k * 4));
        const scores = ask(this.policy, x),
          odds = softmax(scores).v,
          worth = ask(this.value, x);
        some.forEach((i, k) => {
          const ratio = odds[k * 2 + did[i]] / chance[i],
            a = (better[i] - mean) / sd,
            e = this.limit,
            held = e !== undefined && (a > 0 ? ratio > 1 + e : ratio < 1 - e);
          asked++;
          if (held) cut++;
          moved = Math.max(moved, ratio, 1 / ratio);
          // Past the limit, the clipped gain is flat, so there is nothing to learn from this step.
          if (!held) for (let c = 0; c < 2; c++) scores.g[k * 2 + c] = (-a * ratio * ((c === did[i] ? 1 : 0) - odds[k * 2 + c])) / PART;
          worth.g[k] = (worth.v[k] - target[i]) / PART;
        });
        trace(scores);
        this.learnPolicy();
        trace(worth);
        this.learnValue();
        yield;
      }
    }
    this.rounds++;
    const games = this.ended.slice(-20);
    return { film, lasted: games.length ? games.reduce((a, b) => a + b) / games.length : STEPS, cut: cut / asked, moved };
  }
}
