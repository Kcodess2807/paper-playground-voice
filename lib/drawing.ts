/**
 * A small, real training experiment: a network learns a picture. It is given a position and must answer with the
 * brightness there.
 */
import { cat } from "./cat.ts";
import { random } from "./layouts.ts";

export type Setup = { depth: number; width: number; rate: number };
export const BATCH = 256;
/** Pixels per side of the picture. */
export const SIDE = 64;

const FEATURES = 14;
/** A position, plus waves of it at three sizes, which make fine detail easier to express. */
function describe(x: number, y: number, out: Float32Array, at: number) {
  out[at] = x;
  out[at + 1] = y;
  for (let f = 0; f < 3; f++) {
    const k = Math.PI * 2 ** f;
    out[at + 2 + f * 4] = Math.sin(k * x);
    out[at + 3 + f * 4] = Math.cos(k * x);
    out[at + 4 + f * 4] = Math.sin(k * y);
    out[at + 5 + f * 4] = Math.cos(k * y);
  }
}
export const PIXELS = SIDE * SIDE;
export const target = new Float32Array(PIXELS);
const inputs = new Float32Array(PIXELS * FEATURES);
for (let i = 0; i < PIXELS; i++) {
  const x = (((i % SIDE) + 0.5) / SIDE) * 2 - 1,
    y = 1 - ((Math.floor(i / SIDE) + 0.5) / SIDE) * 2;
  // Average four spots in each pixel, so thin whiskers and eyes stay whole.
  const h = 0.5 / SIDE;
  target[i] = (cat(x - h, y - h) + cat(x + h, y - h) + cat(x - h, y + h) + cat(x + h, y + h)) / 4;
  describe(x, y, inputs, i * FEATURES);
}
const average = target.reduce((a, b) => a + b, 0) / PIXELS;
const spread = target.reduce((a, b) => a + (b - average) ** 2, 0);
/** 100 is a perfect copy, 0 is no better than plain grey. */
export const match = (picture: Float32Array) => Math.max(0, 100 * (1 - picture.reduce((a, b, i) => a + (b - target[i]) ** 2, 0) / spread));

export class Network {
  sizes: [number, number][];
  offsets: number[] = [];
  weights: Float32Array;
  grads: Float32Array;
  m: Float32Array;
  v: Float32Array;
  steps = 0;
  /** Multiplications done while training. */
  work = 0;
  setup: Setup;
  shortcuts: boolean;
  private rand: () => number;
  constructor(setup: Setup, shortcuts: boolean, seed: number) {
    this.setup = setup;
    this.shortcuts = shortcuts;
    const { depth, width } = setup;
    this.sizes = [[FEATURES, width], ...Array.from({ length: depth }, (): [number, number] => [width, width]), [width, 1]];
    let n = 0;
    for (const [a, b] of this.sizes) {
      this.offsets.push(n);
      n += (a + 1) * b;
    }
    this.weights = new Float32Array(n);
    this.grads = new Float32Array(n);
    this.m = new Float32Array(n);
    this.v = new Float32Array(n);
    const rand = (this.rand = random(seed));
    this.sizes.forEach(([a, b], l) => {
      for (let i = 0; i < a * b; i++)
        this.weights[this.offsets[l] + i] =
          Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()) * Math.sqrt((l === this.sizes.length - 1 ? 1 : 2) / a);
    });
  }
  /** Shortcuts skip every two hidden layers: the input of layer 1 is added after layer 2, and so on. */
  private ends(l: number) {
    return this.shortcuts && l > 0 && l % 2 === 0 && l <= this.setup.depth;
  }
  private forward(x: Float32Array, count: number) {
    const ins = [x],
      outs: Float32Array[] = [],
      w = this.weights;
    let skip = x;
    this.sizes.forEach(([a, b], l) => {
      const o = this.offsets[l],
        from = ins[l],
        z = new Float32Array(count * b),
        add = this.ends(l);
      if (l % 2 === 1) skip = from;
      for (let i = 0; i < count; i++)
        for (let j = 0; j < b; j++) {
          const row = o + j * a,
            base = i * a;
          let s = w[o + a * b + j];
          for (let k = 0; k < a; k++) s += w[row + k] * from[base + k];
          z[i * b + j] = add ? s + skip[i * b + j] : s;
        }
      outs.push(z);
      const next = new Float32Array(z.length);
      for (let i = 0; i < z.length; i++) if (z[i] > 0) next[i] = z[i];
      ins.push(next);
    });
    return { ins, outs };
  }
  draw() {
    return this.forward(inputs, PIXELS).outs.at(-1)!;
  }
  /** One update from BATCH random pixels. */
  train() {
    const x = new Float32Array(BATCH * FEATURES),
      y = new Float32Array(BATCH);
    for (let i = 0; i < BATCH; i++) {
      const p = Math.floor(this.rand() * PIXELS);
      y[i] = target[p];
      for (let k = 0; k < FEATURES; k++) x[i * FEATURES + k] = inputs[p * FEATURES + k];
    }
    const loss = this.learn(x, y);
    this.steps++;
    const c1 = 1 - 0.9 ** this.steps,
      c2 = 1 - 0.999 ** this.steps,
      { m, v, weights, grads } = this;
    for (let i = 0; i < weights.length; i++) {
      const g = grads[i];
      m[i] += 0.1 * (g - m[i]);
      v[i] += 0.001 * (g * g - v[i]);
      weights[i] -= (this.setup.rate * m[i]) / c1 / (Math.sqrt(v[i] / c2) + 1e-8);
    }
    return loss;
  }
  /** Works out how each weight should change. Returns the mean squared error. */
  learn(x: Float32Array, y: Float32Array) {
    const count = y.length,
      { ins, outs } = this.forward(x, count),
      last = this.sizes.length - 1,
      g = this.grads,
      w = this.weights;
    g.fill(0);
    let loss = 0,
      d = new Float32Array(count),
      carried: Float32Array | undefined;
    for (let i = 0; i < count; i++) {
      const e = outs[last][i] - y[i];
      loss += e * e;
      d[i] = (2 * e) / count;
    }
    for (let l = last; l >= 0; l--) {
      const [a, b] = this.sizes[l],
        o = this.offsets[l],
        from = ins[l],
        back = new Float32Array(count * a);
      if (this.ends(l)) carried = d;
      for (let i = 0; i < count; i++)
        for (let j = 0; j < b; j++) {
          const e = d[i * b + j];
          if (e === 0) continue;
          const row = o + j * a,
            base = i * a;
          g[o + a * b + j] += e;
          for (let k = 0; k < a; k++) {
            g[row + k] += e * from[base + k];
            back[base + k] += e * w[row + k];
          }
        }
      this.work += 3 * count * a * b;
      if (carried && l % 2 === 1) {
        for (let i = 0; i < back.length; i++) back[i] += carried[i];
        carried = undefined;
      }
      if (l > 0) for (let i = 0; i < back.length; i++) if (outs[l - 1][i] <= 0) back[i] = 0;
      d = back;
    }
    return loss / count;
  }
}
