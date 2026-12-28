import { z } from "zod";
import type { Block, Layout, Rod, Vec } from "./layouts";

/** A paper as a playground: its parts, in the order the data meets them, what can be changed, and what was measured.
 *  Everything a visitor sees is built from this, so a new paper needs a new file and no new code. */
export type Pick = Record<string, number>;
/** A number, a number times one of the settings, or a number for each value of a setting. */
const Size = z.union([z.number(), z.tuple([z.number(), z.string()]), z.object({ by: z.string(), is: z.record(z.string(), z.number()) })]);
const Quote = { quote: z.string().optional(), page: z.number().int().optional() };
const When = z.record(z.string(), z.array(z.number()));
const Part = z.object({
  id: z.string(),
  /** Takes its name, words and looks from another part. The walk stops only at the first of its kind. */
  like: z.string().optional(),
  name: z.string().optional(),
  say: z.string().max(210).optional(),
  /** What the paper calls it. */
  term: z.string().optional(),
  looks: z.enum(["picture", "words", "sheets", "slab", "heads", "plate", "bars", "bridge", "patches", "net"]).optional(),
  /** Which picture or words it shows. */ shows: z.string().optional(),
  side: Size.optional(),
  deep: Size.optional(),
  count: Size.optional(),
  /** How many dots wide the small window is that slides over the part before it. */ window: Size.optional(),
  /** A row of its own, for a second model beside the first. */ lane: z.number().int().optional(),
  /** Stands beside the part before it, and the data does not stop there. */ beside: z.boolean().optional(),
  /** Drawn darker, to tell it from a part of the same kind. */ dark: z.boolean().optional(),
  /** Said under its name, in place of its size. */ note: z.string().optional(),
  /** How far down it hangs. */ level: z.number().int().optional(),
  /** The group it repeats with. */ in: z.string().optional(),
  when: When.optional(),
  /** For a bridge: the parts it joins. From the last copy of one, to every copy of the other. */
  joins: z.array(z.tuple([z.string(), z.string()])).optional(),
  /** The setting that takes this part out. */ off: z.tuple([z.string(), z.number()]).optional(),
  ...Quote,
});
const Knob = z.object({
  key: z.string(),
  name: z.string(),
  hint: z.string().optional(),
  options: z.array(z.tuple([z.number(), z.string()])).min(2),
  /** Why changing it moves the result: our words, and the words of whoever measured it. Left out when they give no reason. */ why: z
    .object({ say: z.string().max(200), ...Quote })
    .optional(),
});
export const PlaySchema = z.object({
  slug: z.string(),
  title: z.string(),
  authors: z.string(),
  year: z.number(),
  /** Where the paper lives: its arXiv number, or its page and its PDF. */ arxiv: z.string().optional(),
  url: z.string().optional(),
  pdf: z.string().optional(),
  /** The page's name and its one opening line, in plain words. */ plain: z.string(),
  hook: z.string().max(200),
  /** The paper in three short pieces, told before its model is shown: the problem, the idea and what happened, each with the paper's own words. */ story:
    z.array(z.object({ say: z.string().max(100), ...Quote })).length(3),
  parts: z.array(Part).min(2),
  /** How often a group of parts repeats. */ repeats: z.record(z.string(), Size).optional(),
  /** Groups with a shortcut around every repeat, and the setting that turns it on. */ jumps: z.record(z.string(), z.string()).optional(),
  /** Parts whose every copy hands its result straight to every later copy. */ webs: z.array(z.string()).optional(),
  /** What a trained network really made of the example: one row of six pictures for every `part@copy`, in public/seen. */ seen: z
    .object({ rows: z.array(z.string()), from: z.string(), /** Said under the six pictures. */ note: z.string().optional() })
    .optional(),
  knobs: z.array(Knob),
  start: z.record(z.string(), z.number()),
  measures: z.array(z.object({ key: z.string(), name: z.string(), unit: z.string(), better: z.enum(["higher", "lower"]) })).min(1),
  /** Settings left out of `pick` are the starting ones. */
  results: z.array(
    z.object({ pick: z.record(z.string(), z.number()), values: z.record(z.string(), z.number()), where: z.string(), ...Quote }),
  ),
  /** Set when the measurements are not the paper's own. */
  by: z.object({ note: z.string(), title: z.string(), arxiv: z.string() }).optional(),
  /** How many runs the numbers rest on, in our words and theirs. Left out when they do not say. */ sure: z
    .object({ kind: z.enum(["one", "mean", "spread", "best"]), say: z.string().max(170), ...Quote })
    .optional(),
  /** The small live model of the same kind. */ live: z.string().optional(),
  /** A page where a real one can be used. */ use: z.string().optional(),
  /** The authors' own code: the link the paper itself gives, and the paper's words beside it. */ code: z
    .object({ url: z.string().url(), ...Quote })
    .optional(),
  side: z.number().optional(),
  tilt: z.number().optional(),
});
export type Play = z.infer<typeof PlaySchema>;
export type Part = z.infer<typeof Part>;

