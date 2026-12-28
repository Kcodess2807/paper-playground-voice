/** A real translator with the paper's design: 6 layers to read, 6 to write, 8 heads each. Its weights are made by scripts/shrink-translator.py.
 *  Heads are counted 0 to 143: 48 that read the English, 48 that check it while writing, 48 that look back at the German. */
export type Said = {
  ids: number[];
  sure: number[];
  others: [number, number][][];
  /** For each head, who looks (rows) at whom (columns). */ look: Float32Array[];
};
export type Book = { words: string[]; score: number[]; table: Record<string, number> };
/** Raise this whenever a file in public/live changes: browsers keep them for a year. */
export const VERSION = 1;
export const LAYERS = 6,
  HEADS = 8,
  ALL = 144,
  KINDS = ["read", "check", "back"] as const;
const D = 512,
  EACH = 64,
  WIDE = 2048,
  END = 0,
  UNKNOWN = "<unk>",
  KERNEL =
    "AGFzbQEAAAABCwFgB39/f39/f30AAg8BA2VudgZtZW1vcnkCAAADAgEABxACA211bAAABm1lbW9yeQIACqYCAaMCAgN/AnsDQCADIAlKBED9DAAAAAAAAAAAAAAAAAAAAAAhCiACIQdBACEIA0AgBCAISgRAIAogAP0ABAAiCv0MDw8PDw8PDw8PDw8PDw8PD/1O/QwICAgICAgICAgICAgICAgI/XEiC/2HASAH/QAEAP26ASAL/YgBIAf9AAQQ/boB/a4BIApBBP1t/QwICAgICAgICAgICAgICAgI/XEiCv2HASAH/QAEIP26ASAK/YgBIAf9AAQw/boB/a4B/a4B/foBIAH9CQIA/eYB/eQBIQogAEEQaiEAIAFBBGohASAHQUBrIQcgCEEgaiEIDAELCyAFIAr9HwAgCv0fAZIgCv0fApIgCv0fA5IgBpQ4AgAgBUEEaiEFIAlBAWohCQwBCwsL";
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const half = (h: number) => {
  const e = (h >> 10) & 31,
    f = h & 1023;
  return e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * (f / 1024);
};

/** Cuts a sentence into the pieces the model knows, in the likeliest way. */
export function cut(text: string, book: Book, known: Map<string, number>, longest: number) {
  const s = [...`▁${text.normalize("NFKC").trim().replace(/\s+/g, "▁")}`],
    best = [0],
    from = [0],
    id = [0];
  for (let i = 1; i <= s.length; i++) {
    best[i] = -1e9;
    let w = "";
    for (let j = i - 1; j >= Math.max(0, i - longest); j--) {
      w = s[j] + w;
      const k = known.get(w),
        v = best[j] + (k === undefined ? (j === i - 1 ? -99 : -1e9) : book.score[k]);
      if (v > best[i]) {
        best[i] = v;
        from[i] = j;
        id[i] = k ?? -1;
      }
    }
  }
  const out: number[] = [];
  for (let i = s.length; i > 0; i = from[i]) out.unshift(id[i]);
  // Letters it has never seen become one unknown piece.
  const none = book.words.indexOf(UNKNOWN);
  return [...out.filter((k, i) => k >= 0 || out[i - 1] !== -1).map((k) => (k < 0 ? none : k)), END];
}

