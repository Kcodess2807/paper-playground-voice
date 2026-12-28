import data from "../data/inside-graph.json";
import { type Arc, BLANK, bytes, canvas, DARK, GREY, INK, LIGHT, memo, MID, type Panel, type Stop, text, tiles, type Walk } from "./scene";

const { club, cora, label: own } = data,
  N = club.at.length,
  ROW = "Zachary's karate club study, 1977";
const TOLD = [0, N - 1],
  ASKED = N - TOLD.length;
const friends = club.at.map((_, i) => club.links.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : [])));
/** How loudly one person hears another: the paper's rule, which counts each person as their own friend too. */
const loud = (a: number, b: number) => 1 / Math.sqrt((friends[a].length + 1) * (friends[b].length + 1));
/** Everyone within reach after each layer, starting with only the person. */
export const reach = (person: number, layers: number) => {
  let all = new Set([person]);
  for (let l = 0; l < layers; l++) all = new Set([...all].flatMap((i) => [i, ...friends[i]]));
  return all;
};
const x = (i: number) => club.at[i][0] * 4.3,
  y = (i: number) => club.at[i][1] * 3.7;
const HEAR = -20,
  STACK = -30,
  FLOOR = 5.5,
  LEARN = -54,
  INSIDE = -64,
  CORA = -74,
  DEEP = -84;

/** A numbered person. `fill` runs from pale (0) to dark (1). */
function person(i: number, z: number, fill: number, look: { ring?: boolean; tap?: boolean; size?: number } = {}): Panel {
  const S = 112,
    c = canvas(S, S),
    ctx = c.getContext("2d")!,
    grey = BLANK.map((v, k) => v + (INK[k] - v) * fill);
  if (look.ring) {
    ctx.strokeStyle = DARK;
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 9]);
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, 52, 0, 7);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = `rgb(${grey})`;
  ctx.strokeStyle = GREY;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, 40, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = fill > 0.55 ? LIGHT : DARK;
  ctx.font = '600 40px "Instrument Sans Variable", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(`${i + 1}`, S / 2, S / 2 + 3);
  const size = look.size ?? 0.98;
  return { canvas: c, x: x(i), y: y(i), z, w: size, h: size, word: look.tap ? i : undefined, top: true };
}
/** Someone out of reach: a small dot, so the people in reach stand out. */
const dot = memo(() => {
  const c = canvas(32, 32),
    ctx = c.getContext("2d")!;
  ctx.fillStyle = MID;
  ctx.beginPath();
  ctx.arc(16, 16, 14, 0, 7);
  ctx.fill();
  return c;
});
const everyone = (z: number, fill: (i: number) => number, look: (i: number) => Parameters<typeof person>[3] = () => ({})) =>
  club.at.map((_, i) => person(i, z, fill(i), look(i)));
const ties = (z: number, weight = () => 0.07) =>
  club.links.map(([a, b]): Arc => ({ from: [x(a), y(a), z - 0.05], to: [x(b), y(b), z - 0.05], lift: 0, weight: weight() }));

/** Every Cora paper as a dot: dark if the network names its topic correctly, pale if not. */
function papers(map: { at: string; right: string }, z: number, topics: boolean): Panel[] {
  const at = bytes(map.at),
    right = bytes(map.right),
    S = 1200,
    c = canvas(S, S),
    ctx = c.getContext("2d")!,
    place = (v: number) => 30 + (v / 255) * (S - 60);
  for (const pass of [0, 255])
    for (let i = 0; i < right.length; i++)
      if (right[i] === pass) {
        ctx.fillStyle = pass ? DARK : MID;
        ctx.beginPath();
        ctx.arc(place(at[i * 2]), place(at[i * 2 + 1]), pass ? 5 : 4.5, 0, 7);
        ctx.fill();
      }
  const W = 7.4,
    spots = cora.topics
      .map((t, i) => ({ t, x: (cora.centre[i][0] - 0.5) * W * 0.95, y: (0.5 - cora.centre[i][1]) * W * 0.95 }))
      .sort((a, b) => b.y - a.y);
  // Names that would touch are moved down to the next free line.
  spots.forEach((s, i) => {
    for (const o of spots.slice(0, i)) if (Math.abs(o.x - s.x) < 3 && o.y - s.y < 0.6) s.y = o.y - 0.6;
  });
  const names = spots.map((s) => ({ ...text([s.t], 0.34, { x: s.x, y: s.y, z: z + 0.02 }, { box: true }), top: true }));
  return [{ canvas: c, x: 0, y: 0, z, w: W, h: W }, ...(topics ? names : [])];
}
const steady = memo((): Panel[] => [
  ...everyone(0, () => 0.3),
  ...everyone(
    -10,
    (i) => (i === TOLD[0] ? 1 : i === TOLD[1] ? 0 : 0.36),
    (i) => ({ size: TOLD.includes(i) ? 1.5 : 0.8 }),
  ),
]);
const hearing = (p: number) =>
  everyone(
    HEAR,
    (i) => (i === p ? 1 : friends[p].includes(i) ? 0.62 : 0.02),
    () => ({ tap: true }),
  );
