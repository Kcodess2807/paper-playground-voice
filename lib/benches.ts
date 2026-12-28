import graphRaw from "../papers/graph-networks/results.json";
import type { Label } from "../components/Model";
import { type Layout, moleculeLayout, resnetLayout, transformer } from "./layouts";
import { base, compare, find, ppo, resnet, results } from "./results";

/** The experiment at the top of a paper's page: a design to change, and what the paper itself measured for each design. */
export type Pick = Record<string, number>;
export type Choice = { key: string; name: string; hint: string; options: [value: number, label: string][] };
/** `big` is missing when nobody tried this design. `where` says what `big` comes from. */
export type Reading = { big?: string; unit: string; say: string; where: string; /** Out of 100, for the grid of dots. */ wrong?: number };
/** One step of the guided story. `go` is the button that leads to it. */
export type Step = { pick: Pick; say: string; go?: string };
export type Row = { name: string; value: number; show: string; pick?: Pick; own?: boolean };
export type Bench = {
  choices: Choice[];
  steps: Step[];
  read: (p: Pick) => Reading;
  layout: (p: Pick) => Layout;
  labels?: (p: Pick) => Label[];
  /** Extra room the camera leaves around the model: left, bottom, near, right, top, far. */
  pad?: [number, number, number, number, number, number];
  side: number;
  tilt: number;
  /** Stands a photo in front of the model. */ photo?: boolean;
  see: (p: Pick) => string;
  chart?: { title: string; note: string; low: number; high: number; ends: [string, string]; rows: Row[] };
  /** All trained versions as a pile, with the matching ones marked. */
  pile?: { title: string; note: string; ends: [string, string]; bars: (p: Pick) => [all: number, these: number][] };
};
export const same = (a: Pick, b: Pick) => Object.keys(a).every((k) => a[k] === b[k]);
const ONOFF: [number, string][] = [
  [0, "Off"],
  [1, "On"],
];

/* ---- Residual networks ---- */
const errorOf = (p: Pick) => resnet.results.find((r) => r.config.depth === p.depth && r.config.shortcuts === !!p.shortcuts);
const less = (a: number, b: number) => `${Math.abs(a - b).toFixed(1)} ${a < b ? "fewer" : "more"}`;
const residual: Bench = {
  choices: [
    {
      key: "depth",
      name: "Layers",
      hint: "Steps between the photo and the answer",
      options: [18, 34, 50, 101, 152].map((d) => [d, `${d}`]),
    },
    { key: "shortcuts", name: "Shortcuts", hint: "Paths that skip two or three layers", options: ONOFF },
  ],
  steps: [
    {
      pick: { depth: 18, shortcuts: 0 },
      say: "This network names what is in a photo. It has 18 layers, and gets 28 photos in 100 wrong. Adding layers had been helping, so the obvious next step is to add more.",
    },
    {
      pick: { depth: 34, shortcuts: 0 },
      go: "Add 16 layers",
      say: "Deeper, and worse. It wasn't memorising either: it also did worse on the photos it practised on. This was the puzzle.",
    },
    {
      pick: { depth: 34, shortcuts: 1 },
      go: "Add shortcuts",
      say: "Now what reaches each pair of layers is also carried around them and added back. Same layers, same number of weights, and 3.5 fewer mistakes in every 100.",
    },
    {
      pick: { depth: 152, shortcuts: 1 },
      go: "Go to 152 layers",
      say: "With shortcuts, depth pays off again. This is over four times as deep, and the best network in this comparison.",
    },
    {
      pick: { depth: 152, shortcuts: 0 },
      go: "Take the shortcuts out again",
      say: "The paper can't say. It reports no plain network this deep on these photos. At 34 layers, taking the shortcuts out already hurt.",
    },
  ],
  read: (p) => {
    const r = errorOf(p),
      other = errorOf({ ...p, shortcuts: 1 - p.shortcuts }),
      plain = !p.shortcuts;
    if (!r)
      return {
        unit: "The paper gives no result for this",
        say: `It reports no plain network with ${p.depth} layers. The deepest plain one on these photos had 34 layers and got 28.5 in 100 wrong.`,
        where: "Tables 2 and 3",
      };
    return {
      big: r.error.toFixed(1),
      unit: "photos in 100 named wrongly",
      wrong: Math.round(r.error),
      where: r.source.split(", ").at(-1)!,
      say: other
        ? `${less(r.error, other.error)} mistakes in 100 than the same network ${plain ? "with" : "without"} shortcuts.`
        : `${less(r.error, 25.03)} mistakes in 100 than 34 layers with shortcuts. From 50 layers on, each shortcut skips three layers, not two.`,
    };
  },
  layout: (p) => resnetLayout(p.depth, !!p.shortcuts, 11),
  pad: [-4.2, 0, 0, 0, 0, 0],
  side: -0.42,
  tilt: 0.3,
  photo: true,
  see: (p) =>
    `A photo enters a row of ${p.depth} layers${p.shortcuts ? ", with arcs that carry it past each block" : " with no shortcuts"}. The layers get smaller and thicker along the way.`,
  chart: {
    title: "Every version in this comparison",
    note: "Tables 2 and 3. ImageNet photos, 1,000 possible answers. The 18 and 34 layer pairs have the same number of weights with and without shortcuts.",
    low: 20,
    high: 30,
    ends: ["20 wrong in 100", "30"],
    rows: resnet.results.map((r) => ({
      name: `${r.config.depth} layers, ${r.config.shortcuts ? "shortcuts" : "plain"}`,
      value: r.error,
      show: r.error.toFixed(2),
      pick: { depth: r.config.depth, shortcuts: +r.config.shortcuts },
      own: r.config.shortcuts,
    })),
  },
};

