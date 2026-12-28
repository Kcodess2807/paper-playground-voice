import { expect, test } from "vitest";
import { Bends } from "../lib/live-new";
import {
  Batches,
  CHAIN,
  CUT,
  FILES,
  find,
  Fleet,
  Floor,
  held,
  HOLD,
  Job,
  JOBS,
  KEYS,
  Lines,
  moved,
  NEAR,
  NOTES,
  owners,
  PIECES,
  PILES,
  PLACES,
  practise,
  RATE,
  rough,
  SERVERS,
  Shelf,
  size,
  strongest,
  Sums,
  Votes,
  WIDE,
} from "../lib/live-sys";
import { readPaper } from "../lib/read-paper";

const run = <M extends { step: () => void }>(m: M, n: number) => {
    for (let i = 0; i < n; i++) m.step();
    return m;
  },
  all = Array(SERVERS).fill(true);
test("on the ring only a stopped server's keys move, and counting the servers moves most of them", () => {
  for (const places of PLACES)
    for (let s = 0; s < SERVERS; s++) {
      const before = owners(all, true, places),
        after = owners(
          all.map((_, i) => i !== s),
          true,
          places,
        );
      expect(moved(before, after).length).toBe(held(before)[s]);
      expect(after).not.toContain(s);
    }
  for (let s = 0; s < SERVERS; s++)
    expect(
      moved(
        owners(all, false, 1),
        owners(
          all.map((_, i) => i !== s),
          false,
          1,
        ),
      ).length,
    ).toBeGreaterThan(KEYS * 0.7);
  const piles = (places: number) => held(owners(all, true, places));
  expect(Math.max(...piles(1))).toBeGreaterThan(Math.max(...piles(PLACES[1])) * 2);
});
test("servers pick a new leader, never two at once, and never without more than half", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const v = run(new Votes(seed), 40),
      first = v.leader,
      one = () => expect(v.peers.filter((p, i) => p.up && p.leads && v.reach(i) > 2).length).toBeLessThan(2);
    expect(first).toBeGreaterThanOrEqual(0);
    v.set(first, false);
    for (let i = 0; i < 45; i++) {
      v.step();
      one();
    }
    expect(v.leader).toBeGreaterThanOrEqual(0);
    expect(v.leader).not.toBe(first);
    v.set(first, true);
    v.cut = true;
    const agreed = () => v.agreed;
    for (let i = 0; i < 60; i++) {
      v.step();
      one();
    }
    expect(v.leader).toBeGreaterThan(1);
    v.cut = false;
    run(v, 60);
    expect(v.leader).toBeGreaterThanOrEqual(0);
    expect(new Set(v.peers.map((p) => p.round)).size).toBe(1);
    for (const i of [0, 1, 2]) v.set(i, false);
    run(v, 20);
    const then = agreed();
    run(v, 60);
    expect(v.leader).toBe(-1);
    expect(agreed()).toBe(then);
  }
});
test("a slow server's line keeps growing unless visitors look at the lines", () => {
  const line = (way: number, seed: number) => run(new Lines(way, true, 1.1, seed), 600).line[0].length;
  for (const seed of [1, 2, 3]) {
    expect(line(0, seed)).toBeGreaterThan(30);
    expect(line(1, seed)).toBeGreaterThan(30);
    expect(line(2, seed)).toBeLessThan(12);
    expect(line(3, seed)).toBeLessThan(6);
  }
});
test("a memory for a tenth of the pages answers about a third of visits, when a few pages are favourites", () => {
  const share = (room: number, even: boolean, seed: number) => run(new Shelf(room, even, seed), 900).share;
  for (const seed of [1, 2, 3]) {
    expect(share(6, false, seed)).toBeGreaterThan(0.28);
    expect(share(6, true, seed)).toBeLessThan(0.15);
    expect(share(20, false, seed)).toBeGreaterThan(share(6, false, seed) + 0.15);
    expect(share(0, false, seed)).toBe(0);
  }
});
test("tight packing fits every job, spreading leaves the largest waiting, and a broken machine's jobs move", () => {
  const tight = new Floor(1),
    spread = new Floor(2),
    room = (f: Floor) => [0, 1, 2, 3, 4, 5].map((m) => f.free(m));
  expect(tight.waiting).toEqual([]);
  expect(spread.waiting.map((j) => JOBS[j])).toEqual([6]);
  expect(Math.max(...room(spread))).toBeLessThan(6);
  expect(room(spread).reduce((a, b) => a + b)).toBeGreaterThan(6);
  for (const f of [new Floor(0), tight, spread]) {
    f.flip(2);
    expect(f.on).not.toContain(2);
    expect(Math.min(...room(f))).toBeGreaterThanOrEqual(0);
    f.flip(2);
    expect(f.waiting.length).toBeLessThan(2);
  }
});
test("eight workers are eight times as fast, a stopped worker's piece is redone, and a second copy beats a slow worker", () => {
  const end = (j: Job) => {
    while (!j.finished) j.step();
    return j.t;
  };
  expect(end(new Job(1, false, false))).toBe(PIECES * 4);
  expect(end(new Job(8, false, false))).toBe((PIECES * 4) / 8);
  expect(end(new Job(8, true, true))).toBeLessThan(end(new Job(8, true, false)) - 8);
  const j = run(new Job(8, false, false), 10);
  j.stop(3);
  expect(j.again).toBe(1);
  end(j);
  expect([...j.done].sort((a, b) => a - b)).toEqual([...Array(PIECES).keys()]);
});
test("opening one pile compares a twelfth of the notes and sometimes misses, opening all never does", () => {
  let looked = 0,
    right = 0,
    n = 0;
  for (let x = -0.9; x <= 0.9; x += 0.1)
    for (let y = -0.9; y <= 0.9; y += 0.1) {
      const r = find(x, y, 1);
      looked += r.looked.length;
      right += r.right;
      n++;
      expect(find(x, y, PILES).right).toBe(NEAR);
      expect(find(x, y, 3).right).toBeGreaterThanOrEqual(r.right);
    }
  expect(looked / n).toBeLessThan(NOTES / 8);
  expect(right / n).toBeGreaterThan(3.5);
  expect(right / n).toBeLessThan(NEAR);
});
test("one copy loses most files, three copies that are made again lose almost none, and without repair they run out", () => {
  const lost = (copies: number, repair: boolean, steps: number, seed: number) => run(new Fleet(copies, repair, seed), steps).lost.length;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    expect(lost(1, true, 150, seed)).toBeGreaterThan(FILES / 2);
    expect(lost(3, true, 600, seed)).toBeLessThan(3);
    expect(lost(3, false, 300, seed)).toBeGreaterThan(FILES * 0.8);
    expect(lost(2, true, 150, seed)).toBeLessThan(lost(1, true, 150, seed));
  }
});
test("a systems paper is recognised by its own words", () => {
  const page = (words: string) => [`${words} `.repeat(6), "The evaluation follows.", "Related work."];
  expect(readPaper(page("We use consistent hashing with virtual nodes on a hash ring.")).kind).toBe("ring");
  expect(readPaper(page("Raft is a consensus algorithm with leader election over a replicated log.")).kind).toBe("leader");
  expect(readPaper(page("MapReduce is a data-parallel model.")).kind).toBe("split");
  expect(readPaper(page("We study tail latency and load balancing.")).kind).toBe("balance");
});