const stacked = (p: number) =>
  [0, 1, 2].flatMap((hops, floor) => {
    const lit = reach(p, hops);
    const z = STACK - floor * FLOOR;
    return club.at.map((_, i): Panel =>
      lit.has(i) ? person(i, z, i === p ? 1 : 0.62, { size: 1.25 }) : { canvas: dot(), x: x(i), y: y(i), z, w: 0.22, h: 0.22 },
    );
  });
const sure = club.sure.map(bytes);
const wrong = (round: number) => club.side.flatMap((s, i) => (!TOLD.includes(i) && +(sure[round][i] > 127) !== s ? [i] : []));
const learned = (round: number) => {
  const missed = wrong(round);
  return everyone(
    LEARN,
    (i) => 1 - sure[round][i] / 255,
    (i) => ({ ring: missed.includes(i) }),
  );
};
const inside = (after: number) => {
  const v = bytes(after ? club.end : club.start);
  return club.at.map((_, i): Panel => ({
    canvas: tiles(v, 4, 4, 1, 1, 14, i * 16),
    x: x(i),
    y: y(i),
    z: INSIDE,
    w: 0.86,
    h: 0.86,
    top: true,
  }));
};
const PEOPLE = [0, 8, 11, 16, 24, 33],
  who = (i: number) => (i === TOLD[0] ? "Person 1, the instructor," : i === TOLD[1] ? "Person 34, the president," : `Person ${i + 1}`);
