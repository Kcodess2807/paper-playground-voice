import data from "../data/inside-diffusion.json";
import { cat } from "./cat";
import { type Arc, bytes, memo, type Panel, type Stop, text, tiles, type Walk } from "./scene";

const { side: S, levels, sheets, path, label: own } = data,
  ASK = 2,
  asked = levels[ASK];
const picture = (maps: ArrayLike<number>, x: number, z: number, size: number, y = 0): Panel => ({
  canvas: tiles(maps, S, S, 1, 1, 3, 0, true),
  x,
  y,
  z,
  w: size,
  h: size,
});
const under = (s: string, x: number, z: number, y: number) => text([s], 0.36, { x, y, z }, { faint: true });
const NET = -30,
  STEP = 1.7,
  ONE = -60,
  WALK = -70,
  NEW = -80;
const size = (i: number) => 1.5 + (2.9 * (Math.log2(sheets[i].real) - 3)) / 5;
const ours = memo(() => {
  const n = 256,
    p = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) p[i] = 127.5 * (1 + cat((((i % n) + 0.5) / n) * 2 - 1, 1 - ((Math.floor(i / n) + 0.5) / n) * 2));
  return tiles(p, n, n, 1, 1, 2, 0, true);
});
const steady = memo((): Panel[] => [
  { canvas: ours(), x: 0, y: 0, z: 0, w: 4, h: 4 },
  ...[null, ...levels].flatMap((l, i): Panel[] => {
    const x = ((i % 3) - 1) * 3.9,
      y = i < 3 ? 2.3 : -2;
    return [
      l ? picture(bytes(l.noisy), x, -10, 3.6, y) : { canvas: ours(), x, y, z: -10, w: 3.6, h: 3.6 },
      under(l ? `Step ${l.step}` : "Before", x, -10, y - 2.08),
    ];
  }),
  picture(bytes(asked.noisy), -2.2, -20, 7.6, 0.2),
  picture(bytes(data.added), 3.95, -20, 3.5, 2.25),
  picture(bytes(data.thought), 3.95, -20, 3.5, -1.85),
  under("what it is given", -2.2, -20, -3.95),
  under("the noise we added", 3.95, -20, 0.2),
  under("the noise it guessed", 3.95, -20, -3.95),
  ...sheets.map((s, i): Panel => ({
    canvas: tiles(bytes(s.maps), s.side, s.side, 2, 4, Math.ceil(192 / s.side)),
    x: 0,
    y: 0,
    z: NET - i * STEP,
    w: size(i),
    h: size(i),
  })),
  ...path.flatMap((p, i) => {
    const x = ((i % 4) - 1.5) * 2.9,
      y = i < 4 ? 1.75 : -1.6;
    return [
      picture(bytes(p.maps), x, WALK, 2.6, y),
      under(i ? `${p.step ? p.step.toLocaleString("en-GB") : "No"} steps left` : "Pure noise", x, WALK, y - 1.55),
    ];
  }),
  ...data.tries.map((t, i) => picture(bytes(t), (i % 2 ? 1 : -1) * 1.85, NEW, 3.5, i < 2 ? 1.85 : -1.85)),
]);
const once = levels.map((l) =>
  memo((): Panel[] => [
    picture(bytes(l.noisy), -2.2, ONE, 3.8),
    picture(bytes(l.guess), 2.2, ONE, 3.8),
    under(`Step ${l.step}`, -2.2, ONE, -2.2),
    under("its guess, in one go", 2.2, ONE, -2.2),
  ]),
);
const STOPS: Stop[] = [
  {
    heading: "A cat walks in",
    text: "This is our own drawing. We are about to ruin it with random noise, then ask a real trained network to undo the damage.",
    tag: "Our own picture",
    z: 0,
    wide: 5,
    tall: 4.6,
  },
  {
    heading: "Noise is poured over it",
    text: `The paper adds a little noise 1,000 times. By step ${asked.step} the cat is nearly buried, and by step ${levels[4].step} only ${levels[4].kept.toFixed(0)}% of each dot's original value is left.`,
    tag: "Calculated from the paper's noise schedule",
    z: -10,
    wide: 15,
    tall: 5,
  },
  {
    heading: "One question: what was added?",
    text: `That is all the network ever learns. It gets the ruined picture and must point out the noise. Here its guess matches the real noise with a correlation of ${(asked.match / 100).toFixed(3)}, where 1 is perfect.`,
    tag: own,
    z: -20,
    wide: 12.6,
    tall: 5.2,
  },
  {
    heading: "Inside: shrink, think, grow back",
    text: `The picture is squeezed down to ${Math.min(...sheets.map((s) => s.real))} × ${Math.min(...sheets.map((s) => s.real))} dots to grasp the whole, then grown back to full size. The arches carry fine detail straight across. This shape is called a U-Net.`,
    tag: own,
    z: NET,
    wide: 17.5,
    tall: 7.4,
    side: 0.75,
    tilt: 0.16,
    deep: 22,
    ahead: 5.5,
  },
  {
    heading: "Take the noise away",
    text: "Subtract the noise it guessed and a picture appears. Try more noise: the guess goes soft, because less of the cat is left to see.",
    tag: own,
    z: ONE,
    wide: 9,
    tall: 5.6,
    rows: (p) => [{ name: "Noise step", items: levels.map((l) => l.step), at: p.level, pick: (level) => ({ level }) }],
    result: (p) => `At step ${levels[p.level].step}, each dot keeps ${levels[p.level].kept.toFixed(0)}% of its original value.`,
  },
  {
    heading: "So it takes small steps",
    text: "One big guess is blurry. The paper's trick is to remove a little noise, look again, and repeat 1,000 times. This time we start from pure noise, with no cat in it at all. Watch a kitten appear.",
    tag: own,
    z: WALK,
    wide: 12.4,
    tall: 7.4,
  },
  {
    heading: "New cats, made from noise",
    text: `Nobody drew these. The ${(data.weights / 1e6).toFixed(0)} million numbers inside were set by practising on photos of cats. We ran it ${data.ran} times and picked four. Of the rest, one carried a stock photo watermark and one closely resembled a famous internet cat, so these models can repeat what they practised on.`,
    tag: own,
    z: NEW,
    wide: 8.4,
    tall: 8.2,
  },
];
const walk: Walk = {
  home: "/#diffusion",
  start: { level: ASK },
  stops: () => STOPS,
  about: {
    text: `Recorded from ${data.source}. The model works in colour; we show brightness only, at half size. The model comes from`,
    paper: "Denoising Diffusion Probabilistic Models",
    url: "https://arxiv.org/abs/2006.11239",
  },
  panels: (p) => [...steady(), ...once[p.level]()],
  // Detail skips from each shrinking level to the growing level that mirrors it.
  arcs: memo(() =>
    Array.from({ length: 6 }, (_, i): Arc => ({
      from: [0, size(i) / 2, NET - i * STEP],
      to: [0, size(12 - i) / 2, NET - (12 - i) * STEP],
      lift: 0.7 + (6 - i) * 0.35,
      weight: 0.35,
    })),
  ),
};
export default walk;
