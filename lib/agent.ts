/** A small agent in a small world. It follows rules we wrote, so each part can be taken away and the effect counted. */
export const SIZE = 11,
  LIMIT = 150;
export type Parts = { memory: boolean; planning: boolean; tool: boolean };
export type World = { wall: boolean[]; start: number; key: number; door: number };
type Moment = {
  at: number;
  hasKey: boolean;
  done: boolean;
  steps: number;
  sees: Set<number>;
  knows: Set<number>;
  path: number[];
  /** What it is doing, in words. */ thought: string;
};

const near = (i: number) => {
  const x = i % SIZE,
    out: number[] = [];
  if (x) out.push(i - 1);
  if (x < SIZE - 1) out.push(i + 1);
  if (i >= SIZE) out.push(i - SIZE);
  if (i < SIZE * (SIZE - 1)) out.push(i + SIZE);
  return out;
};
export const apart = (a: number, b: number) => Math.abs((a % SIZE) - (b % SIZE)) + Math.abs(((a / SIZE) | 0) - ((b / SIZE) | 0));
/** Shortest walk from `from` to the first place that counts, over open floor. Leaves out the starting place. */
function route(from: number, open: (i: number) => boolean, ends: (i: number) => boolean, turnBy = 0) {
  const before = new Map([[from, -1]]),
    line = [from];
  for (const i of line) {
    if (i !== from && ends(i)) {
      const path: number[] = [];
      for (let p = i; p !== from; p = before.get(p)!) path.unshift(p);
      return path;
    }
    const next = near(i);
    for (let k = 0; k < next.length; k++) {
      const n = next[(k + turnBy) % next.length];
      if (!before.has(n) && open(n)) {
        before.set(n, i);
        line.push(n);
      }
    }
  }
  return [];
}
export const solvable = (w: World) =>
  !w.wall[w.start] &&
  !w.wall[w.key] &&
  !w.wall[w.door] &&
  [w.key, w.door].every(
    (end) =>
      route(
        w.start,
        (i) => !w.wall[i],
        (i) => i === end,
      ).length > 0,
  );
/** Four rooms with gaps between them, and a few loose blocks. */
export function build(rnd: () => number): World {
  for (;;) {
    const m = (SIZE / 2) | 0,
      gaps = [0, 1, 2, 3].map((k) => (k % 2 ? m + 1 : 0) + Math.floor(rnd() * m));
    const wall = Array.from({ length: SIZE * SIZE }, (_, i) => {
      const x = i % SIZE,
        y = (i / SIZE) | 0;
      return (x === m && y !== gaps[0] && y !== gaps[1]) || (y === m && x !== gaps[2] && x !== gaps[3]) || rnd() < 0.07;
    });
    const place = () => Math.floor(rnd() * SIZE * SIZE),
      w = { wall, start: place(), key: place(), door: place() };
    if (apart(w.start, w.key) > 7 && apart(w.key, w.door) > 7 && solvable(w)) return w;
  }
}
/** Everything within three steps that no wall hides. */
function look(w: World, at: number) {
  const out = new Set<number>(),
    ax = at % SIZE,
    ay = (at / SIZE) | 0;
  for (let i = 0; i < SIZE * SIZE; i++) {
    const dx = (i % SIZE) - ax,
      dy = ((i / SIZE) | 0) - ay,
      n = Math.max(Math.abs(dx), Math.abs(dy));
    if (Math.hypot(dx, dy) > 3.2) continue;
    let clear = true;
    for (let k = 1; k < n; k++) if (w.wall[Math.round(ay + (dy * k) / n) * SIZE + Math.round(ax + (dx * k) / n)]) clear = false;
    if (clear) out.add(i);
  }
  return out;
}
export const begin = (w: World): Moment => {
  const sees = look(w, w.start);
  return {
    at: w.start,
    hasKey: false,
    done: false,
    steps: 0,
    sees,
    knows: new Set(sees),
    path: [],
    thought: "I need the key, then the door.",
  };
};
/** One turn: look, remember, think, act. */
export function turn(w: World, m: Moment, parts: Parts, rnd: () => number): Moment {
  if (m.done) return m;
  const sees = look(w, m.at),
    knows = parts.memory ? new Set([...m.knows, ...sees]) : sees,
    goal = m.hasKey ? w.door : w.key,
    name = m.hasKey ? "door" : "key",
    open = (i: number) => knows.has(i) && !w.wall[i];
  let path: number[] = [],
    thought: string;
  if (parts.planning) {
    const edge = (i: number) => near(i).some((n) => !knows.has(n));
    if (knows.has(goal) && (path = route(m.at, open, (i) => i === goal)).length)
      thought = sees.has(goal) ? `I can see the ${name}. Going straight there.` : `I remember where the ${name} is.`;
    else if (parts.tool) {
      // The radar says which way to go, so try the edge of the known map that lies closest to it.
      const edges = [...knows].filter((i) => i !== m.at && open(i) && edge(i)).sort((a, b) => apart(a, goal) - apart(b, goal));
      for (const e of edges) if ((path = route(m.at, open, (i) => i === e)).length) break;
      thought = `The radar points towards the ${name}. Heading that way.`;
    } else {
      path = route(m.at, open, edge, parts.memory ? 0 : Math.floor(rnd() * 4));
      thought = `No ${name} yet. Trying the nearest place I haven't seen.`;
    }
  } else {
    // Without a plan it only judges the next step.
    const steps = near(m.at).filter((i) => !w.wall[i]),
      toward = sees.has(goal) || parts.tool;
    path = [toward && rnd() > 0.2 ? steps.sort((a, b) => apart(a, goal) - apart(b, goal))[0] : steps[Math.floor(rnd() * steps.length)]];
    thought = toward ? `Stepping towards the ${name}, without checking for walls.` : "No plan, so I pick a step at random.";
  }
  if (!path.length) {
    const steps = near(m.at).filter((i) => !w.wall[i]);
    path = steps.length ? [steps[Math.floor(rnd() * steps.length)]] : [];
    thought = "Nothing new in reach, so I wander.";
  }
  const at = path[0] ?? m.at,
    hasKey = m.hasKey || at === w.key,
    done = hasKey && at === w.door && m.hasKey;
  const now = look(w, at);
  return {
    at,
    hasKey,
    done,
    steps: m.steps + 1,
    sees: now,
    knows: parts.memory ? new Set([...knows, ...now]) : now,
    path: path.slice(1),
    thought: done ? "The door is open. Done." : hasKey && !m.hasKey ? "Got the key. Now the door." : thought,
  };
}
/** How often it gets out in time over many worlds, and how many turns the successes took. */
export function trial(parts: Parts, rnd: () => number, worlds = 100) {
  let won = 0,
    steps = 0;
  for (let i = 0; i < worlds; i++) {
    const w = build(rnd);
    let m = begin(w);
    while (!m.done && m.steps < LIMIT) m = turn(w, m, parts, rnd);
    if (m.done) {
      won++;
      steps += m.steps;
    }
  }
  return { won: won / worlds, steps: won ? Math.round(steps / won) : 0 };
}
