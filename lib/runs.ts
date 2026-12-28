import raw from "../papers/react/runs.json";
import type { Label } from "../components/Model";
import type { Block, Layout, Rod, Vec } from "./layouts";

export type Act = {
  think: string;
  act: string;
  arg: string;
  see: string;
  found: boolean;
  /** A lookup with no page open, which can never find anything. */ closed?: boolean;
};
export type Run = { id: number; claim: string; truth: string; answer: string; right: boolean; steps: Act[] };
export const RUNS = raw.runs as Run[],
  SOURCE = raw.source;
export const WORDS: Record<string, string> = { SUPPORTS: "True", REFUTES: "False", "NOT ENOUGH INFO": "Can't tell", "": "No answer" };
export const DOES: Record<string, string> = { search: "Search", lookup: "Look up", finish: "Answer" };
/** What to take from each run. The words are ours. */
export const LESSONS: Record<number, string> = {
  1496: "This is the idea working. The page's opening didn't settle it, the thought said what was missing, and one more look found it.",
  7026: "Two searches failed. First it guessed a better name, then it picked one from the suggestions. Its thoughts let you see each change of plan.",
  5762: "The answer was on the page: “adventure drama” is two genres. It read the right page and reasoned badly. Looking things up doesn't fix that.",
  2825: "The claim is about a ship. It settled for a town with the same name, and then its reasoning was sound about the wrong thing.",
  5376: "“Look up” searches the page that is open, and no page was open. The tool only said “No more results”, so it tried the same thing seven times and was cut off.",
};
export type End = "right" | "wrong" | "stuck";
export const ending = (r: Run): End => (r.right ? "right" : r.answer ? "wrong" : "stuck");

/** Every place the agent visits stands once on the ground. Coming back to the same place stacks another thought on top of it, so going in circles looks like it. */
export function trail(run: Run, shown: number): { layout: Layout; labels: Label[] } {
  const blocks: Block[] = [],
    rods: Rod[] = [],
    labels: Label[] = [],
    places: string[] = [],
    visits: number[] = [],
    gap = 3.6;
  let last: Vec | undefined;
  const all = new Set(run.steps.map((s) => s.act + s.arg)).size,
    left = (-(all - 1) * gap) / 2;
  run.steps.slice(0, shown).forEach((s, i) => {
    const key = s.act + s.arg,
      now = i === shown - 1;
    let k = places.indexOf(key);
    if (k < 0) {
      k = places.length;
      places.push(key);
      visits.push(0);
    }
    const n = visits[k]++,
      x = left + k * gap,
      idea: Vec = [x, 1.5 + n * 0.95, n * -0.12],
      end = s.act === "finish";
    blocks.push({ x: idea[0], y: idea[1], z: idea[2], w: 0.72, h: 0.72, d: 0.72, round: true, shade: now ? 1 : 0.55 });
    if (last) rods.push({ from: last, to: idea, bend: n ? [1.7, 0, 0] : [0, 0.9, 0], shade: 0.75 });
    if (!n) {
      if (end) blocks.push({ x, y: -0.65, z: 0, w: 1.7, h: 1.7, d: 1.7, shade: run.right ? 1 : 0.35 });
      else {
        blocks.push({ x, y: -1.45, z: 0, w: 2.3, h: 0.12, d: 1.9, shade: s.found ? 0.5 : 0.16 });
        if (s.found) blocks.push({ x, y: -0.6, z: -0.2, w: 1.55, h: 1.6, d: 0.16, shade: 0.9 });
      }
      labels.push({ text: end ? `Answer: ${WORDS[s.arg]}` : DOES[s.act], x, y: -2.15, z: 1.1, size: 0.52 });
      if (!end) labels.push({ text: s.arg.length > 21 ? `${s.arg.slice(0, 20)}…` : s.arg, x, y: -2.68, z: 1.1, size: 0.42, look: "faint" });
      rods.push({ from: idea, to: [x, end ? 0.2 : s.found ? 0.2 : -1.4, end ? 0 : -0.2], shade: 0.4 });
    }
    last = idea;
  });
  return { layout: { blocks, rods }, labels };
}
