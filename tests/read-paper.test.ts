import { expect, test } from "vitest";
import { readPaper } from "../lib/read-paper";

// Made-up papers, so no one else's text is stored here.
const filler = "This page is about something else. ";
test("finds the kind, the sizes, and where they were said", () => {
  const r = readPaper([
    "A Small Transformer\nOur Transformer uses self-attention. The Transformer reads text. A Transformer is simple.",
    `${filler}The encoder is a stack of N = 4 identical layers. We use h = 2 parallel attention heads and d model = 256. ${filler}`,
    "References [1] A stack of 99 identical layers.",
  ]);
  expect(r.kind).toBe("transformer");
  expect([r.found.layers[0], r.found.heads[0], r.found.width[0]].map((f) => [f.value, f.page])).toEqual([
    [4, 2],
    [2, 2],
    [256, 2],
  ]);
  expect(r.found.layers[0].quote).toBe("The encoder is a stack of N = 4 identical layers.");
  expect(r.found.layers.some((f) => f.value === 99)).toBe(false);
});
test("reads number words and sizes from a table", () => {
  expect(
    readPaper(["A GCN. Graph convolutional networks. The GCN is a graph neural network. GCNs are neat.", "We train a two-layer GCN."]).found
      .layers[0].value,
  ).toBe(2);
  const t = readPaper([
    "Vision Transformer. A Transformer. Transformers for images. Transformer!",
    "Model Layers Hidden size D MLP size Heads Params Base 12 768 3072 12 86M",
  ]);
  expect([t.found.layers[0].value, t.found.width[0].value, t.found.heads[0].value]).toEqual([12, 768, 12]);
});
test("says so when it can't tell", () => {
  const r = readPaper(["Observation of a black hole merger. Two detectors saw a signal.", filler]);
  expect(r.kind).toBeUndefined();
  expect(Object.values(r.found).flat()).toEqual([]);
});