/* ---- Transformer ---- */
const said = (p: Pick) => find({ layers: p.layers, heads: p.heads });
const reader: Bench = {
  choices: [
    { key: "layers", name: "Layers", hint: "Rounds of attention, in each tower", options: [2, 4, 6, 8].map((v) => [v, `${v}`]) },
    { key: "heads", name: "Heads", hint: "Looks taken side by side in each layer", options: [1, 4, 8, 16, 32].map((v) => [v, `${v}`]) },
  ],
  steps: [
    {
      pick: { layers: 6, heads: 8 },
      say: "One tower reads an English sentence and the other writes it in German. In every layer, each word looks at the others, eight times side by side. Each of those looks is a head. The writer sees only what it has written so far.",
    },
    {
      pick: { layers: 6, heads: 1 },
      go: "Leave it one head",
      say: "It still translates, a little worse. One head has to average everything it notices into a single look.",
    },
    {
      pick: { layers: 6, heads: 32 },
      go: "Give it 32 heads",
      say: "More isn't better. The heads share a fixed budget of numbers, so 32 heads get only 16 numbers each, not 64.",
    },
    {
      pick: { layers: 2, heads: 8 },
      go: "Back to 8 heads, but only 2 layers",
      say: "This costs more than any change to the heads. But it also has about half the weights, so depth may not be the only reason.",
    },
    {
      pick: { layers: 2, heads: 1 },
      go: "Cut both",
      say: "You might guess it gets worse still. But the paper's table has no row for this pair.",
    },
  ],
  read: (p) => {
    const r = said(p);
    if (r) return { big: r.bleu.toFixed(1), unit: "translation score (BLEU), higher is better", say: compare(r), where: "Table 3" };
    const near = [find({ layers: p.layers, heads: base.heads }), find({ layers: base.layers, heads: p.heads })]
      .filter((x) => !!x)
      .map((x) => `${x.config.layers} layers with ${x.config.heads} ${x.config.heads === 1 ? "head" : "heads"} (${x.bleu})`);
    return { unit: "The paper gives no result for this", say: `The closest it reports: ${near.join(" and ")}.`, where: "Table 3" };
  },
  layout: (p) => transformer(p.layers, p.heads),
  pad: [0, -0.9, 0, 0, 0, 0],
  side: 0.5,
  tilt: 0.22,
  labels: () => [
    { text: "Reads English", x: -2.9, y: -5.15, z: 1.2, size: 0.62, look: "faint" },
    { text: "Writes German", x: 2.9, y: -5.15, z: 1.2, size: 0.62, look: "faint" },
  ],
  see: (p) =>
    `Two towers of ${p.layers} layers. The first reads, the second writes and looks across at the first. Each attention layer is cut into ${p.heads} ${p.heads === 1 ? "head" : "heads"}.`,
  chart: {
    title: "Every version in this comparison",
    note: "Table 3. English to German, on the 2013 test set the authors used for development. BLEU counts how many short runs of words match a human translation.",
    low: 23,
    high: 26,
    ends: ["BLEU 23", "26"],
    rows: results.map((r) => ({
      name: `${r.config.layers} layers, ${r.config.heads} ${r.config.heads === 1 ? "head" : "heads"}`,
      value: r.bleu,
      show: r.bleu.toFixed(1),
      pick: { layers: r.config.layers, heads: r.config.heads },
      own: r === find(base),
    })),
  },
};

/* ---- Graph networks: 864 designs ---- */
export const models = graphRaw.models.map((n) => ({
  score: Math.floor(n / 100) / 10000,
  layers: Math.floor((n % 100) / 10),
  talk: n % 10,
}));
export const matching = (p: Pick) =>
  models
    .filter((m) => m.talk === p.atoms + 2 * p.bonds + 4 * p.whole && m.layers === p.layers)
    .map((m) => m.score)
    .sort((a, b) => a - b);
export const middle = (v: number[]) => (v[(v.length - 1) >> 1] + v[v.length >> 1]) / 2;
const LOW = 0.55,
  BIN = 0.0075,
  BINS = 39;
