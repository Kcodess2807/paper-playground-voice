import { seeded } from "./tensor";

/** Small working systems. Nothing here learns: each follows the rule its paper describes, on a few machines you can switch off. */
type Rnd = () => number;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// ---------- Keys shared between servers ----------
export const KEYS = 120,
  SERVERS = 8,
  PLACES = [1, 32];
/** A number that is always the same for the same name, and looks random. */
const mix = (name: string) => {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
};
/** Which server holds each key. On the ring, every server takes `places` spots round a circle of numbers and a key belongs to the first spot after its own. The older rule divides the key's number by how many servers run and keeps the remainder. */
export function owners(up: readonly boolean[], ring: boolean, places: number): number[] {
  const live = up.flatMap((on, s) => (on ? [s] : []));
  if (!live.length) return range(KEYS).map(() => -1);
  if (!ring) return range(KEYS).map((k) => live[mix(`key ${k}`) % live.length]);
  const spots = live.flatMap((s) => range(places).map((i) => ({ at: mix(`server ${s} place ${i}`), s }))).sort((a, b) => a.at - b.at);
  return range(KEYS).map((k) => {
    const at = mix(`key ${k}`);
    return (spots.find((m) => m.at >= at) ?? spots[0]).s;
  });
}
/** The keys that are not where they were. */
export const moved = (a: readonly number[], b: readonly number[]) => a.flatMap((s, i) => (s !== b[i] ? [i] : []));
export const held = (own: readonly number[]) => {
  const n = new Array<number>(SERVERS).fill(0);
  for (const s of own) if (s >= 0) n[s]++;
  return n;
};

// ---------- Servers that agree on a leader ----------
export const PEERS = 5,
  APART = 2;
export type Peer = {
  up: boolean;
  round: number;
  /** The server it voted for or follows, or -1. */ backs: number;
  leads: boolean;
  wait: number;
};
/** Leader election as in Raft, without the log: a server that hears nothing for a while asks for votes, and needs more than half of all servers. */
export class Votes {
  peers: Peer[];
  agreed = 0;
  /** A cut leaves the first `APART` servers unable to hear the rest. */ cut = false;
  private rnd: Rnd;
  constructor(seed = 1) {
    this.rnd = seeded(seed);
    this.peers = range(PEERS).map(() => ({ up: true, round: 0, backs: -1, leads: false, wait: this.pause() }));
  }
  private pause() {
    return 8 + Math.floor(this.rnd() * 12);
  }
  hears(a: number, b: number) {
    return this.peers[a].up && this.peers[b].up && (!this.cut || a < APART === b < APART);
  }
  set(i: number, up: boolean) {
    const p = this.peers[i];
    if (p.up !== up) Object.assign(p, { up, leads: false, wait: this.pause() });
  }
  /** How many servers this one reaches, itself included. */
  reach(i: number) {
    return range(PEERS).filter((j) => j === i || this.hears(i, j)).length;
  }
  /** The leader that can still get things agreed, or -1. */
  get leader() {
    return this.peers.findIndex((p, i) => p.up && p.leads && this.reach(i) > PEERS / 2);
  }
  step() {
    this.peers.forEach((me, i) => {
      if (!me.up) return;
      if (me.leads) {
        // A leader keeps saying it is there. Hearing of a later round, it steps down.
        this.peers.forEach((you, j) => {
          if (j === i || !this.hears(i, j)) return;
          if (you.round > me.round) {
            Object.assign(me, { leads: false, round: you.round, backs: -1, wait: this.pause() });
            return;
          }
          if (me.leads) Object.assign(you, { round: me.round, backs: i, leads: false, wait: this.pause() });
        });
        if (me.leads && this.reach(i) > PEERS / 2) this.agreed++;
        return;
      }
      if (--me.wait > 0) return;
      // Nothing heard for too long: start a new round and ask for votes. Each server votes once a round.
      me.round++;
      me.backs = i;
      me.wait = this.pause();
      let votes = 1;
      this.peers.forEach((you, j) => {
        if (j !== i && this.hears(i, j) && you.round < me.round) {
          Object.assign(you, { round: me.round, backs: i, leads: false, wait: this.pause() });
          votes++;
        }
      });
      me.leads = votes > PEERS / 2;
    });
  }
}

// ---------- Visitors sent to one of several servers ----------
export const DESKS = 6,
  WAYS = ["At random", "Take turns", "Shorter of two", "Shortest line"],
  LAZY = 3;
