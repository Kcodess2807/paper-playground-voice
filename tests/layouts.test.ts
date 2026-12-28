import { expect, test } from "vitest";
import { cat } from "../lib/cat";
import { formation, TOTAL_PAPERS } from "../lib/formations";
import { NODES, noise, reached, resnetLayout, signal, STEPS, transformer } from "../lib/layouts";
import { findResnet } from "../lib/results";

test("every figure places every point, with usable numbers", () => {
  for (const key of [
    "resnet/journey",
    "paper",
    "cat",
    "flood",
    "graph/4",
    "resnet/18/off",
    "resnet/34/on",
    "transformer/2/1",
    "transformer/8/32",
  ]) {
    const f = formation(key, 3600);
    expect(f.position.length).toBe(3600 * 3);
    expect(f.position.every(Number.isFinite) && f.data.every(Number.isFinite), key).toBe(true);
    expect(f.width).toBeGreaterThan(1);
  }
});
test("the noise schedule starts at the picture and ends at almost pure noise", () => {
  expect([signal(0), noise(0)]).toEqual([1, 0]);
  expect(signal(1)).toBeCloseTo(Math.sqrt(1 - 1e-4), 10);
  expect(signal(STEPS)).toBeLessThan(0.01);
  expect(signal(500.5)).toBeLessThan(signal(500));
  expect(signal(500.5)).toBeGreaterThan(signal(501));
  expect(signal(500) ** 2 + noise(500) ** 2).toBeCloseTo(1, 10);
});
test("the picture stays inside the paper's -1 to 1 range", () => {
  for (let i = 0; i < 400; i++) expect(Math.abs(cat((i % 20) / 10 - 1, Math.floor(i / 20) / 10 - 1))).toBeLessThanOrEqual(1);
});
test("ResNet has two layers per block, and shortcuts only when switched on", () => {
  // 34 layers = 16 blocks of 2, plus the first convolution and the final layer, which are not drawn.
  expect(resnetLayout(34, true).blocks.length).toBe(32);
  expect(resnetLayout(34, true).rods.length).toBe(16 + 1);
  expect(resnetLayout(18, true).rods.length).toBe(8 + 1);
  expect(resnetLayout(34, false).rods.length).toBe(1);
});
test("the photo in front of a ResNet stays put when the network changes", () => {
  const [a, b] = ["resnet/18/off", "resnet/34/on"].map((k) => formation(k, 3600)),
    last = (f: typeof a) => f.data.slice(-400);
  expect(last(a)).toEqual(last(b));
  expect(Math.max(...a.position.slice(-900).filter((_, i) => i % 3 === 0))).toBeLessThan(
    Math.min(...a.position.slice(0, 7500).filter((_, i) => i % 3 === 0)),
  );
});
test("ResNet errors match Table 2", () => {
  expect([findResnet(18, false), findResnet(34, false), findResnet(18, true), findResnet(34, true)].map((r) => r.error)).toEqual([
    27.94, 28.54, 27.88, 25.03,
  ]);
});
test("each graph layer reaches further, and never past the graph", () => {
  const n = [1, 2, 3, 4].map(reached);
  expect(n).toEqual([...new Set(n)].sort((a, b) => a - b));
  expect(n[3]).toBeLessThan(NODES);
});
test("the encoder feeds every decoder layer", () => {
  expect(transformer(6, 8).rods.length).toBe(6);
});
test("the arXiv total includes the 284,486 submissions of 2025", async () => {
  const { months } = (await import("../data/arxiv-monthly.json")).default;
  expect(months.filter(([m]) => String(m).startsWith("2025")).reduce((a, [, n]) => a + Number(n), 0)).toBe(284486);
  expect(TOTAL_PAPERS).toBe(3277058);
});