const pile = (scores: number[]) => {
  const n = new Array(BINS).fill(0);
  for (const s of scores) n[Math.max(0, Math.min(BINS - 1, Math.floor((s - LOW) / BIN)))]++;
  return n;
};
const everyone = pile(models.map((m) => m.score));
const talk = (p: Pick) => [p.atoms && "atoms", p.bonds && "bonds", p.whole && "the whole molecule"].filter(Boolean) as string[];
const listed = (w: string[]) => (w.length > 1 ? `${w.slice(0, -1).join(", ")} and ${w.at(-1)}` : w[0]);
const molecule: Bench = {
  choices: [
    { key: "atoms", name: "Atoms listen", hint: "to the atoms they are joined to", options: ONOFF },
    { key: "bonds", name: "Bonds listen", hint: "to the two atoms they join", options: ONOFF },
    { key: "whole", name: "A summary listens", hint: "to the whole molecule", options: ONOFF },
    { key: "layers", name: "Layers", hint: "rounds of listening", options: [1, 2, 3, 4].map((v) => [v, `${v}`]) },
  ],
  steps: [
    {
      pick: { atoms: 0, bonds: 0, whole: 0, layers: 2 },
      say: "Can a network tell from its parts whether a molecule smells sharp? Here nothing listens. Atoms and bonds are just averaged at the end, so it never learns what is joined to what.",
    },
    {
      pick: { atoms: 1, bonds: 0, whole: 0, layers: 2 },
      go: "Let atoms listen to their neighbours",
      say: "Each atom now mixes in what its neighbours know. Follow the lines from one sheet to the next. After two rounds, an atom has heard from two steps away.",
    },
    {
      pick: { atoms: 1, bonds: 0, whole: 1, layers: 2 },
      go: "Add a summary of the whole molecule",
      say: "The ball on top hears from every atom and speaks to every atom. News no longer has to travel step by step. This is the biggest gain of the four.",
    },
    {
      pick: { atoms: 1, bonds: 1, whole: 1, layers: 2 },
      go: "Let bonds listen too",
      say: "Everything now talks to everything. Better again, but only just. Atoms carry more information here than bonds do.",
    },
    {
      pick: { atoms: 1, bonds: 1, whole: 1, layers: 4 },
      go: "Double the layers",
      say: "Hardly any change in the middle score. With the summary in place, everyone has already heard from everyone, so more rounds add little.",
    },
  ],
  read: (p) => {
    const m = matching(p),
      w = talk(p);
    return {
      big: middle(m).toFixed(2),
      unit: "middle score. 0.5 is guessing, 1 is perfect",
      say: `${w.length ? `${listed(w)[0].toUpperCase()}${listed(w).slice(1)} ${w.length > 1 || w[0] !== "the whole molecule" ? "listen" : "listens"}` : "Nothing listens"}, for ${p.layers} ${p.layers > 1 ? "rounds" : "round"}. The ${m.length} designs like this score from ${m[0].toFixed(2)} to ${m.at(-1)!.toFixed(2)}.`,
      where: "The article's own data file",
    };
  },
  layout: (p) => moleculeLayout(p.layers, { atoms: !!p.atoms, bonds: !!p.bonds, whole: !!p.whole }),
  side: -0.6,
  tilt: 0.2,
  see: (p) =>
    `The same molecule drawn ${p.layers + 1} times, one sheet per layer, ending in one answer. ${talk(p).length ? `Lines show ${listed(talk(p))} listening.` : "No lines cross between atoms."}`,
  pile: {
    title: "Every design they trained",
    note: "The article's data file holds 864 designs. The 27 marked ones match your choices and differ only in size, so compare the piles, not single designs. The file lists each design at least three times, for three ways of combining things, nearly always with exactly the same score. So we count each once and draw nothing about that choice.",
    ends: [`Score ${LOW}`, `${(LOW + BIN * BINS).toFixed(2)}`],
    bars: (p) => {
      const these = pile(matching(p));
      return everyone.map((n, i) => [n, these[i]]);
    },
  },
};

export const BENCHES: Record<string, Bench> = {
  "deep-residual-learning": residual,
  "attention-is-all-you-need": reader,
  "graph-networks": molecule,
};
export const limits: Bench["chart"] = {
  title: "What the paper measured",
  note: "Table 1. Seven simulated robots, a million steps each, 21 runs for each row. The penalty versions allow big changes but charge for them.",
  low: -0.4,
  high: 1,
  ends: ["Worse than random", "1, the best result"],
  rows: ppo.results.map((r) => ({
    name:
      r.config.limit === "none"
        ? "No limit"
        : r.config.limit === "clip"
          ? `Limit of ${r.config.eps}`
          : r.config.name.replace("Adaptive KL, target", "Self-adjusting penalty,").replace("Fixed KL, beta", "Fixed penalty,"),
    value: r.score,
    show: r.score.toFixed(2).replace("-", "−"),
    pick: r.config.limit === "none" ? { limit: 0 } : r.config.eps ? { limit: r.config.eps } : undefined,
    own: r.config.limit === "clip",
  })),
};