export function translator(bin: ArrayBuffer, book: Book) {
  const { words, table } = book,
    names = Object.keys(table),
    sized = names.filter((n) => n.endsWith("/size")),
    base = 1024,
    room = (n: number) => (n + 15) & ~15;
  const sizeOf = (n: string) => ((names[names.indexOf(n) + 1] ? table[names[names.indexOf(n) + 1]] : bin.byteLength) - table[n]) >> 1;
  let end = room(base + bin.byteLength);
  const wide = new Map<string, number>();
  for (const n of sized) {
    wide.set(n, end);
    end = room(end + sizeOf(n) * 4);
  }
  const VEC = end,
    OUT = VEC + WIDE * 2,
    memory = new WebAssembly.Memory({ initial: Math.ceil((OUT + words.length * 4) / 65536) + 1 });
  new Uint8Array(memory.buffer, base).set(new Uint8Array(bin));
  for (const n of sized) {
    const h = new Uint16Array(bin, table[n], sizeOf(n)),
      f = new Float32Array(memory.buffer, wide.get(n)!, h.length);
    for (let i = 0; i < h.length; i++) f[i] = half(h[i]);
  }
  const mul = new WebAssembly.Instance(new WebAssembly.Module(bytes(KERNEL)), { env: { memory } }).exports.mul as (
    t: number,
    s: number,
    v: number,
    r: number,
    c: number,
    o: number,
    u: number,
  ) => void;
  const vec = new Int16Array(memory.buffer, VEC, WIDE),
    out = new Float32Array(memory.buffer, OUT, words.length);
  const plain = (n: string, k: number) => new Float32Array(memory.buffer, base + table[n], k);
  /** One vector through one table. */
  const through = (n: string, x: Float32Array, rows: number, bias?: string) => {
    let top = 1e-9;
    for (let i = 0; i < x.length; i++) top = Math.max(top, Math.abs(x[i]));
    const u = top / 32767;
    for (let i = 0; i < x.length; i++) vec[i] = Math.round(x[i] / u);
    mul(base + table[`${n}.weight`], wide.get(`${n}.weight/size`)!, VEC, rows, x.length, OUT, u);
    const y = out.slice(0, rows);
    if (bias !== "") {
      const b = plain(bias ?? `${n}.bias`, rows);
      for (let i = 0; i < rows; i++) y[i] += b[i];
    }
    return y;
  };
  const plus = (n: string, a: Float32Array, b: Float32Array) => {
    let m = 0,
      v = 0;
    const y = new Float32Array(D),
      w = plain(`${n}.weight`, D),
      c = plain(`${n}.bias`, D);
    for (let i = 0; i < D; i++) m += y[i] = a[i] + b[i];
    m /= D;
    for (let i = 0; i < D; i++) v += (y[i] - m) ** 2;
    v = Math.sqrt(v / D + 1e-5);
    for (let i = 0; i < D; i++) y[i] = ((y[i] - m) / v) * w[i] + c[i];
    return y;
  };
  const think = (n: string, x: Float32Array) => {
    const y = through(`${n}.fc1`, x, WIDE);
    for (let i = 0; i < WIDE; i++) y[i] /= 1 + Math.exp(-y[i]);
    return plus(`${n}.final_layer_norm`, x, through(`${n}.fc2`, y, D));
  };
  const start = (id: number, at: number) => {
    const x = new Float32Array(D),
      row = base + table["shared.weight"] + id * 256,
      b = new Uint8Array(memory.buffer, row, 256),
      s = new Float32Array(memory.buffer, wide.get("shared.weight/size")! + id * 64, 16);
    for (let i = 0; i < D; i++) {
      const v = b[(i >> 5) * 16 + (i & 15)],
        q = ((i & 31) < 16 ? v & 15 : v >> 4) - 8,
        k = i % 256,
        a = at / 10000 ** ((2 * k) / D);
      x[i] = q * s[i >> 5] * Math.sqrt(D) + (i < 256 ? Math.sin(a) : Math.cos(a));
    }
    return x;
  };
  /** One word asks, and every head answers. */
  const ask = (
    n: string,
    x: Float32Array,
    keys: Float32Array[],
    values: Float32Array[],
    first: number,
    off: Set<number>,
    note: number[][],
  ) => {
    const q = through(`${n}.q_proj`, x, D),
      y = new Float32Array(D);
    for (let h = 0; h < HEADS; h++) {
      const o = h * EACH,
        w = keys.map((k) => {
          let s = 0;
          for (let i = 0; i < EACH; i++) s += q[o + i] * k[o + i];
          return s / 8;
        }),
        top = Math.max(...w);
      let sum = 0;
      for (let i = 0; i < w.length; i++) sum += w[i] = Math.exp(w[i] - top);
      for (let i = 0; i < w.length; i++) w[i] /= sum;
      note[first + h].push(...w);
      if (!off.has(first + h))
        values.forEach((v, j) => {
          for (let i = 0; i < EACH; i++) y[o + i] += w[j] * v[o + i];
        });
    }
    return through(`${n}.out_proj`, y, D);
  };
  const known = new Map<string, number>();
  let longest = 1;
  words.forEach((w, i) => {
    if (book.score[i]) {
      known.set(w, i);
      longest = Math.max(longest, [...w].length);
    }
  });
  const empty = () => Array.from({ length: ALL }, () => [] as number[]);
  let last: { key: string; keys: Float32Array[][]; values: Float32Array[][]; note: number[][] } | undefined;
  const read = (ids: number[], off: Set<number>) => {
    const key = `${ids}/${[...off].filter((h) => h < 48).sort()}`;
    if (last?.key === key) return last;
    const note = empty();
    let xs = ids.map(start);
    for (let l = 0; l < LAYERS; l++) {
      const n = `e${l}`,
        k = xs.map((x) => through(`${n}.self.k_proj`, x, D)),
        v = xs.map((x) => through(`${n}.self.v_proj`, x, D));
      xs = xs.map((x) => think(n, plus(`${n}.self_layer_norm`, x, ask(`${n}.self`, x, k, v, l * 8, off, note))));
    }
    const each = (p: string) => Array.from({ length: LAYERS }, (_, l) => xs.map((x) => through(`d${l}.cross.${p}`, x, D)));
    return (last = { key, keys: each("k_proj"), values: each("v_proj"), note });
  };
  /** Writes the German one piece at a time, always taking the likeliest. */
  const say = (
    ids: number[],
    off: Set<number>,
    onWord?: (id: number) => void,
    most = Math.min(48, Math.round(ids.length * 1.5) + 6),
  ): Said => {
    const src = read(ids, off),
      note = empty(),
      done: Said = { ids: [], sure: [], others: [], look: [] },
      ks: Float32Array[][] = Array.from({ length: LAYERS }, () => []),
      vs: Float32Array[][] = Array.from({ length: LAYERS }, () => []);
    let id = words.length - 1;
    // Rows of "back" are of different lengths, as nothing may look ahead. They are filled up with nothing at the end.
    while (done.ids.length < most) {
      let x = start(id, done.ids.length);
      for (let l = 0; l < LAYERS; l++) {
        const n = `d${l}`;
        ks[l].push(through(`${n}.self.k_proj`, x, D));
        vs[l].push(through(`${n}.self.v_proj`, x, D));
        x = plus(`${n}.self_layer_norm`, x, ask(`${n}.self`, x, ks[l], vs[l], 96 + l * 8, off, note));
        x = think(n, plus(`${n}.cross_layer_norm`, x, ask(`${n}.cross`, x, src.keys[l], src.values[l], 48 + l * 8, off, note)));
      }
      const p = through("shared", x, words.length, "final_logits_bias");
      p[words.length - 1] = -1e9;
      let top = -1e9;
      for (const v of p) if (v > top) top = v;
      let sum = 0;
      for (let i = 0; i < p.length; i++) sum += p[i] = Math.exp(p[i] - top);
      const four: [number, number][] = [];
      for (let i = 0; i < p.length; i++)
        if (four.length < 4 || p[i] > four[3][1]) {
          four.push([i, p[i]]);
          four.sort((a, b) => b[1] - a[1]);
          four.length = Math.min(4, four.length);
        }
      id = four[0][0];
      done.ids.push(id);
      done.sure.push(four[0][1] / sum);
      done.others.push(four.slice(1).map(([i, v]) => [i, v / sum]));
      onWord?.(id);
      if (id === END) break;
    }
    const m = done.ids.length;
    done.look = note.map((w, h) => {
      if (h < 48) return Float32Array.from(src.note[h]);
      if (h < 96) return Float32Array.from(w);
      const f = new Float32Array(m * m);
      let k = 0;
      for (let i = 0; i < m; i++) for (let j = 0; j <= i; j++) f[i * m + j] = w[k++];
      return f;
    });
    return done;
  };
  return { cut: (text: string) => cut(text, book, known, longest), say };
}