export class Lines {
  /** For every server, when each waiting visitor arrived. */
  line: number[][] = range(DESKS).map(() => []);
  waits: number[] = [];
  t = 0;
  private turn = 0;
  private rnd: Rnd;
  constructor(
    public way: number,
    /** The first server works `LAZY` times slower. */ public slow: boolean,
    public rush = 1.1,
    seed = 1,
  ) {
    this.rnd = seeded(seed);
  }
  private pick() {
    const any = () => Math.floor(this.rnd() * DESKS),
      len = (d: number) => this.line[d].length;
    if (this.way === 0) return any();
    if (this.way === 1) return this.turn++ % DESKS;
    if (this.way === 2) {
      const a = any(),
        b = any();
      return len(a) <= len(b) ? a : b;
    }
    return range(DESKS).reduce((a, b) => (len(b) < len(a) ? b : a));
  }
  step() {
    this.t++;
    for (let i = 0; i < 4; i++) if (this.rnd() < this.rush / 4) this.line[this.pick()].push(this.t);
    this.line.forEach((l, d) => {
      if (l.length && this.rnd() < 1 / (this.slow && !d ? 4 * LAZY : 4)) {
        this.waits.push(this.t - l.shift()!);
        if (this.waits.length > 200) this.waits.shift();
      }
    });
  }
  /** The wait that this share of recent visitors stayed under. */
  wait(share: number) {
    const s = [...this.waits].sort((a, b) => a - b);
    return s.length ? s[Math.min(s.length - 1, Math.floor(share * s.length))] : 0;
  }
}

// ---------- A small memory in front of a slow store ----------
export const PAGES = 60,
  ROOM = [0, 6, 20];
export class Shelf {
  /** The pages it remembers, least recently asked for first. */
  kept: number[] = [];
  recent: boolean[] = [];
  last = -1;
  private rnd: Rnd;
  constructor(
    public room: number,
    /** Every page is wanted equally. Otherwise the second favourite is wanted half as often as the first, the third a third as often, and so on. */ public even: boolean,
    seed = 1,
  ) {
    this.rnd = seeded(seed);
  }
  step() {
    const odds = range(PAGES).map((p) => (this.even ? 1 : 1 / (p + 1)));
    let at = this.rnd() * odds.reduce((a, b) => a + b),
      page = 0;
    while (page < PAGES - 1 && (at -= odds[page]) > 0) page++;
    const had = this.kept.indexOf(page);
    if (had >= 0) this.kept.splice(had, 1);
    this.kept.push(page);
    while (this.kept.length > this.room) this.kept.shift();
    this.last = page;
    this.recent.push(had >= 0);
    if (this.recent.length > 300) this.recent.shift();
  }
  /** The share of recent visits it answered itself. */
  get share() {
    return this.recent.length ? this.recent.filter(Boolean).length / this.recent.length : 0;
  }
}

// ---------- Jobs placed on machines ----------
export const MACHINES = 6,
  SPACE = 10,
  FITS = ["First that fits", "Tightest fit", "Emptiest"];
export const JOBS = ((r: Rnd) => range(18).map(() => 1 + Math.floor(r() * 6)))(seeded(3));
export class Floor {
  /** The machine each job runs on, or -1 while it waits. */
  on: number[] = JOBS.map(() => -1);
  down: boolean[] = range(MACHINES).map(() => false);
  constructor(public rule: number) {
    this.fill();
  }
  free(m: number) {
    return this.down[m] ? 0 : SPACE - JOBS.reduce((n, size, j) => n + (this.on[j] === m ? size : 0), 0);
  }
  /** Places every waiting job that fits somewhere, in the order they came. */
  fill() {
    JOBS.forEach((size, j) => {
      if (this.on[j] >= 0) return;
      const fits = range(MACHINES).filter((m) => this.free(m) >= size);
      if (fits.length)
        this.on[j] =
          this.rule === 0
            ? fits[0]
            : fits.reduce((a, b) => ((this.rule === 1 ? this.free(b) < this.free(a) : this.free(b) > this.free(a)) ? b : a));
    });
  }
  /** A machine breaks, or comes back. The jobs of a broken one go looking for room elsewhere. */
  flip(m: number) {
    this.down[m] = !this.down[m];
    if (this.down[m]) this.on = this.on.map((at) => (at === m ? -1 : at));
    this.fill();
  }
  get waiting() {
    return this.on.flatMap((at, j) => (at < 0 ? [j] : []));
  }
}

