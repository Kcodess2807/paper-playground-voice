/** A very small learning engine: grids of numbers that remember how they were made, so a mistake can be traced back through them. */
export type T = { v: Float32Array; g: Float32Array; r: number; c: number; from: T[]; back?: () => void };

export const make = (r: number, c: number, v: Float32Array = new Float32Array(r * c), from: T[] = [], back?: () => void): T => ({
  v,
  g: new Float32Array(r * c),
  r,
  c,
  from,
  back,
});
export const seeded = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const normal = (random: () => number) => Math.sqrt(-2 * Math.log(random() + 1e-9)) * Math.cos(6.28318 * random());
export const random = (r: number, c: number, size: number, rnd: () => number) =>
  make(
    r,
    c,
    Float32Array.from({ length: r * c }, () => normal(rnd) * size),
  );

/** The one way every operation is built: `f` fills the answer, `b` hands the blame back. */
function op(r: number, c: number, from: T[], f: (o: Float32Array) => void, b: (g: Float32Array, o: Float32Array) => void) {
  const t = make(r, c, undefined, from);
  f(t.v);
  t.back = () => b(t.g, t.v);
  return t;
}
export const mul = (a: T, b: T) => {
  const { r, c: m } = a,
    n = b.c,
    A = a.v,
    B = b.v;
  return op(
    r,
    n,
    [a, b],
    (o) => {
      for (let i = 0; i < r; i++)
        for (let k = 0; k < m; k++) {
          const x = A[i * m + k],
            O = i * n,
            K = k * n;
          if (x) for (let j = 0; j < n; j++) o[O + j] += x * B[K + j];
        }
    },
    (g) => {
      const P = a.g,
        Q = b.g;
      for (let i = 0; i < r; i++)
        for (let k = 0; k < m; k++) {
          const x = A[i * m + k],
            O = i * n,
            K = k * n;
          let s = 0;
          for (let j = 0; j < n; j++) {
            const d = g[O + j];
            s += d * B[K + j];
            Q[K + j] += x * d;
          }
          P[i * m + k] += s;
        }
    },
  );
};
/** Adds two grids. A single row is added to every row, and a single column to every column. */
export const add = (a: T, b: T) => {
  const at = (i: number) => (b.r === a.r ? (b.c === a.c ? i : (i / a.c) | 0) : i % a.c);
  return op(
    a.r,
    a.c,
    [a, b],
    (o) => {
      for (let i = 0; i < o.length; i++) o[i] = a.v[i] + b.v[at(i)];
    },
    (g) => {
      for (let i = 0; i < g.length; i++) {
        a.g[i] += g[i];
        b.g[at(i)] += g[i];
      }
    },
  );
};
export const scale = (a: T, k: number) =>
  op(
    a.r,
    a.c,
    [a],
    (o) => {
      for (let i = 0; i < o.length; i++) o[i] = a.v[i] * k;
    },
    (g) => {
      for (let i = 0; i < g.length; i++) a.g[i] += g[i] * k;
    },
  );
/** Lets positive numbers through, and only a trace of the negative ones when `leak` is given. */
export const relu = (a: T, leak = 0) =>
  op(
    a.r,
    a.c,
    [a],
    (o) => {
      for (let i = 0; i < o.length; i++) o[i] = a.v[i] > 0 ? a.v[i] : a.v[i] * leak;
    },
    (g) => {
      for (let i = 0; i < g.length; i++) a.g[i] += a.v[i] > 0 ? g[i] : g[i] * leak;
    },
  );
export const flip = (a: T) =>
  op(
    a.c,
    a.r,
    [a],
    (o) => {
      for (let i = 0; i < a.r; i++) for (let j = 0; j < a.c; j++) o[j * a.r + i] = a.v[i * a.c + j];
    },
    (g) => {
      for (let i = 0; i < a.r; i++) for (let j = 0; j < a.c; j++) a.g[i * a.c + j] += g[j * a.r + i];
    },
  );
