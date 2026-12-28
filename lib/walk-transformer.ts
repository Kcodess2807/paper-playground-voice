import attention from "../data/attention.json";
import translator from "../data/inside-transformer.json";
import { type Arc, bytes, memo, odds, type Panel, type Pick, recorded, type Stop, text, tiles, type Walk } from "./scene";

const { english, german } = translator,
  E = english.length,
  G = german.length,
  GAP = 1.7;
const enc = memo(() => bytes(translator.encoder)),
  cross = memo(() => bytes(translator.cross)),
  states = memo(() => bytes(translator.states));
/** How much word `a` looks at word `b`, from 0 to 1. */
const looks = (layer: number, head: number, a: number, b: number) => enc()[((layer * 8 + head) * E + a) * E + b] / 255;
/** The head whose German words most clearly look back at their English ones. */
const ALIGN = 5 * 8;
const looksBack = (g: number, e: number) => cross()[(ALIGN * G + g) * E + e] / 255;
/** On a phone held upright, a line of 13 words would be too small to read, so words stay in the grid throughout. */
const NARROW = typeof window !== "undefined" && innerWidth < 700 && innerWidth < innerHeight;
/** Four words to a line, like a sentence on a page. */
const grid = (i: number, n: number, line: number): [number, number] => [
  ((i % 4) - 1.5) * 2.95,
  ((Math.ceil(n / 4) - 1) / 2 - Math.floor(i / 4)) * line,
];
const X = (i: number, n: number) => (i - (n - 1) / 2) * GAP,
  W = E * GAP + 0.6;
type Place = (i: number) => [number, number];
const words = (list: string[], at: Place, z: number, size: number, lit?: number, pick = false) =>
  list.map((w, i) => {
    const [x, y] = at(i);
    return { ...text([w], size, { x, y, z }, { box: true, lit: i === lit, word: pick ? i : undefined }), top: true };
  });
const PAGE: Place = (i) => grid(i, E - 1, 2.6),
  IT = english.indexOf("it"),
  MAYBE = ["cat", "house"].map((w) => english.indexOf(w));
/** Where words stand while one looks at another: two facing rows, or grids on a phone. */
const ASKS: Place = (i) => (NARROW ? grid(i, E, 2.2) : [X(i, E), 5]),
  ASKED: Place = (i) => (NARROW ? grid(i, E, 2.2) : [X(i, E), -5]);
const SAYS: Place = (i) => {
    const [x, y] = grid(i, G, 1.5);
    return NARROW ? [x, y + 3.7] : [X(i, G), 5];
  },
  READS: Place = (i) => {
    const [x, y] = grid(i, E, 1.5);
    return NARROW ? [x, y - 3.7] : [X(i, E), -5];
  };
const SIZE = NARROW ? 0.74 : 0.54;
const strips = (layer: number, z: number): Panel[] =>
  english.map((_, i) => ({ canvas: tiles(states(), 8, 16, 1, 1, 12, (layer * E + i) * 128), x: X(i, E), y: 0, z, w: 0.95, h: 1.9 }));
/** The lines from one word to those it looks at, over the faint web of what every other word looks at. */
const web = (score: (a: number, b: number) => number, from: Place, to: Place, chosen: number, asking: number, z: number): Arc[] => {
  const edge = NARROW ? 0 : 0.36,
    line = (a: number, b: number, faint?: boolean): Arc[] => {
      const w = score(a, b),
        [x, y] = from(a),
        [u, v] = to(b);
      return w < (faint ? 0.06 : 0.03)
        ? []
        : [
            {
              from: [x, y - edge, faint ? z - 0.05 : z],
              to: [u, v + edge, faint ? z - 0.05 : z],
              lift: NARROW && x === u && y === v ? 1 : 0,
              weight: w,
              faint,
            },
          ];
    };
  return [
    ...(NARROW ? [] : Array.from({ length: asking }, (_, a) => (a === chosen ? [] : english.flatMap((_, b) => line(a, b, true)))).flat()),
    ...english.flatMap((_, b) => line(chosen, b)),
  ];
};
const steady = memo((): Panel[] => [
  // The full stop ends the page; the network's own end mark joins in at the next stop.
  ...words(english.slice(0, -1), PAGE, 0, 0.8, IT),
  ...MAYBE.map((m) => {
    const [x, y] = PAGE(IT),
      [u, v] = PAGE(m);
    return { ...text(["?"], 0.5, { x: (x + u) / 2, y: (y + v) / 2, z: 0.02 }, { box: true }), top: true };
  }),
  ...english.map((_, i): Panel => {
    const [x, y] = grid(i, E, 2.35);
    return { canvas: tiles(states(), 16, 8, 1, 1, 12, i * 128), x, y: y + 0.35, z: -8, w: 2.6, h: 1.3 };
  }),
  ...words(
    english,
    (i) => {
      const [x, y] = grid(i, E, 2.35);
      return [x, y - 0.68];
    },
    -8,
    0.56,
  ),
  ...Array.from({ length: 8 }, (_, h): Panel[] => {
    const x = ((h % 4) - 1.5) * 3.3,
      y = h < 4 ? 1.75 : -1.75,
      grid = Uint8Array.from({ length: E * E }, (_, i) => 255 * Math.sqrt(looks(5, h, Math.floor(i / E), i % E)));
    return [
      { canvas: tiles(grid, E, E, 1, 1, 16), x, y, z: -24, w: 2.8, h: 2.8 },
      text([`Head ${h + 1}`], 0.32, { x, y: y - 1.62, z: -24 }, { faint: true }),
    ];
  }).flat(),
  ...Array.from({ length: 6 }, (_, l) => strips(l + 1, -33 - l * 1.6)).flat(),
]);
const last = <A extends unknown[], T>(make: (...a: A) => T) => {
  let key = "",
    made: T;
  return (...a: A) => {
    const k = JSON.stringify(a);
    if (k !== key) {
      key = k;
      made = make(...a);
    }
    return made;
  };
};
const attended = last((word: number) => [
  ...words(english, ASKS, -16, SIZE, word, true),
  ...(NARROW ? [] : words(english, ASKED, -16, SIZE)),
]);
const written = last((g: number) => [...words(german, SAYS, -47, SIZE, g, true), ...words(english, READS, -47, SIZE)]);
const choice = last((g: number) =>
  odds((translator.next[g] as [string, number][]).slice(0, 4), -56, `Word ${g + 1} of the German sentence`),
);
const best = (score: (e: number) => number) =>
  english
    .map((w, i) => [w, score(i)] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([w, s]) => `“${w}” ${(s * 100).toFixed(0)}%`)
    .join(", then ");