// ---------- One big job split between workers ----------
export const PIECES = 48,
  HANDS = [1, 2, 4, 8],
  LONG = 4,
  CRAWL = 10,
  CHAIN = [0, PIECES / 4];
export class Job {
  todo = range(PIECES);
  done: number[] = [];
  /** The piece each worker holds, or -1. */ has: number[];
  left: number[];
  up: boolean[];
  t = 0;
  again = 0;
  constructor(
    public hands: number,
    /** The first worker is `CRAWL` times slower. */ public slow: boolean,
    /** An idle worker starts a second copy of a piece that is still running. */ public spare: boolean,
    /** The first pieces, which must be done one at a time before any other piece can start. */ public chain = 0,
  ) {
    this.has = range(hands).map(() => -1);
    this.left = this.has.map(() => 0);
    this.up = this.has.map(() => true);
  }
  get finished() {
    return this.done.length === PIECES;
  }
  step() {
    if (this.finished || !this.up.some(Boolean)) return;
    this.t++;
    // While the first pieces are not all done, one piece runs at a time, and the next starts a step after it ends.
    const before = this.done.length,
      locked = before < this.chain;
    for (const w of range(this.hands)) {
      if (!this.up[w]) continue;
      if (this.has[w] < 0) {
        if (locked && (this.has.some((p) => p >= 0) || this.done.length > before)) continue;
        // Take new work, or help with the running piece that has longest to go and no helper yet.
        const late = range(this.hands)
          .filter((o) => o !== w && this.has[o] >= 0 && this.has.filter((p) => p === this.has[o]).length === 1)
          .sort((a, b) => this.left[b] - this.left[a])[0];
        const piece = this.todo.length ? this.todo.shift()! : this.spare && late !== undefined ? this.has[late] : -1;
        if (piece < 0) continue;
        this.has[w] = piece;
        this.left[w] = LONG * (this.slow && !w ? CRAWL : 1);
      }
      if (--this.left[w] > 0) continue;
      const piece = this.has[w];
      this.done.push(piece);
      this.has = this.has.map((p) => (p === piece ? -1 : p));
    }
  }
  /** A worker stops. Its unfinished piece goes back to be done again. */
  stop(w: number) {
    if (!this.up[w]) return;
    this.up[w] = false;
    const piece = this.has[w];
    this.has[w] = -1;
    if (piece >= 0 && !this.has.includes(piece)) {
      this.todo.unshift(piece);
      this.again++;
    }
  }
}

// ---------- The notes nearest to a question ----------
export const NOTES = 240,
  PILES = 12,
  NEAR = 5,
  OPEN = [1, 3, PILES];
const far = (ax: number, ay: number, bx: number, by: number) => (ax - bx) ** 2 + (ay - by) ** 2;
/** Notes on a floor from -1 to 1: notes about the same thing lie close together. */
export const NOTE_AT = ((r: Rnd) => {
  const bell = () => (r() + r() + r() + r() - 2) * 0.17,
    topics = range(9).map(() => [r() * 1.5 - 0.75, r() * 1.5 - 0.75]);
  return range(NOTES).map((i): [number, number] => {
    const [x, y] = topics[i % 9];
    return [Math.max(-1, Math.min(1, x + bell())), Math.max(-1, Math.min(1, y + bell()))];
  });
})(seeded(5));
/** The notes sorted into piles once, ahead of any question: each pile has a middle, and a note joins the pile whose middle is nearest. */
export const [PILE_AT, PILE_OF] = (() => {
  let mid = range(PILES).map((p) => [...NOTE_AT[p * 7]]),
    of: number[] = [];
  for (let turn = 0; turn < 12; turn++) {
    of = NOTE_AT.map(([x, y]) =>
      range(PILES).reduce((a, b) => (far(x, y, mid[b][0], mid[b][1]) < far(x, y, mid[a][0], mid[a][1]) ? b : a)),
    );
    mid = mid.map((m, p) => {
      const mine = NOTE_AT.filter((_, i) => of[i] === p);
      return mine.length ? [mine.reduce((n, q) => n + q[0], 0) / mine.length, mine.reduce((n, q) => n + q[1], 0) / mine.length] : m;
    });
  }
  return [mid, of] as const;
})();
/** The `NEAR` notes closest to a question, looking only inside the `open` piles whose middles are closest. */
export function find(x: number, y: number, open: number) {
  const by = (list: number[], at: (i: number) => readonly number[]) =>
      [...list].sort((a, b) => far(x, y, at(a)[0], at(a)[1]) - far(x, y, at(b)[0], at(b)[1])),
    note = (i: number) => NOTE_AT[i];
  const piles = by(range(PILES), (p) => PILE_AT[p]).slice(0, open),
    looked = range(NOTES).filter((i) => piles.includes(PILE_OF[i])),
    found = by(looked, note).slice(0, NEAR),
    truly = by(range(NOTES), note).slice(0, NEAR);
  return { piles, looked, found, right: found.filter((i) => truly.includes(i)).length };
}