test("work that cannot be shared out caps what more workers gain", () => {
  const j = new Job(8, false, false, CHAIN[1]);
  while (!j.finished) j.step();
  // Amdahl: a quarter in a row, three quarters between eight.
  expect(j.t).toBe(CHAIN[1] * 4 + Math.ceil((PIECES - CHAIN[1]) / 8) * 4);
  expect((PIECES * 4) / j.t).toBeLessThan(3);
});
test("the same multiplication waits less in a better order", () => {
  const end = (order: number, hold: number) => {
      const s = new Sums(order, hold);
      while (!s.finished) s.step();
      return s;
    },
    [school, rows, tiles] = [0, 1, 2].map((o) => end(o, HOLD[1]));
  expect(school.c[WIDE + 2]).toBe(
    Array.from({ length: WIDE }, (_, k) => school.a[WIDE + k] * school.b[k * WIDE + 2]).reduce((a, b) => a + b),
  );
  expect(rows.c).toEqual(school.c);
  expect(tiles.c).toEqual(school.c);
  expect(school.looks).toBe(WIDE ** 3 * 3);
  expect(rows.waits).toBeLessThan(school.waits / 2);
  expect(tiles.waits).toBeLessThan(rows.waits);
  expect(end(0, HOLD[2]).waits).toBeLessThanOrEqual(rows.waits);
});
test("batches keep the line short, and waiting for a full one costs when requests are rare", () => {
  const after = (most: number, fill: boolean, rate: number) => {
    const b = new Batches(most, fill, rate);
    for (let i = 0; i < 300; i++) b.step();
    return b;
  };
  expect(after(1, false, RATE[1]).line.length).toBeGreaterThan(40);
  expect(after(8, false, RATE[1]).line.length).toBeLessThan(10);
  expect(after(8, true, RATE[0]).wait).toBeGreaterThan(after(8, false, RATE[0]).wait * 2);
});
test("a shrunk network: eight bits cost nothing, and cut connections need new practice", () => {
  const set = { layout: 1, layers: 2, neurons: 8 },
    full = new Bends(set),
    show = new Bends(set);
  for (let i = 0; i < 84; i++) full.step(); // where the page stops: 99% twice running
  const score = (net: Bends, keep: boolean[][], bits: number) => {
      rough(net.weights, keep, bits).forEach((v, i) => show.weights[i].v.set(v));
      return show.test();
    },
    all = strongest(full.weights, 0),
    half = strongest(full.weights, CUT[1]);
  expect(full.test()).toBeGreaterThan(0.97);
  expect(score(full, all, 8)).toBeGreaterThan(0.97);
  expect(score(full, all, 1)).toBeLessThan(0.9);
  expect(size(all, 8)).toBe(0.25);
  expect(half.flat().filter((k) => !k).length).toBe(48);
  expect(score(full, half, 32)).toBeLessThan(0.9);
  const again = new Bends(set);
  rough(full.weights, half, 32).forEach((v, i) => again.weights[i].v.set(v));
  for (let i = 0; i < 300; i++) practise(again, half);
  expect(again.weights.every((w, g) => half[g].every((k, i) => k || w.v[i] === 0))).toBe(true);
  expect(score(again, half, 32)).toBeGreaterThan(0.97);
});
