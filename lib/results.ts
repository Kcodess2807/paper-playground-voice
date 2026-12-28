import { z } from "zod";
import raw from "../papers/attention-is-all-you-need/results.json";
import resnetRaw from "../papers/deep-residual-learning/results.json";
import ppoRaw from "../papers/proximal-policy-optimization/results.json";

/** Every result in every paper must carry these. */
const provenance = {
  label: z.enum(["From the paper", "Scaled-down run", "Part switched off", "Calculated", "Estimate"]),
  source: z.string().min(1),
};

const Config = z.object({ layers: z.number().int().positive(), heads: z.number().int().positive() });
export const ResultsFile = z.object({
  base: Config,
  results: z.array(
    z.object({
      config: Config,
      bleu: z.number(),
      perplexity: z.number(),
      paramsM: z.number().optional(),
      ...provenance,
    }),
  ),
});

export type Config = z.infer<typeof Config>;
export type Result = z.infer<typeof ResultsFile>["results"][number];

// Parsing at import means a result without a label or source fails the build.
export const { base, results } = ResultsFile.parse(raw);

export const find = (c: Config): Result | undefined => results.find((r) => r.config.layers === c.layers && r.config.heads === c.heads);

/** Tested configurations reachable by undoing one of the two changes. */
export const nearest = (c: Config): Result[] =>
  [find({ ...c, heads: base.heads }), find({ ...c, layers: base.layers })].filter((r) => r !== undefined);

/** Difference from the base model in plain words. */
export function compare(r: Result): string {
  const b = find(base)!;
  if (r === b) return "This is the paper's base model.";
  const d = Math.round((r.bleu - b.bleu) * 10) / 10;
  const score = d === 0 ? "Same score as the base model" : `${Math.abs(d).toFixed(1)} ${d < 0 ? "lower" : "higher"} than the base model`;
  if (r.paramsM === undefined || b.paramsM === undefined) return `${score}.`;
  const p = r.paramsM - b.paramsM;
  return `${score}, with ${Math.abs(p)} million ${p < 0 ? "fewer" : "more"} parameters.`;
}

const ResnetFile = z.object({
  metric: z.string(),
  results: z.array(z.object({ config: z.object({ depth: z.number(), shortcuts: z.boolean() }), error: z.number(), ...provenance })),
});
export const resnet = ResnetFile.parse(resnetRaw);
export const findResnet = (depth: number, shortcuts: boolean) =>
  resnet.results.find((r) => r.config.depth === depth && r.config.shortcuts === shortcuts)!;
export const ppo = z
  .object({
    metric: z.string(),
    results: z.array(
      z.object({ config: z.object({ name: z.string(), limit: z.string(), eps: z.number().optional() }), score: z.number(), ...provenance }),
    ),
  })
  .parse(ppoRaw);