// ---------- Copies of files on machines that break ----------
export const RACKS = 10,
  FILES = 20,
  COPIES = [1, 2, 3],
  MEND = 30,
  OFTEN = 12;
export class Fleet {
  /** For every file, the machines that hold a copy. */
  at: number[][];
  /** Steps until a broken machine is back, empty. 0 while it runs. */ down: number[] = range(RACKS).map(() => 0);
  lost: number[] = [];
  t = 0;
  private rnd: Rnd;
  constructor(
    public copies: number,
    /** A lost copy is made again from one that is left, one copy a step. */ public repair: boolean,
    seed = 1,
  ) {
    this.rnd = seeded(seed);
    this.at = range(FILES).map(() => {
      const on: number[] = [];
      while (on.length < copies) {
        const m = Math.floor(this.rnd() * RACKS);
        if (!on.includes(m)) on.push(m);
      }
      return on;
    });
  }
  /** A machine breaks, and every copy on it is gone. */
  break(m: number) {
    if (this.down[m]) return;
    this.down[m] = MEND;
    this.at = this.at.map((on) => on.filter((o) => o !== m));
    this.at.forEach((on, f) => {
      if (!on.length && !this.lost.includes(f)) this.lost.push(f);
    });
  }
  step() {
    this.t++;
    this.down = this.down.map((d) => Math.max(0, d - 1));
    if (this.rnd() < 1 / OFTEN) this.break(Math.floor(this.rnd() * RACKS));
    if (!this.repair) return;
    // The file with the fewest copies left is helped first.
    const short = range(FILES)
      .filter((f) => this.at[f].length && this.at[f].length < this.copies)
      .sort((a, b) => this.at[a].length - this.at[b].length)[0];
    if (short === undefined) return;
    const free = range(RACKS).filter((m) => !this.down[m] && !this.at[short].includes(m));
    if (free.length) this.at[short].push(free[Math.floor(this.rnd() * free.length)]);
  }
}

// ---------- The same sums in a different order ----------
export const WIDE = 8,
  ROW = 4,
  TILE = 4,
  HOLD = [4, 8, 16],
  ORDERS = ["School way", "Row by row", "In tiles"];
/** Every step of multiplying two grids of numbers: which number of the first grid, of the second and of the answer it touches. All three orders do the same steps. */
export function steps(order: number) {
  const out: [number, number, number][] = [],
    n = WIDE,
    add = (i: number, j: number, k: number) => out.push([i * n + k, k * n + j, i * n + j]);
  if (order === 0) for (const i of range(n)) for (const j of range(n)) for (const k of range(n)) add(i, j, k);
  else if (order === 1) for (const i of range(n)) for (const k of range(n)) for (const j of range(n)) add(i, j, k);
  else
    for (let i0 = 0; i0 < n; i0 += TILE)
      for (let k0 = 0; k0 < n; k0 += TILE)
        for (let j0 = 0; j0 < n; j0 += TILE)
          for (const i of range(TILE)) for (const k of range(TILE)) for (const j of range(TILE)) add(i0 + i, j0 + j, k0 + k);
  return out;
}
export class Sums {
  a: number[];
  b: number[];
  c = new Array<number>(WIDE * WIDE).fill(0);
  plan: [number, number, number][];
  at = 0;
  waits = 0;
  now = [-1, -1, -1];
  /** The lines in the fast memory, the one unused longest first. A line is `ROW` neighbouring numbers of one grid. */ kept: number[] = [];
  constructor(
    public order: number,
    /** How many lines the fast memory holds. */ public hold: number,
    seed = 4,
  ) {
    const rnd = seeded(seed),
      fill = () => range(WIDE * WIDE).map(() => Math.floor(rnd() * 9) + 1);
    this.a = fill();
    this.b = fill();
    this.plan = steps(order);
  }
  get finished() {
    return this.at >= this.plan.length;
  }
  get looks() {
    return this.at * 3;
  }
  /** Whether a number of a grid is in the fast memory right now. */
  has(grid: number, cell: number) {
    return this.kept.includes(grid * 100 + Math.floor(cell / ROW));
  }
  private look(grid: number, cell: number) {
    const line = grid * 100 + Math.floor(cell / ROW),
      had = this.kept.indexOf(line);
    if (had >= 0) this.kept.splice(had, 1);
    else {
      this.waits++;
      if (this.kept.length >= this.hold) this.kept.shift();
    }
    this.kept.push(line);
  }
  step() {
    if (this.finished) return;
    const [x, y, z] = (this.now = this.plan[this.at++]);
    this.look(0, x);
    this.look(1, y);
    this.look(2, z);
    this.c[z] += this.a[x] * this.b[y];
  }
}

