import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { BACKS, DEEPER_PAPERS, GROUPS, PATHS, backs, day, days, forget, mark, onPath, studied, walked } from "../lib/path";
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

test("progress kept in the browser is read with care, and clearing it can be undone", () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v), removeItem: (k: string) => void kept.delete(k) });
  mark("resnet"); mark("bert"); mark("resnet");
  // Someone else's page, or an older version, may have left anything under the key.
  kept.set(BACKS, JSON.stringify({ resnet: [3, 8], bert: "all", gcn: [1], vgg: [2, 5.5], lora: [-1, 4] }));
  expect(walked()).toEqual(["resnet", "bert"]);
  expect(backs()).toEqual({ resnet: [3, 8] });
  // Two papers walked for the first time, and one try at explaining: three things today. Walking the same paper again is not counted.
  studied();
  expect(day(new Date(2026, 11, 5))).toBe("2026-12-05");
  expect(days()).toEqual({ [day()]: 3 });
  const undo = forget();
  expect(walked()).toEqual([]); expect(backs()).toEqual({}); expect(days()).toEqual({});
  undo();
  expect(walked()).toEqual(["resnet", "bert"]); expect(backs()).toEqual({ resnet: [3, 8] }); expect(days()).toEqual({ [day()]: 3 });
  kept.set("days", JSON.stringify({ "2026-12-26": 2, yesterday: 4, "2026-12-27": -1 })); expect(days()).toEqual({ "2026-12-26": 2 });
  kept.set(BACKS, "not json"); expect(backs()).toEqual({});
  vi.unstubAllGlobals();
});
