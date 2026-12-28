import resnet from "../data/inside-resnet.json";
import { cat } from "./cat";
import { type Arc, bytes, canvas, DARK, memo, odds, type Panel, recorded, type Stop, text, tiles, type Walk } from "./scene";

const own = resnet.label,
  [answer, was, now] = resnet.right as [string, number, number];
const STAGE = [
  { from: 1, n: 3, z: -30, size: 4 },
  { from: 4, n: 4, z: -40, size: 3.6 },
  { from: 8, n: 6, z: -51, size: 3.2 },
  { from: 14, n: 3, z: -65, size: 2.8 },
];
const STEP = 1.5,
  GUESS = -74,
  BACK = -82,
  AFTER = -90;
const S = 224,
  photo = memo(() => {
    const p = new Uint8Array(S * S);
    for (let i = 0; i < S * S; i++) p[i] = 127.5 * (1 + cat((((i % S) + 0.5) / S) * 2 - 1, 1 - ((Math.floor(i / S) + 0.5) / S) * 2));
    return tiles(p, S, S, 1, 1, 2, 0, true);
  });

/** The error on its way back, from the last layer (0) to the picture (5). */
const SPOTS = [
  "Every spot gets an equal share.",
  "A patch around the whiskers stands out.",
  "Now it follows the shape of the face.",
  "It narrows to a few spots near the nose.",
  "The nose and the ends of the whiskers.",
  "It has reached the picture, which has nothing to change.",
];
const LAYER = resnet.error.map((e) => (e.sheet === null ? "Picture" : e.sheet * 2 + 1)),
  LINE = -2.75,
  spot = (i: number) => 3.35 - i * 1.6;
const maps = memo(() =>
  resnet.error.map((e) =>
    tiles(
      bytes(e.map).map((v) => 255 * (v / 255) ** 0.7),
      e.side,
      e.side,
      1,
      1,
      Math.ceil(224 / e.side),
    ),
  ),
);
const plain = (colour: string) => {
  const c = canvas(4, 4),
    x = c.getContext("2d")!;
  x.fillStyle = colour;
  x.fillRect(0, 0, 4, 4);
  return c;
};
const around = memo((): Panel[] => [
  { canvas: photo(), x: -2.45, y: 1.15, z: BACK, w: 4.5, h: 4.5 },
  text([answer], 0.5, { x: 4.85, y: LINE, z: BACK }, { box: true, lit: true }),
  ...LAYER.map((l, i) => text([`${l}`], 0.4, { x: spot(i), y: LINE - 0.98, z: BACK }, { faint: true })),
  text(["Layer"], 0.4, { x: 4.85, y: LINE - 0.98, z: BACK }, { faint: true }),
]);
const plates = memo(() => ({ empty: tiles([0], 1, 1, 1, 1, 4), edge: plain(DARK) }));
const returned = (at: number): Panel[] => [
  { canvas: maps()[at], x: 2.45, y: 1.15, z: BACK, w: 4.5, h: 4.5 },
  { canvas: plates().edge, x: spot(at), y: LINE, z: BACK - 0.02, w: 1.42, h: 1.42 },
  // Empty until the error gets there.
  ...LAYER.map((_, i): Panel => ({
    canvas: i <= at ? maps()[i] : plates().empty,
    x: spot(i),
    y: LINE,
    z: BACK,
    w: 1.3,
    h: 1.3,
    word: i,
    top: true,
  })),
];
const network = memo((): Panel[] => {
  const sheet = (i: number, z: number, size: number): Panel => {
    const { side, maps } = resnet.sheets[i];
    return { canvas: tiles(bytes(maps), side, side, 3, 9, Math.ceil(168 / side)), x: 0, y: 0, z, w: size, h: size };
  };
  const b = resnet.block,
    one = (map: string, x: number, z: number, size: number, y = 0): Panel => ({
      canvas: tiles(bytes(map), 56, 56, 1, 1, 6),
      x,
      y,
      z,
      w: size,
      h: size,
    });
  const sign = (s: string, x: number, z: number, y = 0) => text([s], 1.1, { x, y, z }, { serif: true }),
    under = (s: string, x: number, z: number, y = -1.95) => text([s], 0.34, { x, y, z }, { faint: true });
  return [
    { canvas: photo(), x: 0, y: 0, z: 0, w: 4, h: 4 },
    sheet(0, -8, 4.4),
    one(b.before, -2.1, -15, 3.4),
    one(b.after, 2.1, -15, 3.4),
    under("before", -2.1, -15),
    under("after", 2.1, -15),
    /* Laid out like a sum on paper. */ one(b.came, -3.9, -22, 3.5, 2.25),
    one(b.change, -3.9, -22, 3.5, -1.85),
    one(b.sum, 3.1, -22, 7.6, 0.2),
    sign("+", -6.3, -22, -1.85),
    sign("=", -1.45, -22, 0.2),
    under("what came in", -3.9, -22, 0.2),
    under("the change", -3.9, -22, -3.95),
    under("what goes on", 3.1, -22, -3.95),
    ...STAGE.flatMap(({ from, n, z, size }) => Array.from({ length: n }, (_, k) => sheet(from + k, z - k * STEP, size))),
    ...odds(resnet.before as [string, number][], GUESS, "What is in the picture?"),
    ...around(),
    ...odds(resnet.after as [string, number][], AFTER, "After one correction"),
  ];
});
const cells = (i: number) => `${resnet.sheets[i].side} × ${resnet.sheets[i].side}`,
  first = resnet.before[0] as [string, number];
