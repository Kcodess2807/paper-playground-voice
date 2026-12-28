import { expect, test, vi } from "vitest";
import { match, Network, target } from "../lib/drawing.ts";

test("the hand-written gradients match measured slopes", () => {
  vi.stubGlobal("Float32Array", Float64Array); // high precision, so tiny steps can be measured
  const x = Float64Array.from({ length: 14 * 12 }, (_, i) => Math.sin(i * 1.7)) as unknown as Float32Array,
    y = Float64Array.from({ length: 12 }, (_, i) => Math.cos(i)) as unknown as Float32Array;
  for (const depth of [1, 4, 5])
    for (const shortcuts of [false, true]) {
      // Biases start at exactly 0, where ReLU has a corner and no single slope, so move every weight a little.
      const make = () => {
        const n = new Network({ depth, width: 6, rate: 0.01 }, shortcuts, 3);
        n.weights.forEach((w, i) => (n.weights[i] = w + 0.05 * Math.sin(i * 7.3 + 1)));
        return n;
      };
      const at = (i: number, by: number) => {
        const n = make();
        n.weights[i] += by;
        return n.learn(x, y);
      };
      const net = make();
      net.learn(x, y);
      net.grads.forEach((g, i) => expect(Math.abs((at(i, 1e-6) - at(i, -1e-6)) / 2e-6 - g)).toBeLessThan(1e-6));
    }
  vi.unstubAllGlobals();
});
test("shortcuts change the network, not its starting numbers", () => {
  const [a, b] = [false, true].map((s) => new Network({ depth: 4, width: 8, rate: 0.01 }, s, 1));
  expect(a.weights).toEqual(b.weights);
  expect(a.draw()).not.toEqual(b.draw());
});
test("a perfect copy scores 100 and plain grey scores 0", () => {
  expect(match(target)).toBe(100);
  expect(match(target.map(() => target.reduce((a, b) => a + b) / target.length))).toBeCloseTo(0, 3);
});
test("practice helps, and tiny corrections don't get far", { timeout: 30000 }, () => {
  const score = (rate: number) => {
    const n = new Network({ depth: 4, width: 24, rate }, false, 1);
    for (let i = 0; i < 100; i++) n.train();
    return match(n.draw());
  };
  expect(score(0.004)).toBeGreaterThan(score(0.0001) + 20);
});