const germanRow = (p: Pick) => [{ name: "German word", items: german, at: p.german, pick: (g: number) => ({ german: g }) }];
const STOPS: Stop[] = [
  {
    heading: "A sentence walks in",
    text: "“The cat did not enter the house because it was tired.” A real translator, with the paper's 6 layers and 8 heads, must turn this into German. Does “it” mean the cat, or the house?",
    tag: "Our own sentence",
    z: 0,
    wide: W,
    tall: 3,
  },
  {
    heading: "Each word becomes numbers",
    text: `Every word turns into ${translator.width} numbers that stand for its meaning and its place in the sentence. Here are the first ${translator.shown} for each. From now on, this is all the network sees.`,
    tag: translator.label,
    z: -8,
    wide: W,
    tall: 5,
  },
  {
    heading: "Attention: words look at each other",
    text: `Pick a word and see where it looks. Thicker lines mean more attention. At the start, “it” is chosen, and most of its attention goes to “cat”.${NARROW ? "" : " The faint lines are what all the other words look at."}`,
    tag: translator.label,
    z: -16,
    wide: W,
    tall: 8,
    rows: (p) => [
      { name: "Word", items: english, at: p.word, pick: (word) => ({ word }) },
      { name: "Layer", items: [1, 2, 3, 4, 5, 6], at: p.layer, pick: (layer) => ({ layer }) },
      { name: "Head", items: [1, 2, 3, 4, 5, 6, 7, 8], at: p.head, pick: (head) => ({ head }) },
    ],
    result: (p) => `“${english[p.word]}” looks at ${best((e) => looks(p.layer, p.head, p.word, e))}.`,
  },
  {
    heading: "Eight heads look at once",
    text: "These are the eight heads of the last layer. Each row is a word, each column the word it looks at, and darker means more. Every head has its own habit.",
    tag: translator.label,
    z: -24,
    wide: 14,
    tall: 7.6,
  },
  {
    heading: "Six layers, refining every word",
    text: "After looking around, each word's numbers are updated by a small network, with a shortcut around each step, just as in residual networks. This repeats six times.",
    tag: translator.label,
    z: -33,
    wide: W + 1,
    tall: 8,
    side: 0.3,
    tilt: 0.55,
    deep: 10,
  },
  {
    heading: "German is written, looking back",
    text: "The second half of the network writes one word at a time. Pick a German word to see which English words it looks back at.",
    tag: translator.label,
    z: -47,
    wide: W + 1.5,
    tall: 6.5,
    rows: germanRow,
    result: (p) => `“${german[p.german]}” looks back at ${best((e) => looksBack(p.german, e))}.`,
  },
  {
    heading: "Every word is a choice",
    text: `The network gives every word it knows a chance. A German cat is “sie” (she), a house is “es” (it). It picked “sie”, so it meant the cat. It isn't always right: in ${attention.tried} sentences like this one, we saw it choose correctly ${attention.right} times.`,
    tag: translator.label,
    z: -56,
    wide: 6.6,
    tall: 5,
    rows: germanRow,
  },
];
const walk: Walk = {
  home: "/#transformer",
  start: { word: english.indexOf("it"), layer: 5, head: 0, german: german.indexOf("sie") },
  about: recorded(translator.source, "Attention Is All You Need", "https://arxiv.org/abs/1706.03762", "attention-is-all-you-need"),
  tap: (i, z): Pick => (z === -16 ? { word: i } : { german: i }),
  panels: (p) => [...steady(), ...attended(p.word), ...written(p.german), ...choice(p.german)],
  arcs: (p) => [
    ...MAYBE.map((m): Arc => ({ from: [...PAGE(IT), -0.02], to: [...PAGE(m), -0.02], lift: 0, weight: 0.4 })),
    ...web((a, b) => looks(p.layer, p.head, a, b), ASKS, ASKED, p.word, E, -16),
    ...web(looksBack, SAYS, READS, p.german, G, -47),
  ],
  stops: () => STOPS,
};
export default walk;
