import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEEPER_PAPERS, GROUPS, PATHS, onPath } from "../lib/path";
import { measured } from "../lib/play";
import { PLAYS } from "../lib/plays";

test("every number in the path is one its paper measured", () => {
  for (const s of PATHS.flatMap((p) => p.steps)) { const play = PLAYS.find((p) => p.slug === s.slug)!; expect(play, s.slug).toBeDefined(); expect(s.guess.right).toBeLessThan(s.guess.options.length); for (const [pick, value] of s.guess.from) expect(Object.values(measured(play, { ...play.start, ...pick })!.values), `${s.slug} ${JSON.stringify(pick)}`).toContain(value); }
});

test("every paper in the path can be read in more depth", () => {
  for (const slug of DEEPER_PAPERS) { const d = JSON.parse(readFileSync(`papers/${slug}/deeper.json`, "utf8")), code = readFileSync(`papers/${slug}/deeper.py`, "utf8"); expect(d.prints && d.origin && d.symbols.length && d.later.length, slug).toBeTruthy(); for (const l of code.split(/\r?\n/)) expect(l.length, l).toBeLessThan(96); for (const l of d.later) expect(l.quote && l.page && l.arxiv, slug).toBeTruthy(); }
});

test("there are twenty paths or more, no two alike, and each leads somewhere", () => {
  expect(PATHS.length).toBeGreaterThanOrEqual(20); expect(new Set(PATHS.map((p) => p.slug)).size).toBe(PATHS.length); expect(new Set(PATHS.map((p) => p.steps.map((s) => s.slug).join())).size).toBe(PATHS.length);
  for (const p of PATHS) { expect(GROUPS.map((g) => g.id), p.slug).toContain(p.group); expect(p.steps.length, p.slug).toBeGreaterThan(2); expect(new Set(p.steps.map((s) => s.slug)).size, p.slug).toBe(p.steps.length); for (const s of p.steps) expect(s.name && s.asks && s.idea, `${p.slug} ${s.slug}`).toBeTruthy(); expect(p.steps.at(-1)!.left, p.slug).toBe(""); for (const s of p.steps.slice(0, -1)) expect(s.left, s.slug).not.toBe(""); }
});

test("a paper on several paths goes on along the one the visitor came by", () => {
  expect(onPath("attention-is-all-you-need")!.path.slug).toBe("chatgpt");
  expect(onPath("attention-is-all-you-need", "long-texts")!.path.slug).toBe("long-texts");
  expect(onPath("attention-is-all-you-need", "no-such-path")!.path.slug).toBe("chatgpt");
  expect(onPath("no-such-paper")).toBeUndefined();
});