const STOPS: Stop[] = [
  {
    heading: "A cat walks in",
    text: "To the network, this picture is only a grid of numbers: how bright each of 224 × 224 dots is. Follow it through a real, trained network with 34 layers.",
    tag: "Our own picture",
    z: 0,
    wide: 5,
    tall: 4.6,
  },
  {
    heading: "The first layer finds edges",
    text: `It slides ${resnet.sheets[0].channels} small detectors over the picture. Here are nine of their results. Each responds, in dark ink, to something simple: a whisker, an ear's edge, a bright spot.`,
    tag: own,
    z: -8,
    wide: 5,
    tall: 5,
  },
  {
    heading: "Then a filter: the activation",
    text: `Grey is zero, dark is positive, pale is negative. The activation keeps the positive signals and sets the rest to zero. Here it cleared ${resnet.block.dropped.toFixed(0)}% of the picture.`,
    tag: own,
    z: -15,
    wide: 8,
    tall: 5,
  },
  {
    heading: "The shortcut adds the original back",
    text: "This is the paper's idea. Two layers work out only a change. The shortcut carries the input around them, and the two are added together, so nothing useful gets lost.",
    tag: own,
    z: -22,
    wide: 11.6,
    tall: 4.4,
  },
  {
    heading: "Early layers still see a cat",
    text: `Three blocks, each with a shortcut arching over it. At ${cells(1)} dots you can still make out ears, eyes and stripes.`,
    tag: own,
    z: -30,
    wide: 6.5,
    tall: 5.6,
    side: 0.55,
    deep: 5,
  },
  {
    heading: "The picture shrinks, the ideas grow",
    text: `Now ${cells(4)} dots, but ${resnet.sheets[4].channels} detectors instead of ${resnet.sheets[1].channels}. The network trades detail for more kinds of patterns.`,
    tag: own,
    z: -40,
    wide: 6.5,
    tall: 5.4,
    side: -0.55,
    deep: 6,
  },
  {
    heading: "Only fragments are left",
    text: `${cells(8)} dots and ${resnet.sheets[8].channels} detectors, over six blocks. Some seem to react to the ears or the eyes. What each one means is not something we can simply read off.`,
    tag: own,
    z: -51,
    wide: 6.5,
    tall: 5.2,
    side: 0.55,
    deep: 9,
  },
  {
    heading: "A summary only a network could love",
    text: `The last sheets are ${cells(16)} dots, with ${resnet.sheets[16].channels} detectors. The cat is gone from view. What remains is a list of clues for naming it.`,
    tag: own,
    z: -65,
    wide: 6,
    tall: 4.8,
    side: -0.55,
    deep: 5,
  },
  {
    heading: `Its best guess: ${first[0]}`,
    text: `It's wrong. It learned from photos and has never seen a cat drawn like ours, so it is only ${first[1].toFixed(0)}% sure. It gives “${answer}” just ${was}%.`,
    tag: own,
    z: GUESS,
    wide: 6.4,
    tall: 5.4,
  },
  {
    heading: "Learning runs backwards",
    text: `We tell it the answer: ${answer}. The error travels from the last layer back to the picture. Dark spots are where a change would help most. On the way, all ${(resnet.weights / 1e6).toFixed(1)} million numbers get a small nudge.`,
    tag: "Our own run, one step of plain gradient descent. Each map has its own scale",
    z: BACK,
    wide: 10.4,
    tall: 7.4,
    back: true,
    play: { from: { error: 0 }, next: (p) => (p.error < LAYER.length - 1 ? { error: p.error + 1 } : undefined) },
    rows: (p) => [{ name: "Layer", items: LAYER, at: p.error, pick: (error) => ({ error }) }],
    result: (p) => {
      const n = resnet.error[p.error].sheet;
      return `${SPOTS[p.error]}${n === null ? "" : ` ${n ? "This block's" : "This layer's"} numbers moved ${(resnet.moved[n] * 100).toFixed(1)}%.`}`;
    },
  },
  {
    heading: `One correction later: ${resnet.after[0][0]}`,
    text: `Shown the same picture again, it goes from ${was}% to ${now.toFixed(0)}%. Real training makes hundreds of thousands of these steps on many photos, so it learns cats in general and not just this one.`,
    tag: own,
    z: AFTER,
    wide: 6.4,
    tall: 5.4,
  },
];
// Shortcuts: one over each block in a stage.
const shortcuts = memo(() =>
  STAGE.flatMap(({ n, z, size }) =>
    Array.from({ length: n }, (_, k): Arc => ({
      from: [0, size / 2, z - k * STEP + 0.7],
      to: [0, size / 2, z - k * STEP - 0.7],
      lift: 0.9,
      weight: 0.5,
    })),
  ),
);
// From the answer to the last layer, and on towards the picture.
const hops = memo(() =>
  LAYER.map((_, i): Arc => ({
    from: [i ? spot(i - 1) : 4.85, LINE + (i ? 0.68 : 0.36), BACK],
    to: [spot(i), LINE + 0.68, BACK],
    lift: 0.34,
    weight: 0.3,
  })),
);
const walk: Walk = {
  home: "/#resnet",
  start: { error: LAYER.length - 1 },
  about: recorded(
    resnet.source,
    "Deep Residual Learning for Image Recognition",
    "https://arxiv.org/abs/1512.03385",
    "deep-residual-learning",
  ),
  panels: (p) => [...network(), ...returned(p.error)],
  tap: (error) => ({ error }),
  arcs: (p) => [...shortcuts(), ...hops().slice(0, p.error + 1)],
  stops: () => STOPS,
};
export default walk;
