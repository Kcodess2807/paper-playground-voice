import { expect, test } from "vitest";
import { scribble, SHAPES, sketch } from "../lib/live";
import { alike, Bends, CRUMB, FEAST, NAMES, recall, Splits, SQUARES, Tries, Words } from "../lib/live-new";
import { readPaper } from "../lib/read-paper";
import { seeded } from "../lib/tensor";

const after = <M extends { step: () => unknown; test: () => number }>(m: M, n: number) => {
  for (let i = 0; i < n; i++) m.step();
  return m;
};
test("a ring needs a hidden layer, and a spiral needs more neurons", () => {
  const right = (layout: number, layers: number, neurons: number) => after(new Bends({ layout, layers, neurons }), 1500).test();

  expect(right(0, 0, 4)).toBeGreaterThan(0.97);
  expect(right(1, 0, 4)).toBeLessThan(0.75);
  expect(right(1, 1, 4)).toBeGreaterThan(0.97);
  expect(right(2, 1, 2)).toBeLessThan(0.88);
  expect(right(2, 2, 8)).toBeGreaterThan(0.95);
}, 60000);
test("more specialists follow the wave better, and sending a busy one home hurts", () => {
  const [one, four] = [1, 4].map((experts) => after(new Splits({ experts }), 1500)),
    shares = [0, 1, 2, 3].map((e) => four.ask(four.exam.at).who.filter((w) => w === e).length);

  expect(one.test()).toBeLessThan(0.85);
  expect(four.test()).toBeGreaterThan(one.test() + 0.1);
  expect(four.test([shares.indexOf(Math.max(...shares))])).toBeLessThan(four.test() - 0.05);
}, 60000);
test("words used alike end up together, also a made-up one, unless the words are mixed up", () => {
  for (const as of [0, 1, 2, 3]) {
    const m = after(new Words({ as, mixed: false }), 1000);
    expect(m.test()).toBeGreaterThan(0.9);
    expect(
      m
        .near(16)
        .slice(0, 3)
        .filter((i) => i >> 2 === as).length,
      String(
        m
          .near(16)
          .slice(0, 4)
          .map((i) => NAMES[i]),
      ),
    ).toBeGreaterThan(1);
  }
  const no = after(new Words({ as: -1, mixed: true }), 1000).test();
  expect(no).toBeLessThan(0.6);
}, 60000);
test("without curiosity it settles for the small prize, and without patience too", () => {
  const wall = Array(SQUARES).fill(false),
    end = (curious: number, patient: number, seed: number) => {
      const t = new Tries(curious, patient, seeded(seed));
      for (let i = 0; i < 1500; i++) t.step(wall);
      return t.plan(wall).at(-1);
    };
  const all = [1, 2, 3, 4, 5, 6].map((s) => [end(0, 0.95, s), end(0.7, 0.95, s), end(1, 0.95, s), end(0.7, 0.5, s)]);
  for (const [none, some, , rash] of all) {
    expect(none).toBe(CRUMB);
    expect(some).toBe(FEAST);
    expect(rash).toBe(CRUMB);
  }
});
test("the 1982 memory holds two pictures but muddles five, and the 2020 one does not", () => {
  const five = SHAPES.map((_, k) => sketch(scribble(k, seeded(k + 1)))),
    half = (p: Float32Array) => p.map((v, i) => (i >= 128 ? 0 : v)),
    score = (n: number, modern: boolean) => five.slice(0, n).map((p) => alike(recall(five.slice(0, n), half(p), modern).picture, p));

  expect(Math.min(...score(2, false))).toBe(1);
  expect(score(5, false).filter((v) => v > 0.95).length).toBeLessThan(3);
  expect(Math.min(...score(5, true))).toBe(1);
});
test("papers about the new kinds are recognised, and the old ones still are", () => {
  const kind = (s: string) => readPaper([`${s}. ${s}. ${s}. ${s}.`]).kind;
  expect([
    kind("A mixture-of-experts layer"),
    kind("Learning word vectors with skip-gram"),
    kind("Deep reinforcement learning with Q-learning"),
    kind("Hopfield networks are an associative memory"),
    kind("A multilayer perceptron trained by back-propagation"),
  ]).toEqual(["experts", "words", "trying", "memory", "network"]);
  expect([kind("A Transformer uses self-attention and a feed-forward network"), kind("LLM agents call tools; an agent can act")]).toEqual([
    "transformer",
    "agent",
  ]);
});