/** Turns each row into shares that add up to one. */
export const softmax = (a: T) =>
  op(
    a.r,
    a.c,
    [a],
    (o) => {
      for (let i = 0; i < a.r; i++) {
        let top = -Infinity,
          sum = 0;
        for (let j = 0; j < a.c; j++) top = Math.max(top, a.v[i * a.c + j]);
        for (let j = 0; j < a.c; j++) sum += o[i * a.c + j] = Math.exp(a.v[i * a.c + j] - top);
        for (let j = 0; j < a.c; j++) o[i * a.c + j] /= sum;
      }
    },
    (g, o) => {
      for (let i = 0; i < a.r; i++) {
        let s = 0;
        for (let j = 0; j < a.c; j++) s += g[i * a.c + j] * o[i * a.c + j];
        for (let j = 0; j < a.c; j++) a.g[i * a.c + j] += o[i * a.c + j] * (g[i * a.c + j] - s);
      }
    },
  );
/** Brings each row back to a common size, so numbers neither explode nor fade. */
export const level = (a: T) => {
  const sd = new Float32Array(a.r);
  return op(
    a.r,
    a.c,
    [a],
    (o) => {
      for (let i = 0; i < a.r; i++) {
        let m = 0,
          s = 0;
        for (let j = 0; j < a.c; j++) m += a.v[i * a.c + j] / a.c;
        for (let j = 0; j < a.c; j++) s += (a.v[i * a.c + j] - m) ** 2 / a.c;
        sd[i] = Math.sqrt(s + 1e-5);
        for (let j = 0; j < a.c; j++) o[i * a.c + j] = (a.v[i * a.c + j] - m) / sd[i];
      }
    },
    (g, o) => {
      for (let i = 0; i < a.r; i++) {
        let m = 0,
          s = 0;
        for (let j = 0; j < a.c; j++) {
          m += g[i * a.c + j] / a.c;
          s += (g[i * a.c + j] * o[i * a.c + j]) / a.c;
        }
        for (let j = 0; j < a.c; j++) a.g[i * a.c + j] += (g[i * a.c + j] - m - o[i * a.c + j] * s) / sd[i];
      }
    },
  );
};
/** Slides 3 by 3 detectors over square pictures. One row per picture; `w` has one row per detector. */
export const conv = (a: T, w: T) => {
  const n = Math.sqrt(a.c),
    size = a.c,
    W = w.v,
    A = a.v;
  /** Works along unbroken rows of dots, which is much faster than going dot by dot. `blame` runs it backwards. */
  const slide = (O: Float32Array, blame: boolean) => {
    const G = a.g;
    for (let d = 0; d < w.r; d++)
      for (let s = 0; s < a.r; s++)
        for (let k = 0; k < 9; k++) {
          const dx = (k % 3) - 1,
            dy = ((k / 3) | 0) - 1,
            x0 = dx < 0 ? 1 : 0,
            len = n - (dx ? 1 : 0),
            at = d * w.c + s * 9 + k,
            m = W[at],
            shift = dy * n + dx,
            last = dy > 0 ? n - 1 : n;
          let sum = 0;
          for (let y = dy < 0 ? 1 : 0; y < last; y++) {
            let p = d * size + y * n + x0,
              q = s * size + y * n + x0 + shift;
            const end = p + len;
            if (blame)
              for (; p < end; p++, q++) {
                const e = O[p];
                G[q] += e * m;
                sum += e * A[q];
              }
            else for (; p < end; p++, q++) O[p] += A[q] * m;
          }
          if (blame) w.g[at] += sum;
        }
  };
  return op(
    w.r,
    size,
    [a, w],
    (o) => slide(o, false),
    (g) => slide(g, true),
  );
};
/** Halves each picture by averaging every 2 by 2 block, or down to a single number per picture. */
export const shrink = (a: T, all = false) => {
  const n = Math.sqrt(a.c),
    m = all ? 1 : n / 2,
    k = all ? a.c : 4,
    to = (i: number) => (all ? 0 : (((i / n) | 0) >> 1) * m + ((i % n) >> 1));
  return op(
    a.r,
    m * m,
    [a],
    (o) => {
      for (let s = 0; s < a.r; s++) for (let i = 0; i < a.c; i++) o[s * m * m + to(i)] += a.v[s * a.c + i] / k;
    },
    (g) => {
      for (let s = 0; s < a.r; s++) for (let i = 0; i < a.c; i++) a.g[s * a.c + i] += g[s * m * m + to(i)] / k;
    },
  );
};