export const num = (s: z.infer<typeof Size> | undefined, pick: Pick, none = 1) =>
  s === undefined ? none : typeof s === "number" ? s : Array.isArray(s) ? s[0] * (pick[s[1]] ?? 1) : s.is[pick[s.by]];
const there = (p: Part, pick: Pick) => Object.entries(p.when ?? {}).every(([k, list]) => list.includes(pick[k]));
/** A part with everything it borrows filled in. */
export function whole(play: Play, id: string): Part {
  const p = play.parts.find((x) => x.id === id)!;
  return p.like
    ? { ...whole(play, p.like), side: undefined, deep: undefined, level: undefined, window: whole(play, p.like).window, ...p }
    : p;
}
/** The parts a walk stops at, for these settings. */
export const stops = (play: Play, pick: Pick) => play.parts.filter((p) => !p.like && p.say && there(p, pick)).map((p) => p.id);
/** The stop that explains a part. */
export const explains = (play: Play, id: string): string => {
  const p = play.parts.find((x) => x.id === id)!;
  return p.like ? explains(play, p.like) : id;
};

const match = (play: Play, pick: Pick, r: Play["results"][number]) =>
  Object.keys(play.start).every((k) => (r.pick[k] ?? play.start[k]) === pick[k]);
export const measured = (play: Play, pick: Pick) => play.results.find((r) => match(play, pick, r));

/** One solid thing in the scene. `id` is the part it belongs to, `copy` which repeat it is, and `before` the thing that feeds it. */
export type Spot = {
  id: string;
  copy: number;
  at: Vec;
  size: Vec;
  /** How far along the data's way it starts, 0 to 1. */ step: number;
  before?: number;
};
/** A picture or a word standing in the scene. `grain` is how many squares wide the picture is here. */
export type Face = {
  id: string;
  copy: number;
  shows: string;
  x: number;
  y: number;
  z: number;
  side: number;
  /** Its height, when that differs from its width. */ high?: number;
  grain: number;
  step: number;
  /** Shown only up close. */ near?: true;
};
export type Scene = {
  layout: Layout;
  spots: Spot[];
  faces: Face[];
  /** Which spot each block and rod belongs to. */ owners: { blocks: number[]; rods: number[] };
};

const LANE = 5.4,
  LEVEL = 2.5,
  STEP = 0.62,
  PITCH = 0.95;
