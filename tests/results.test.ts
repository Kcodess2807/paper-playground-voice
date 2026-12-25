import { expect, test } from "vitest";
import { base, compare, find, nearest, ResultsFile, results } from "../lib/results";

test("two layers gives the paper's result", () => {
  const r = find({ layers: 2, heads: 8 })!;
  expect([r.bleu, r.paramsM, r.label]).toEqual([23.7, 36, "From the paper"]);
});
test("differences are stated in plain words", () => {
  expect(compare(find({ layers: 4, heads: 8 })!)).toBe("0.5 lower than the base model, with 15 million fewer parameters.");
  expect(compare(find({ layers: 6, heads: 16 })!)).toBe("Same score as the base model.");
  expect(compare(find(base)!)).toBe("This is the paper's base model.");
});
test("an untested combination has no result, only tested neighbours", () => {
  const c = { layers: 2, heads: 1 };
  expect(find(c)).toBeUndefined();
  expect(nearest(c).map((r) => r.bleu)).toEqual([23.7, 24.9]);
});
test("a result without a label or source is rejected", () => {
  const { label, ...noLabel } = results[0];
  expect(ResultsFile.safeParse({ base, results: [noLabel] }).success).toBe(false);
  expect(ResultsFile.safeParse({ base, results: [{ ...results[0], source: "" }] }).success).toBe(false);
});

test("the answers to the opening questions follow from the data", async () => {
  const { GUESSES } = await import("../lib/guesses");
  expect(Object.values(GUESSES).map((g) => g.answer)).toEqual(["18 layers", "The cat", "12", "About 28%"]);
  for (const g of Object.values(GUESSES)) expect(new Set(g.options).size === g.options.length && g.options.includes(g.answer)).toBe(true);
});
