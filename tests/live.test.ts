import { expect, test } from "vitest";
import { trial } from "../lib/agent";
import { centred, match, Reads, Restores, Sees, sketch, scribble } from "../lib/live";
import { normal, type T, trace, seeded, wrong } from "../lib/tensor";

/** Nudge a few weights and see whether the answer moves as the traced blame says it should. */
function honest(weights: T[], scores: () => T, right: number[]) {
  // Blank dots times a bias of exactly zero sit on the corner of relu, where there is no slope to compare.
  weights.forEach((w) => {
    w.g.fill(0);
    if (!w.v.some(Boolean))
      w.v.forEach((_, i) => {
        w.v[i] = 0.03 + i * 0.001;
      });
  });
  const s = scores();
  wrong(s, right);
  trace(s);
  for (const w of weights)
    for (const i of [0, w.v.length >> 1]) {
      const old = w.v[i],
        h = 0.004;
      w.v[i] = old + h;
      const up = wrong(scores(), right);
      w.v[i] = old - h;
      const down = wrong(scores(), right);
      w.v[i] = old;
      expect(Math.abs((up - down) / (2 * h) - w.g[i])).toBeLessThan(0.02 + Math.abs(w.g[i]) * 0.1);
    }
}
const set = { layers: 3, heads: 2, shortcuts: true, order: true, task: 0 };
test("blame is traced correctly through both networks", () => {
  const eye = new Sees(set),
    p = sketch(scribble(2, seeded(1)));
  honest(eye.weights, () => eye.run(p).scores, [2]);
  const reader = new Reads(set);
  honest(reader.weights, () => reader.run([0, 3, 5, 2, 2, 7]).scores, [7, 2, 2, 5, 3, 0]);
});
test("a small Transformer learns to write backwards, and cannot without knowing the order", () => {
  const right = (order: boolean) => {
    const m = new Reads({ ...set, layers: 1, order });
    for (let i = 0; i < 350; i++) m.step();
    return m.test();
  };
  expect(right(true)).toBeGreaterThan(0.95);
  expect(right(false)).toBeLessThan(0.6);
}, 30000);
test("the agent needs both its memory and its plan", () => {
  const won = (memory: boolean, planning: boolean) => trial({ memory, planning, tool: false }, seeded(4), 60).won;
  expect(won(true, true)).toBe(1);
  expect(won(false, true)).toBeLessThan(0.7);
  expect(won(true, false)).toBeLessThan(0.3);
});
test("the diffusion model brings a ring back from noise, and needs small steps to do it", () => {
  const ring = centred(Array.from({ length: 200 }, (_, i): [number, number] => [Math.cos(i * 0.0314), Math.sin(i * 0.0314)])),
    m = new Restores(ring),
    rnd = seeded(4),
    noise = Float32Array.from({ length: 300 }, () => normal(rnd));
  for (let i = 0; i < 900; i++) m.step();
  const score = (take: number) => match(m.back(noise, take).subarray(0, 300), ring);
  expect(score(50)).toBeGreaterThan(0.75);
  expect(score(1)).toBeLessThan(0.4);
  // The path starts exactly at the noise it was given.
  expect(m.back(noise, 7).slice(-300)).toEqual(noise);
}, 40000);