/** Pieces put back together into words. Commas and full stops stand alone. */
export type Piece = { text: string; from: number; to: number };
const ALONE = /^[.,!?;:"“”„()…]+$/;
export function whole(ids: number[], words: string[]): Piece[] {
  const out: Piece[] = [];
  ids.forEach((id, i) => {
    const w = words[id],
      text = w.replaceAll("▁", ""),
      last = out.at(-1);
    if ((id !== END && last && !w.startsWith("▁") && !ALONE.test(last.text) && !ALONE.test(text)) || last?.text === "") {
      last.text += id === END ? "" : text;
      last.to = i + 1;
    } else out.push({ text: id === END ? "end" : text, from: i, to: i + 1 });
  });
  return out;
}
/** From pieces to words: what a word looks at is the mean over its pieces, and looks at one word's pieces add up. */
export const fold = (look: ArrayLike<number>, wide: number, rows: Piece[], cols: Piece[]) =>
  rows.map((r) =>
    cols.map((c) => {
      let s = 0;
      for (let i = r.from; i < r.to; i++) for (let j = c.from; j < c.to; j++) s += look[i * wide + j];
      return s / (r.to - r.from);
    }),
  );
export const EXAMPLES = [
  "The animal didn't cross the street because it was too tired.",
  "I sat by the bank of the river.",
  "The cat drank the milk because it was hungry.",
  "Yesterday I bought a new car, but it is already broken.",
];
/** What a word-for-word answer needs to be drawn, with weights as whole hundredths. */
export type Answer = {
  text: string;
  german: string;
  from: Piece[];
  to: (Piece & { sure: number; others: [string, number][] })[];
  look: number[][][];
};
export function answer(text: string, ids: number[], said: Said, words: string[]): Answer {
  const from = whole(ids, words),
    to = whole(said.ids, words),
    n = ids.length,
    m = said.ids.length,
    before = [{ text: "start", from: 0, to: 1 }, ...to.slice(0, -1).map((p) => ({ ...p, from: p.from + 1, to: p.to + 1 }))];
  const look = said.look.map((l, h) =>
    (h < 48 ? fold(l, n, from, from) : h < 96 ? fold(l, n, to, from) : fold(l, m, to, before)).map((r) =>
      r.map((v) => Math.round(v * 100)),
    ),
  );
  const german = said.ids
    .filter((i) => i !== END)
    .map((i) => words[i])
    .join("")
    .replaceAll("▁", " ")
    .trim();
  return {
    text,
    german,
    from,
    to: to.map((p) => ({
      ...p,
      sure: Math.round(100 * Math.min(...said.sure.slice(p.from, p.to))),
      others:
        p.to - p.from > 1
          ? []
          : said.others[p.from].map(([i, v]) => [i === END ? "end" : words[i].replaceAll("▁", ""), Math.round(v * 100)]),
    })),
    look,
  };
}
