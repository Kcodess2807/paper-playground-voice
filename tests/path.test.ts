import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import {
  BACKS,
  DEEPER_PAPERS,
  GROUPS,
  PATHS,
  again,
  agains,
  backs,
  calendar,
  day,
  days,
  due,
  forget,
  mark,
  onPath,
  plan,
  said,
  save,
  saved,
  setPlan,
  studied,
  walked,
} from "../lib/path";
import { measured } from "../lib/play";
import { PLAYS } from "../lib/plays";

test("every number in the path is one its paper measured", () => {
  for (const s of PATHS.flatMap((p) => p.steps)) {
    const play = PLAYS.find((p) => p.slug === s.slug)!;
    expect(play, s.slug).toBeDefined();
    expect(s.guess.right).toBeLessThan(s.guess.options.length);
    for (const [pick, value] of s.guess.from)
      expect(Object.values(measured(play, { ...play.start, ...pick })!.values), `${s.slug} ${JSON.stringify(pick)}`).toContain(value);
  }
});

test("every paper in the path can be read in more depth", () => {
  for (const slug of DEEPER_PAPERS) {
    const d = JSON.parse(readFileSync(`papers/${slug}/deeper.json`, "utf8")),
      code = readFileSync(`papers/${slug}/deeper.py`, "utf8");
    expect(d.prints && d.origin && d.symbols.length && d.later.length, slug).toBeTruthy();
    for (const l of code.split(/\r?\n/)) expect(l.length, l).toBeLessThan(96);
    for (const l of d.later) expect(l.quote && l.page && l.arxiv, slug).toBeTruthy();
  }
});

test("there are twenty paths or more, no two alike, and each leads somewhere", () => {
  expect(PATHS.length).toBeGreaterThanOrEqual(20);
  expect(new Set(PATHS.map((p) => p.slug)).size).toBe(PATHS.length);
  expect(new Set(PATHS.map((p) => p.steps.map((s) => s.slug).join())).size).toBe(PATHS.length);
  for (const p of PATHS) {
    expect(
      GROUPS.map((g) => g.id),
      p.slug,
    ).toContain(p.group);
    expect(p.steps.length, p.slug).toBeGreaterThan(2);
    expect(new Set(p.steps.map((s) => s.slug)).size, p.slug).toBe(p.steps.length);
    for (const s of p.steps) expect(s.name && s.asks && s.idea, `${p.slug} ${s.slug}`).toBeTruthy();
    expect(p.steps.at(-1)!.left, p.slug).toBe("");
    for (const s of p.steps.slice(0, -1)) expect(s.left, s.slug).not.toBe("");
  }
});

test("a paper on several paths goes on along the one the visitor came by", () => {
  expect(onPath("attention-is-all-you-need")!.path.slug).toBe("chatgpt");
  expect(onPath("attention-is-all-you-need", "long-texts")!.path.slug).toBe("long-texts");
  expect(onPath("attention-is-all-you-need", "no-such-path")!.path.slug).toBe("chatgpt");
  expect(onPath("no-such-paper")).toBeUndefined();
});

test("progress kept in the browser is read with care, and clearing it can be undone", () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
  mark("resnet");
  mark("bert");
  mark("resnet");
  // Someone else's page, or an older version, may have left anything under the key.
  kept.set(BACKS, JSON.stringify({ resnet: [3, 8], bert: "all", gcn: [1], vgg: [2, 5.5], lora: [-1, 4] }));
  expect(walked()).toEqual(["resnet", "bert"]);
  expect(backs()).toEqual({ resnet: [3, 8] });
  // Two papers walked for the first time, and one try at explaining: three things today. Walking the same paper again is not counted.
  studied();
  expect(day(new Date(2026, 11, 5))).toBe("2026-12-05");
  expect(days()).toEqual({ [day()]: 3 });
  // Saved newest first; pressed again, a paper comes off the list.
  expect(save("lora")).toBe(true);
  expect(save("gpt-3")).toBe(true);
  expect(saved()).toEqual(["gpt-3", "lora"]);
  expect(save("lora")).toBe(false);
  expect(saved()).toEqual(["gpt-3"]);
  const undo = forget();
  expect(saved()).toEqual([]);
  expect(walked()).toEqual([]);
  expect(backs()).toEqual({});
  expect(days()).toEqual({});
  undo();
  expect(saved()).toEqual(["gpt-3"]);
  expect(walked()).toEqual(["resnet", "bert"]);
  expect(backs()).toEqual({ resnet: [3, 8] });
  expect(days()).toEqual({ [day()]: 3 });
  kept.set("days", JSON.stringify({ "2026-12-26": 2, yesterday: 4, "2026-12-27": -1 }));
  expect(days()).toEqual({ "2026-12-26": 2 });
  kept.set(BACKS, "not json");
  expect(backs()).toEqual({});
  vi.unstubAllGlobals();
});