/** Doubles each picture: every dot becomes 2 by 2. */
export const grow = (a: T) => {
  const n = Math.sqrt(a.c),
    m = n * 2,
    of = (i: number) => (((i / m) | 0) >> 1) * n + ((i % m) >> 1);
  return op(
    a.r,
    m * m,
    [a],
    (o) => {
      for (let s = 0; s < a.r; s++) for (let i = 0; i < m * m; i++) o[s * m * m + i] = a.v[s * a.c + of(i)];
    },
    (g) => {
      for (let s = 0; s < a.r; s++) for (let i = 0; i < m * m; i++) a.g[s * a.c + of(i)] += g[s * m * m + i];
    },
  );
};
/** Puts one grid on top of the other. */
export const over = (a: T, b: T) =>
  op(
    a.r + b.r,
    a.c,
    [a, b],
    (o) => {
      o.set(a.v);
      o.set(b.v, a.v.length);
    },
    (g) => {
      const n = a.g.length;
      for (let i = 0; i < n; i++) a.g[i] += g[i];
      for (let i = 0; i < b.g.length; i++) b.g[i] += g[n + i];
    },
  );
/** Only the named rows. */
export const rows = (a: T, which: number[]) =>
  op(
    which.length,
    a.c,
    [a],
    (o) => which.forEach((r, i) => o.set(a.v.subarray(r * a.c, (r + 1) * a.c), i * a.c)),
    (g) =>
      which.forEach((r, i) => {
        for (let j = 0; j < a.c; j++) a.g[r * a.c + j] += g[i * a.c + j];
      }),
  );
export const times = (a: T, b: T) =>
  op(
    a.r,
    a.c,
    [a, b],
    (o) => {
      for (let i = 0; i < o.length; i++) o[i] = a.v[i] * b.v[i];
    },
    (g) => {
      for (let i = 0; i < g.length; i++) {
        a.g[i] += g[i] * b.v[i];
        b.g[i] += g[i] * a.v[i];
      }
    },
  );
export const tanh = (a: T) =>
  op(
    a.r,
    a.c,
    [a],
    (o) => {
      for (let i = 0; i < o.length; i++) o[i] = Math.tanh(a.v[i]);
    },
    (g, o) => {
      for (let i = 0; i < g.length; i++) a.g[i] += g[i] * (1 - o[i] * o[i]);
    },
  );
export const sigmoid = (a: T) =>
  op(
    a.r,
    a.c,
    [a],
    (o) => {
      for (let i = 0; i < o.length; i++) o[i] = 1 / (1 + Math.exp(-a.v[i]));
    },
    (g, o) => {
      for (let i = 0; i < g.length; i++) a.g[i] += g[i] * o[i] * (1 - o[i]);
    },
  );

/** Traces blame from an answer back to everything that made it. The answer's own blame must be set first. */
export function trace(end: T) {
  const order: T[] = [],
    met = new Set<T>(),
    visit = (t: T) => {
      if (met.has(t)) return;
      met.add(t);
      t.from.forEach(visit);
      order.push(t);
    };
  visit(end);
  for (let i = order.length; i--;) order[i].back?.();
}
/** Sets the blame for wrong answers, one right answer per row, and returns how wrong they were on average. */
export function wrong(scores: T, right: ArrayLike<number>, share = 1) {
  const p = softmax(scores).v;
  let loss = 0;
  for (let i = 0; i < scores.r; i++) {
    loss -= Math.log(p[i * scores.c + right[i]] + 1e-9) / scores.r;
    for (let j = 0; j < scores.c; j++) scores.g[i * scores.c + j] = ((p[i * scores.c + j] - (j === right[i] ? 1 : 0)) / scores.r) * share;
  }
  return loss;
}
/** Adam: nudges every weight against its blame, with a steady step size. */
export function learner(weights: T[], rate: number, hold = 0.9) {
  const m = weights.map((w) => new Float32Array(w.v.length)),
    s = weights.map((w) => new Float32Array(w.v.length));
  let n = 0;
  return () => {
    n++;
    const step = (rate * Math.sqrt(1 - 0.999 ** n)) / (1 - hold ** n);
    weights.forEach((w, k) => {
      for (let i = 0; i < w.v.length; i++) {
        const g = w.g[i];
        m[k][i] = hold * m[k][i] + (1 - hold) * g;
        s[k][i] = 0.999 * s[k][i] + 0.001 * g * g;
        w.v[i] -= (step * m[k][i]) / (Math.sqrt(s[k][i]) + 1e-7);
        w.g[i] = 0;
      }
    });
  };
}