/** Sizes run from 1 to thousands, so they are drawn by how often they double. */
export const tall = (side: number) => Math.max(0.34, 0.56 * Math.log2(Math.max(1, side)) - 0.95);
const thick = (deep: number) => 0.05 + 0.055 * Math.max(0, Math.log2(Math.max(1, deep)) - 2);
const TOKENS: Record<string, string[]> = {
  english: ["The", "cat", "sat", "down"],
  german: ["Die", "Katze", "setzte", "sich"],
  gap: ["The", "cat", "[?]", "down"],
  back: ["down", "sat", "cat", "The"],
  french: ["Le", "chat", "s’est", "assis"],
  next: ["The", "cat", "sat", "on"],
  shot: ["Birds", "fly", "Fish", "swim"],
  ask: ["Explain", "the", "moon", "landing"],
  answer: ["Some", "people", "went", "to"],
  caption: ["a", "photo", "of", "a", "cat"],
  /* "The cat sat down" in Hindi, the same with a gap, and the sounds of one Hindi greeting. */ hindi: ["बिल्ली", "नीचे", "बैठ", "गई"],
  higap: ["बिल्ली", "नीचे", "[?]", "गई"],
  namaste: ["न", "म", "स्", "ते"],
};
export const words = (shows?: string) => TOKENS[shows ?? ""] ?? TOKENS.english;
/** Twelve papers in three topics, for graph networks: where each sits, and which cite each other. Made up by us. */
const NODES = [
  [-1.3, 1.1, 0],
  [-0.6, 1.6, 0],
  [-0.4, 0.8, 0],
  [-1.5, 0.3, 0],
  [0.7, 1.5, 1],
  [1.4, 1.1, 1],
  [0.8, 0.6, 1],
  [1.6, 0.2, 1],
  [-0.8, -0.9, 2],
  [0.1, -0.5, 2],
  [0.6, -1.4, 2],
  [-0.3, -1.6, 2],
];
const TIES = [
  [0, 1],
  [0, 2],
  [1, 2],
  [0, 3],
  [2, 3],
  [4, 5],
  [4, 6],
  [5, 6],
  [5, 7],
  [6, 7],
  [8, 9],
  [8, 11],
  [9, 10],
  [10, 11],
  [9, 11],
  [2, 9],
  [1, 4],
  [6, 9],
];

