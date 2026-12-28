/** One slider per paper that puts numbers into its own formula. Everything here is arithmetic, not a measurement. */
export type Worked = {
  ask: string;
  name: string;
  values: number[];
  start: number;
  show: (v: number) => string;
  of: (v: number) => { say: string; bars: [name: string, share: number, label: string][] };
  at: string;
};
const pc = (v: number) =>
    v > 0 && v < 0.001 ? "under 0.1%" : v > 0.999 && v < 1 ? "over 99.9%" : `${(v * 100).toFixed(v < 0.1 || v > 0.99 ? 1 : 0)}%`,
  range = (from: number, to: number, by = 1) =>
    Array.from({ length: Math.round((to - from) / by) + 1 }, (_, i) => +(from + i * by).toFixed(6));
const num = (v: number) => Math.round(v).toLocaleString("en-GB");

/** Matches of one query with four keys, as if each were built from numbers of spread 1. Their dot product then has spread √dₖ. */
const MATCH = [1.2, 0.4, -0.3, -1.1];
export const top = (dk: number, shrink: boolean) => {
  const s = MATCH.map((m) => Math.exp(shrink ? m : m * Math.sqrt(dk)));
  return s[0] / s.reduce((a, b) => a + b);
};
/** Weights in two 3 × 3 layers, and in the narrow 1 × 1, 3 × 3, 1 × 1 version. Biases are left out, as in the paper. */
export const blocks = (c: number) => ({ plain: 2 * 9 * c * c, narrow: 2 * c * (c / 4) + 9 * (c / 4) ** 2 });
/** What the clipped formula gives for an action that went one point better than expected. */
export const credit = (r: number, limit: number) => Math.min(r, 1 + limit);

export const WORKED: Record<string, Worked> = {
  "deep-residual-learning": {
    ask: "How can 50 layers cost about as much as 34?",
    name: "Channels in the block",
    values: [64, 128, 256, 512, 1024, 2048],
    start: 256,
    show: String,
    at: "Figure 5, Section 4.1",
    of: (c) => {
      const { plain, narrow } = blocks(c);
      return {
        say: `Squeeze to ${c / 4} channels, look, then widen again. You get ${c} channels for about the price of ${c / 4}, and ${(plain / narrow).toFixed(0)} times fewer weights than two full layers at this width.`,
        bars: [
          [`Two full layers, ${c} channels`, 1, num(plain)],
          [`Squeezed, ${c} channels`, narrow / plain, num(narrow)],
          [`Two full layers, ${c / 4} channels`, blocks(c / 4).plain / plain, num(blocks(c / 4).plain)],
        ],
      };
    },
  },
  "graph-networks": {
    ask: "How loudly does a popular friend speak?",
    name: "Links your friend has",
    values: range(1, 60),
    start: 12,
    show: String,
    at: "Equation 2 of Kipf and Welling, 2016.",
    of: (d) => {
      // Both counts include the link to oneself.
      const you = 1 / 4,
        them = 1 / Math.sqrt(4 * (d + 1));
      return {
        say:
          d <= 3
            ? "With few links, your friend counts at least as much as you do."
            : "The more links your friend has, the less of what they know comes to you. A hub can't drown out everyone.",
        bars: [
          ["You, with 3 links", you, you.toFixed(2)],
          ["Your friend", them, them.toFixed(2)],
        ],
      };
    },
  },
  "attention-is-all-you-need": {
    ask: "Why divide by √dₖ?",
    name: "Numbers in each query and key (dₖ)",
    values: [1, 2, 4, 8, 16, 32, 64, 128, 256, 512],
    start: 64,
    show: String,
    at: "Section 3.2.1, footnote 4",
    of: (d) => ({
      say:
        d < 4
          ? "With short lists, it hardly matters."
          : `Without it, the best match takes ${pc(top(d, false))} of the attention. The authors suspect that near 100%, learning slows to a crawl. With it, the shares stay the same however long the lists get.`,
      bars: [
        ["Best match, not divided", top(d, false), pc(top(d, false))],
        ["Best match, divided by √dₖ", top(d, true), pc(top(d, true))],
      ],
    }),
  },
  "proximal-policy-optimization": {
    ask: "When does the credit stop?",
    name: "How likely the action is now, against before",
    values: range(0.5, 1.6, 0.05),
    start: 1.1,
    show: (v) => `${v.toFixed(2)} times`,
    at: "Equation 7, with a limit of 0.2 and an action that went one point better than expected.",
    of: (r) => {
      const g = credit(r, 0.2);
      return {
        say:
          r > 1.2
            ? "Past 1.2 the credit is flat. Pushing further earns nothing, so learning leaves this action alone."
            : r < 1
              ? "It went well but became less likely. Nothing holds back the correction."
              : "Inside the limit, every bit more likely earns a bit more credit.",
        bars: [
          ["Credit without a limit", r / 1.6, r.toFixed(2)],
          ["Credit with the limit", g / 1.6, g.toFixed(2)],
        ],
      };
    },
  },
};
