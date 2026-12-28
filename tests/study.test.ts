import { expect, test } from "vitest";
import { captions, cited, study } from "../lib/study";

const filler = "This sentence is here only to make the page long enough to read. ".repeat(4);
const pages = [
  `A Small Transformer\nAda Lovelace\nAbstract\nWe study a small Transformer. ${filler}It uses self-attention in every layer.\n1 Introduction\nThe Transformer reads text with self-attention. A Transformer is simple, and the Transformer is fast.\n2 What’s new?\nOur Transformer has fewer attention heads.`,
  `3 M ETHOD\nSelf-attention lets each token look at every token. Tokens are embedded. A token is a word.\n4. Otherwise, the proof must have failed here\n5 Results\nSelf-attention wins.\n6 Conclusion\nDone.`,
  "References\n[1] A. Vaswani et al. Attention is all you need. 2017.\n[2] J. Dean. MapReduce: simplified data processing on large clusters. 2004.\n[3] X. Y. MPI. 1994.",
];

test("a study sheet is made from the paper's own words", () => {
  const s = study(pages);
  expect(s.pages).toBe(3);
  expect(s.abstract).toMatch(/^We study a small Transformer\./);
  expect(s.abstract).toMatch(/in every layer\.$/);
  // Small capitals are put back together, and a numbered proof step written "4." is not taken for a section.
  expect(s.outline.map((o) => `${o.n} ${o.name}`)).toEqual(["1 Introduction", "2 What’s new?", "3 Method", "5 Results", "6 Conclusion"]);
  expect(s.outline[2].page).toBe(2);
  expect(s.ideas.map((i) => i.kind)).toEqual(["transformer"]);
  expect(s.terms.map((t) => t.term)).toEqual(["Self-attention", "Token"]);
  expect(s.terms[0].times).toBe(4);
});

test("nothing is made up for a paper with no abstract, sections or known ideas", () => {
  const s = study(["Some notes about gardening. Tomatoes like sun. Water them in the morning."]);
  expect(s).toEqual({ pages: 1, abstract: undefined, outline: [], figures: [], ideas: [], terms: [] });
});

test("papers on the globe are found in the reference list only, and short titles are left out", () => {
  const globe = [
    { title: "Attention Is All You Need" },
    { title: "MapReduce: Simplified Data Processing on Large Clusters" },
    { title: "MPI" },
    { title: "A Small Transformer and other stories" },
    { title: "Deep Residual Learning for Image Recognition" },
  ];
  expect(cited(pages, globe).map((p) => p.title)).toEqual([
    "Attention Is All You Need",
    "MapReduce: Simplified Data Processing on Large Clusters",
  ]);
  expect(cited([pages[0]], globe)).toEqual([]);
});
test("captions are the paper's own first sentence, once each, and stop where the caption stops", () => {
  const page =
    "Some text that mentions Figure 1 in passing.\nFigure 1: Replicated state machine architecture. The con-\nsensus module manages a log.\nTable 2: Scores on the test set (higher\nis better)\n12\nModel BLEU\nFigure 1: A second mention is not a new figure.\nTable 3: Results using model A vs. B on the long-\nrange task.\nFigure 4: 0.1 0.2 0.3";
  expect(captions(["no captions here", page])).toEqual([
    { name: "Figure 1", text: "Replicated state machine architecture.", page: 2 },
    { name: "Table 2", text: "Scores on the test set (higher is better)", page: 2 },
    { name: "Table 3", text: "Results using model A vs. B on the longrange task.", page: 2 },
  ]);
});