test("a plan gives every paper a day, and a calendar file any calendar can open", () => {
  // One a week lands on the same weekday. Three a week are spread through it.
  expect(due(2, 1, "2026-12-27").map((d) => day(d))).toEqual(["2027-01-03", "2027-01-10"]);
  expect(due(4, 3, "2026-12-27").map((d) => day(d))).toEqual(["2026-12-30", "2027-01-01", "2027-01-03", "2027-01-06"]);
  const file = calendar(
    [{ slug: "bert", name: "BERT", asks: "Can it learn from plain text, with no labels?", on: new Date(2027, 0, 3) }],
    "https://example.org",
    "chatgpt",
    new Date(Date.UTC(2026, 11, 27, 5, 6, 7)),
  );
  expect(file.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n")).toBe(true);
  expect(file.endsWith("END:VEVENT\r\nEND:VCALENDAR\r\n")).toBe(true);
  expect(file).toContain(
    "DTSTAMP:20261227T050607Z\r\nDTSTART;VALUE=DATE:20270103\r\nDTEND;VALUE=DATE:20270104\r\nSUMMARY:Walk inside BERT\r\n",
  );
  // A comma would end the text early, and a long line is broken.
  const whole = file.replace(/\r\n /g, "");
  expect(whole).toContain("DESCRIPTION:Can it learn from plain text\\, with no labels? https://example.org/play/bert?path=chatgpt");
  expect(file.split("\r\n").every((l) => l.length <= 61)).toBe(true);

  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
  expect(plan()).toBeUndefined();
  setPlan({ path: "chatgpt", pace: 2, from: "2026-12-27", todo: ["bert", "gpt-3"] });
  expect(plan()?.todo).toEqual(["bert", "gpt-3"]);
  // A plan for a path we do not have, a pace we do not offer, or a paper that is not on the path is not a plan.
  for (const bad of [
    { path: "nope", pace: 2, from: "2026-12-27", todo: ["bert"] },
    { path: "chatgpt", pace: 9, from: "2026-12-27", todo: ["bert"] },
    { path: "chatgpt", pace: 2, from: "2026-12-27", todo: ["resnet"] },
    { path: "chatgpt", pace: 2, from: "soon", todo: ["bert"] },
  ]) {
    kept.set("plan", JSON.stringify(bad));
    expect(plan()).toBeUndefined();
  }
  setPlan({ path: "chatgpt", pace: 1, from: "2026-12-27", todo: ["lora"] });
  const back = forget();
  expect(plan()).toBeUndefined();
  back();
  expect(plan()?.pace).toBe(1);
  vi.unstubAllGlobals();
});

test("a paper explained back comes up again, after a longer wait each time", () => {
  expect([1, 2, 3, 4, 5, 9].map((times) => day(again(["2026-12-27", times])))).toEqual([
    "2026-12-28",
    "2026-12-30",
    "2027-01-03",
    "2027-01-10",
    "2027-01-26",
    "2027-01-26",
  ]);
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
    removeItem: (k: string) => void kept.delete(k),
  });
  // Two tries on one day count once. A try on a later day counts again.
  said("bert");
  said("bert");
  expect(agains()).toEqual({ bert: [day(), 1] });
  kept.set(
    "again",
    JSON.stringify({ bert: ["2026-12-01", 2], "Not A Paper": ["2026-12-01", 1], lora: ["soon", 1], vgg: ["2026-12-01", 0] }),
  );
  expect(agains()).toEqual({ bert: ["2026-12-01", 2] });
  said("bert");
  expect(agains()).toEqual({ bert: [day(), 3] });
  const back = forget();
  expect(agains()).toEqual({});
  back();
  expect(agains().bert[1]).toBe(3);
  vi.unstubAllGlobals();
});