/** Turns a description into solid shapes. */
export function build(play: Play, pick: Pick): Scene {
  const blocks: Block[] = [],
    rods: Rod[] = [],
    spots: Spot[] = [],
    faces: Face[] = [],
    owners = { blocks: [] as number[], rods: [] as number[] };
  let mine = 0;
  const add = (b: Block) => {
      blocks.push(b);
      owners.blocks.push(mine);
    },
    tie = (r: Rod, whose = mine) => {
      rods.push(r);
      owners.rods.push(whose);
    };
  const x: Record<number, number> = {},
    last: Record<number, number> = {},
    copies = new Map<string, Spot[]>();
  // Parts of one group that stand next to each other repeat together. `ends` marks where a repeat starts and stops, for shortcuts around it.
  const line = play.parts.map((p) => whole(play, p.id)).filter((p) => there(p, pick) && p.looks !== "bridge"),
    order: { p: Part; ends?: "first" | "last" | "both" }[] = [];
  for (let i = 0; i < line.length;) {
    let j = i + 1;
    if (line[i].in) while (j < line.length && line[j].in === line[i].in) j++;
    const times = line[i].in ? num(play.repeats?.[line[i].in!], pick) : 1;
    for (let n = 0; n < times; n++)
      for (let k = i; k < j; k++)
        order.push({ p: line[k], ends: j - i === 1 ? "both" : k === i ? "first" : k === j - 1 ? "last" : undefined });
    i = j;
  }
  // In a very deep network the smallest details are left out of the drawing: arcs between words, and heads past a few.
  const huge = order.length > 80;
  const flat = order.every(({ p }) => !p.level);
  let open = 0;
  for (const { p, ends } of order) {
    mine = spots.length;
    const lane = p.lane ?? 0,
      side = num(p.side, pick),
      deep = num(p.deep, pick),
      h = tall(side),
      host = p.beside ? spots[last[lane]] : undefined,
      z0 = host ? host.at[2] + host.size[2] / 2 + h / 2 + 0.5 : -lane * LANE,
      from = host ? host.at[0] - thick(deep) / 2 : (x[lane] ?? 0),
      row = words(p.shows),
      wide = row.length * PITCH,
      spread = (i: number) => (i - (row.length - 1) / 2) * PITCH,
      copy = copies.get(p.id)?.length ?? 0;
    // Everything stands on the floor, unless the paper's own drawing hangs it lower.
    const high = {
        picture: h,
        sheets: h,
        slab: h,
        patches: h,
        words: 1.5,
        heads: p.side === undefined ? 1.5 : h,
        plate: p.side === undefined ? 2.1 : h,
        bars: 1.9,
        net: 4.1,
        bridge: 0,
      }[p.looks!],
      y = flat ? high / 2 : -(p.level ?? 0) * LEVEL;
    const put = (at: Vec, size: Vec, shade: number, round = false) =>
      add({ x: at[0], y: at[1], z: at[2], w: size[0], h: size[1], d: size[2], shade, round });
    const face = (f: Partial<Face>) =>
      faces.push({ id: p.id, copy, shows: "", x: from - 0.015, y, z: z0, side: h, grain: side, step: from, ...f });
    let w = 0.4,
      d = h;
    switch (p.looks) {
      case "picture":
        w = 0.1;
        put([from + w / 2, y, z0], [w, h, h], 0.45);
        face({ shows: p.shows ?? "cat" });
        break;
      case "patches": {
        const n = Math.min(24, side),
          s = h / n;
        w = 0.16;
        for (let i = 0; i < n * n; i++)
          put([from + w / 2, y + h / 2 - (Math.floor(i / n) + 0.5) * s, z0 - h / 2 + ((i % n) + 0.5) * s], [w, s * 0.8, s * 0.8], 0.4);
        face({ shows: p.shows === "" ? "" : `#${line[0].shows ?? "cat"}`, grain: n });
        break;
      }
      case "sheets": {
        const n = Math.min(9, Math.max(3, Math.round(Math.log2(Math.max(2, deep))) - 1));
        w = n * 0.17 - 0.11;
        for (let i = 0; i < n; i++) put([from + 0.03 + i * 0.17, y, z0], [0.06, h, h], 0.14 + i * 0.035);
        face({});
        break;
      }
      case "words":
        w = 0.34;
        d = wide;
        row.forEach((t, i) => {
          put([from + w / 2, y, z0 + spread(i)], [w, 1.5, 0.6], t === "[?]" ? 0.9 : 0.22);
          face({ shows: `“${t}`, x: from + w / 2, y: y + 0.95, z: z0 + spread(i), side: 0.34, grain: 0 });
        });
        break;
      case "heads": {
        // Every head is a sheet across all the words, and arcs join the words that look at each other.
        const all = Math.round(num(p.count, pick, 1)),
          n = huge ? Math.min(6, all) : all,
          gap = Math.min(0.13, 1.3 / n),
          picture = p.side !== undefined;
        w = n * gap;
        d = picture ? h : wide;
        for (let i = 0; i < n; i++)
          put([from + (i + 0.5) * gap, y, z0], [gap * 0.55, high, d], (p.dark ? 0.72 : p.lane ? 0.5 : 0.36) + (i % 2) * 0.06);
        face(picture ? {} : { side: wide, high, grain: row.length });
        if (picture || huge) break;
        for (let i = 0; i < row.length; i++) {
          const a = spread(i),
            b = spread((i + 1) % row.length);
          tie({
            from: [from + w / 2, y + 0.75, z0 + a],
            to: [from + w / 2, y + 0.75, z0 + b],
            bend: [0, 0.35 + Math.abs(a - b) * 0.3, 0],
            shade: 0.5,
          });
          face({ shows: `“${row[i]}`, x: from - 0.25, y: y - 0.95, z: z0 + a, side: 0.36, grain: 0, near: true });
        }
        break;
      }
      case "plate":
        w = 0.16;
        d = p.side === undefined ? wide : h;
        put([from + w / 2, y, z0], [w, high, d], 0.18);
        if (p.side !== undefined) face({});
        break;
      case "net": {
        // `count` says whether the links are used, and `deep` how clearly the topics have come apart.
        const linked = num(p.count, pick, 1) > 0;
        w = 0.36;
        d = 3.8;
        NODES.forEach(([a, b, topic]) =>
          put([from + w / 2, y + b, z0 + a], [w, 0.36, 0.36], 0.4 + (linked ? deep : deep * 0.25) * [-0.32, 0.55, 0.12][topic], true),
        );
        if (linked)
          for (const [a, b] of TIES)
            tie({
              from: [from + w / 2, y + NODES[a][1], z0 + NODES[a][0]],
              to: [from + w / 2, y + NODES[b][1], z0 + NODES[b][0]],
              shade: 0.5,
            });
        break;
      }
      case "bars": {
        const n = 7;
        w = 0.3;
        d = n * 0.34;
        for (let i = 0; i < n; i++) {
          const t = [0.3, 0.5, 0.22, 1.9, 0.4, 0.26, 0.6][i];
          put([from + w / 2, y - 0.95 + t / 2, z0 + (i - 3) * 0.34], [w, t, 0.24], i === 3 ? 1 : 0.2);
        }
        break;
      }
      default:
        w = thick(deep);
        put([from + w / 2, y, z0], [w, h, h], (p.dark ? 0.55 : 0.1) + 0.045 * Math.log2(Math.max(1, deep)));
        if (p.side !== undefined) face({});
    }
    const before = last[lane],
      b = spots[before];
    spots.push({ id: p.id, copy, at: [from + w / 2, y, z0], size: [w, high, d], step: from, before });
    const net = b && whole(play, b.id).looks === "net";
    if (net && p.looks === "net")
      for (const [a, c] of NODES) tie({ from: [b.at[0], y + c, z0 + a], to: [from + w / 2, y + c, z0 + a], shade: 0.12 });
    else if (host) tie({ from: [host.at[0], y, host.at[2] + host.size[2] / 2], to: [host.at[0], y, z0 - h / 2], shade: 0.7 });
    else if (b)
      tie({ from: [b.at[0] + b.size[0] / 2, Math.min(b.at[1], y), z0], to: [from, flat ? Math.min(b.at[1], y) : y, z0], shade: 0.7 });
    copies.set(p.id, [...(copies.get(p.id) ?? []), spots[mine]]);
    if (host) continue;
    last[lane] = mine;
    if (ends === "first" || ends === "both") open = from - STEP / 2;
    if ((ends === "last" || ends === "both") && p.in && play.jumps?.[p.in] && pick[play.jumps[p.in]]) {
      const over = Math.max(h, 1) + 0.12;
      tie({ from: [open, h * 0.55, z0], to: [from + w + STEP / 2, h * 0.55, z0], bend: [0, over, 0], shade: 0.95 });
    }
    x[lane] = from + w + (p.looks === "net" ? 2.6 : STEP);
  }
  for (const id of play.webs ?? []) {
    const all = copies.get(id) ?? [];
    all.forEach((a, i) =>
      all.slice(i + 1).forEach((b, k) =>
        tie(
          {
            from: [a.at[0], a.at[1] + a.size[1] / 2, a.at[2]],
            to: [b.at[0], b.at[1] + b.size[1] / 2, b.at[2]],
            bend: [0, 0.35 + k * 0.34, 0],
            shade: 0.7,
          },
          spots.indexOf(a),
        ),
      ),
    );
  }
  for (const b of play.parts.map((p) => whole(play, p.id)))
    if (b.looks === "bridge" && there(b, pick))
      for (const [a, c] of b.joins ?? []) {
        const s = copies.get(a)?.at(-1);
        if (!s) continue;
        (copies.get(c) ?? []).forEach((t, copy) => {
          const same = s.at[2] === t.at[2],
            from: Vec = [s.at[0] + (same ? s.size[0] / 2 : 0), s.at[1] + (same ? 0 : s.size[1] / 2), s.at[2]],
            to: Vec = [t.at[0] - (same ? t.size[0] / 2 : 0), t.at[1] + (same ? 0 : t.size[1] / 2), t.at[2]];
          tie({ from, to, bend: same ? undefined : [0, 1.3, 0], shade: 1 }, spots.length);
          spots.push({
            id: b.id,
            copy,
            at: from.map((v, j) => (v + to[j]) / 2) as Vec,
            size: [Math.max(0.3, Math.abs(to[0] - from[0]) * 0.9), 0.5, Math.max(0.5, Math.abs(to[2] - from[2]) * 0.5)],
            step: from[0],
          });
        });
      }
  // The whole model is centred, and a pulse runs along it.
  const left = Math.min(...spots.map((s) => s.at[0] - s.size[0] / 2)),
    long = Math.max(...spots.map((s) => s.at[0] + s.size[0] / 2)) - left || 1,
    mid = left + long / 2,
    along = (v: number) => (v - left) / long;
  // A long single line is folded into rows, each in front of the last and read like text.
  const plain = flat && order.every(({ p }) => !p.lane),
    high = Math.max(...spots.map((s) => s.size[1])),
    across = Math.max(...spots.map((s) => s.size[2] + 2 * Math.abs(s.at[2])));
  // Models with a second row beside the first are folded only when they are very long and thin, each fold as deep as both rows.
  const rows = plain
      ? Math.max(1, Math.min(huge ? 6 : 4, Math.round(Math.sqrt(long / (high * 2.1)))))
      : flat && long > across * 6
        ? Math.min(4, Math.round(Math.sqrt(long / (across * 1.3))))
        : 1,
    starts = [left],
    forth = [0];
  for (let n = 1; n < rows; n++) {
    const cut = spots.find((s) => s.at[0] - s.size[0] / 2 >= left + (long * n) / rows)!;
    starts.push(cut.at[0] - cut.size[0] / 2 - 0.01);
  }
  const rowOf = (v: number) =>
      Math.max(
        0,
        starts.findLastIndex((s) => v >= s),
      ),
    deep = (n: number) => Math.max(...spots.filter((s) => rowOf(s.at[0]) === n).map((s) => s.size[2] + 2 * Math.abs(s.at[2])));
  for (let n = 1; n < rows; n++) forth.push(forth[n - 1] + deep(n - 1) / 2 + deep(n) / 2 + 1.3);
  const place = (v: Vec, n = rowOf(v[0])): Vec =>
    rows > 1 ? [v[0] - starts[n] - long / rows / 2, v[1], v[2] + forth[n]] : [v[0] - mid, v[1], v[2]];
  for (const b of blocks) {
    b.phase = along(b.x);
    [b.x, b.y, b.z] = place([b.x, b.y, b.z]);
  }
  for (const r of rods) {
    r.phase = [along(r.from[0]), along(r.to[0])];
    const n = rowOf(r.from[0]),
      m = rowOf(r.to[0]);
    // Where a row ends, the line stops short and goes on at the start of the next.
    if (n !== m) {
      r.to = [r.from[0] + 0.7, r.from[1], r.from[2]];
      r.bend = undefined;
    }
    r.from = place(r.from, n);
    r.to = place(r.to, n);
  }
  for (const f of faces) {
    [f.x, f.y, f.z] = place([f.x, f.y, f.z], rowOf(f.step));
    f.step = along(f.step);
  }
  for (const s of spots) {
    s.at = place(s.at);
    s.step = along(s.step);
  }
  return { layout: { blocks, rods }, spots, faces, owners };
}
/** A part's size in a few words. */
export function sized(p: Part, pick: Pick) {
  if (p.note) return p.note;
  const side = p.side === undefined ? 0 : Math.round(num(p.side, pick)),
    deep = p.deep === undefined || p.looks === "net" ? 0 : Math.round(num(p.deep, pick));
  if (p.looks === "heads") {
    const n = num(p.count, pick, 1);
    return `${n} head${n === 1 ? "" : "s"}`;
  }
  if (p.beside) return `rank ${deep}`;
  if (p.looks === "patches" || (p.looks === "plate" && side > 1)) return `${side} × ${side} pieces`;
  return [side > 1 && `${side} × ${side} dots`, deep > 3 && `${deep.toLocaleString("en-GB")} ${side > 1 ? "layers" : "numbers"}`]
    .filter(Boolean)
    .join(", ");
}