const people = (at: number) => [
  { name: "Person", items: PEOPLE.map((i) => i + 1), at: PEOPLE.indexOf(at), pick: (i: number) => ({ person: PEOPLE[i] }) },
];
const two = cora.depths[1];
const STOPS: Stop[] = [
  {
    heading: "A karate club walks in",
    text: `These are ${N} real people. A line joins two who were friends outside class. No names, no ages: all the network will ever see is who knows whom.`,
    tag: ROW,
    z: 0,
    wide: 9.8,
    tall: 8.6,
  },
  {
    heading: "Then the club splits",
    text: "The instructor and the president fell out, and everyone had to pick a side. We tell the network only two: person 1 is with the instructor, person 34 with the president. Can it work out the rest?",
    tag: ROW,
    z: -10,
    wide: 9.8,
    tall: 8.6,
  },
  {
    heading: "Everyone listens to their friends",
    text: "One layer is one round of listening: each person mixes their own numbers with their friends'. Thicker lines are heard more. A friend with many friends counts for less. Tap anyone.",
    tag: "Calculated with the paper's rule",
    z: HEAR,
    wide: 9.8,
    tall: 8.6,
    rows: (p) => people(p.person),
    result: (p) => `${who(p.person)} hears from ${friends[p.person].length} ${friends[p.person].length === 1 ? "friend" : "friends"}.`,
  },
  {
    heading: "Do it twice: friends of friends",
    text: "Two layers, so two rounds. By the second, your friends have already heard from theirs, and that news reaches you too. Follow the lines from one person at the front to everyone at the back.",
    tag: "Calculated with the paper's rule",
    z: STACK,
    wide: 17.5,
    tall: 10,
    side: 0.85,
    tilt: 0.2,
    deep: FLOOR * 2 + 0.5,
    ahead: FLOOR,
    rows: (p) => people(p.person),
    result: (p) => `${who(p.person)} now hears from ${reach(p.person, 2).size - 1} of the other ${N - 1}.`,
  },
  {
    heading: "Learning who sides with whom",
    text: `Dark means the instructor's side, pale the president's, grey unsure. A dashed ring marks a wrong guess. The two known answers spread along the friendships.`,
    tag: own,
    z: LEARN,
    wide: 9.8,
    tall: 8.6,
    rows: (p) => [{ name: "Rounds of practice", items: club.rounds, at: p.round, pick: (round) => ({ round }) }],
    result: (p) => {
      const m = wrong(p.round);
      return `${ASKED - m.length} of the ${ASKED} it wasn't told are right${m.length === 1 ? `. It misses person ${m[0] + 1}` : ""}.`;
    },
  },
  {
    heading: "What it wrote about each person",
    text: `Inside, every person is ${club.width} numbers, drawn here as ${club.width} squares. Before practice they are random mixes. After it, people on the same side carry much the same pattern.`,
    tag: own,
    z: INSIDE,
    wide: 9.8,
    tall: 8.6,
    rows: (p) => [{ name: "Show", items: ["Before practice", "After practice"], at: p.after, pick: (after) => ({ after }) }],
  },
  {
    heading: `Now ${cora.papers.toLocaleString("en-GB")} research papers`,
    text: `The paper's own test. Each dot is a research paper, linked to those it cites. The network is told the topic of just ${cora.told}. Dark dots are papers it gets right, and papers it finds alike sit together.`,
    tag: own,
    z: CORA,
    wide: 8.4,
    tall: 8.2,
    rows: (p) => [{ name: "Show", items: ["Before practice", "After practice"], at: p.trained, pick: (trained) => ({ trained }) }],
    result: (p) =>
      p.trained
        ? `${two.shown.toFixed(0)}% right. Over ${cora.splits} tries we averaged ${two.score}%; the paper reports 80.1%.`
        : `${cora.start.shown.toFixed(0)}% right. With ${cora.topics.length} topics, it is guessing.`,
  },
  {
    heading: "More layers is not better",
    text: "Keep listening and you hear from everybody, so everyone starts to sound the same. The paper did best with two or three layers. Try more and watch the topics melt together.",
    tag: own,
    z: DEEP,
    wide: 8.4,
    tall: 8.2,
    rows: (p) => [{ name: "Layers", items: cora.depths.map((d) => d.layers), at: p.depth, pick: (depth) => ({ depth }) }],
    result: (p) => {
      const d = cora.depths[p.depth];
      return `${d.layers} ${d.layers === 1 ? "layer" : "layers"}: ${d.score}% right on average over ${cora.splits} tries.`;
    },
  },
];
const each = <T>(make: (i: number) => T) => {
  const made: Record<number, T> = {};
  return (i: number) => (made[i] ??= make(i));
};
const heard = each(hearing),
  floors = each(stacked),
  guesses = each(learned),
  notes = each(inside),
  sorted = each((t) => papers(t ? two : cora.start, CORA, !!t)),
  depths = each((d) => papers(cora.depths[d], DEEP, false));
const fixed = memo(() => [...ties(0), ...ties(-10), ...ties(LEARN), ...ties(INSIDE)]);
const walk: Walk = {
  home: "/#graph",
  start: { person: 11, round: 0, after: 1, trained: 1, depth: 1 },
  stops: () => STOPS,
  about: {
    text: `Recorded from ${data.source}. The club's two sides are the ones people really joined. Positions are ours, chosen to be easy to read. Our settings follow`,
    study: "graph-networks",
    paper: "Semi-Supervised Classification with Graph Convolutional Networks",
    url: "https://arxiv.org/abs/1609.02907",
  },
  tap: (person) => ({ person }),
  panels: (p) => [
    ...steady(),
    ...heard(p.person),
    ...floors(p.person),
    ...guesses(p.round),
    ...notes(p.after),
    ...sorted(p.trained),
    ...depths(p.depth),
  ],
  arcs: (p) => {
    const me = p.person,
      line = (a: number, b: number, from: number, to: number, weight: number): Arc => ({
        from: [x(a), y(a), from],
        to: [x(b), y(b), to],
        lift: 0,
        weight,
      });
    return [
      ...fixed(),
      ...ties(HEAR, () => 0.01),
      ...friends[me].map((f) => line(me, f, HEAR - 0.03, HEAR - 0.03, loud(me, f) * 2)),
      ...[me, ...friends[me]].flatMap((f) => [
        line(me, f, STACK, STACK - FLOOR, 0.3),
        ...[f, ...friends[f]].map((g) => line(f, g, STACK - FLOOR, STACK - FLOOR * 2, 0.12)),
      ]),
    ];
  },
};
export default walk;