// ---------- Requests answered in batches ----------
export const MOST = [1, 2, 4, 8],
  RATE = [0.15, 0.5],
  WARM = 4;
export class Batches {
  /** Requests waiting, each with the step it arrived at. */ line: { id: number; t: number }[] = [];
  on: { id: number; t: number }[] = [];
  out: number[] = [];
  waits: number[] = [];
  left = 0;
  t = 0;
  seen = 0;
  private rnd: Rnd;
  constructor(
    /** The most requests it answers at once. */ public most: number,
    /** It waits until a whole batch has arrived. */ public fill: boolean,
    /** The chance that a request arrives in a step. */ public rate: number,
    seed = 6,
  ) {
    this.rnd = seeded(seed);
  }
  /** How long a batch takes: a fixed start, and one step for each request in it. */
  static takes(n: number) {
    return WARM + n;
  }
  step() {
    this.t++;
    if (this.rnd() < this.rate) this.line.push({ id: this.seen++, t: this.t });
    if (this.on.length && --this.left <= 0) {
      for (const r of this.on) {
        this.waits.push(this.t - r.t);
        this.out.push(r.id);
      }
      this.waits = this.waits.slice(-100);
      this.out = this.out.slice(-24);
      this.on = [];
    }
    if (!this.on.length && this.line.length >= (this.fill ? this.most : 1)) {
      this.on = this.line.splice(0, this.most);
      this.left = Batches.takes(this.on.length);
    }
  }
  /** How long the last hundred requests took from arriving to being answered, on average. */
  get wait() {
    return this.waits.length ? this.waits.reduce((a, b) => a + b) / this.waits.length : 0;
  }
}

// ---------- A trained network with fewer and rougher numbers ----------
export const ROUGH = [32, 8, 4, 2, 1],
  CUT = [0, 0.5, 0.8, 0.95];
type Group = { v: Float32Array; r: number };
/** Which numbers stay when the weakest share of connections is cut. Single-row groups are the neurons' own offsets, which are never cut. */
export function strongest(full: readonly Group[], cut: number) {
  const links = full
      .filter((w) => w.r > 1)
      .flatMap((w) => Array.from(w.v, Math.abs))
      .sort((a, b) => a - b),
    least = cut ? links[Math.min(links.length - 1, Math.round(links.length * cut))] : 0;
  return full.map((w) => Array.from(w.v, (x) => w.r === 1 || Math.abs(x) >= least));
}
/** The numbers as they would be stored: a cut one is zero, and every other is replaced by the nearest of 2^bits evenly spaced values between the smallest and the largest kept in its group. */
export const rough = (full: readonly Group[], keep: readonly boolean[][], bits: number) =>
  full.map((w, g) => {
    const live = Array.from(w.v).filter((_, i) => keep[g][i]),
      lo = Math.min(...live),
      hi = Math.max(...live),
      n = 2 ** bits - 1;
    return Float32Array.from(w.v, (x, i) =>
      !keep[g][i] ? 0 : bits >= 32 || hi <= lo ? x : lo + Math.round(((x - lo) / (hi - lo)) * n) * ((hi - lo) / n),
    );
  });
/** One more round of practice for a network with cut connections, which stay cut. */
export function practise(net: { weights: Group[]; step: () => number }, keep: readonly boolean[][]) {
  net.step();
  net.weights.forEach((w, g) =>
    keep[g].forEach((k, i) => {
      if (!k) w.v[i] = 0;
    }),
  );
}
/** The share of the full network's bits that the smaller one still needs for its numbers. */
export const size = (keep: readonly boolean[][], bits: number) => (keep.flat().filter(Boolean).length * bits) / (keep.flat().length * 32);