export const bare = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}.%]/gu, "");
/** What is wrong with a description, given the text of its paper page by page. Nothing reaches a visitor unless this is empty. */
export function faults(play: Play, pages: string[], others?: string[]): string[] {
  const bad: string[] = [],
    ids = new Set(play.parts.map((p) => p.id)),
    text = pages.map(bare),
    theirs = others?.map(bare);
  const quoted = (what: string, q: { quote?: string; page?: number }, from = text) => {
    if (!q.quote || !q.page) bad.push(`${what}: no quote`);
    else if (!from[q.page - 1]?.includes(bare(q.quote))) bad.push(`${what}: page ${q.page} does not say “${q.quote.slice(0, 60)}”`);
  };
  if (ids.size !== play.parts.length) bad.push("two parts share a name");
  for (const p of play.parts) {
    if (p.like ? !ids.has(p.like) : !p.name || !p.say || !p.looks) bad.push(`${p.id}: not described`);
    for (const j of p.joins ?? []) for (const i of j) if (!ids.has(i)) bad.push(`${p.id}: joins ${i}, which is not there`);
    for (const k of [...Object.keys(p.when ?? {}), ...(p.off ? [p.off[0]] : [])])
      if (!(k in play.start)) bad.push(`${p.id}: no setting ${k}`);
    if (!p.like) quoted(p.id, p);
  }
  for (const k of play.knobs) {
    if (!k.options.some(([v]) => v === play.start[k.key])) bad.push(`${k.key}: starts at a value it does not offer`);
    if (k.why) quoted(`why ${k.key}`, k.why, play.by ? (theirs ?? []) : text);
  }
  play.story.forEach((s, i) => quoted(`story ${i + 1}`, s));
  if (play.sure) quoted("sure", play.sure, play.by ? (theirs ?? []) : text);
  if (play.code) {
    quoted("code", play.code);
    if (play.code.page && !text[play.code.page - 1]?.includes(bare(play.code.url.replace(/^https?:\/\/(www\.)?/, ""))))
      bad.push(`code: page ${play.code.page} does not give ${play.code.url}`);
  }
  for (const r of play.results) {
    const what = `result ${JSON.stringify(r.pick)}`;
    quoted(what, r, play.by ? (theirs ?? []) : text);
    // A number must stand in the quote on its own, not as part of a longer one. A paper may print 75.2 in 100 as 0.752.
    const share = (k: string) => play.measures.find((m) => m.key === k)?.unit === "in 100";
    for (const [k, v] of Object.entries(r.values))
      if (!(r.quote ?? "").split(/[^\d.]+/).some((n) => n !== "" && (+n === v || (share(k) && Math.abs(+n * 100 - v) < 1e-6))))
        bad.push(`${what}: ${k} ${v} is not in its quote`);
    for (const [k, v] of Object.entries(r.pick))
      if (!play.knobs.find((x) => x.key === k)?.options.some((o) => o[0] === v)) bad.push(`${what}: nobody can choose ${k} ${v}`);
  }
  const first = measured(play, play.start);
  if (!first) bad.push("no result for the starting design");
  // A result may leave out a measure its table does not give, but never the first one, and the starting design gives them all.
  for (const m of play.measures) {
    if (first && !(m.key in first.values)) bad.push(`the starting design has no ${m.key}`);
  }
  for (const r of play.results)
    if (!(play.measures[0].key in r.values)) bad.push(`result ${JSON.stringify(r.pick)}: no ${play.measures[0].key}`);
  return bad;
}
