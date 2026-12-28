import { existsSync, readFileSync, readdirSync } from "node:fs";
import { expect, test } from "vitest";
import map from "../data/map.json";
import { build, explains, faults, measured, type Pick, type Play, stops } from "../lib/play";
import { PLAYS } from "../lib/plays";

/** Pages made of the description's own quotes, so its other rules can be checked without the PDF. scripts/check-plays.mjs checks the real thing. */
const pages = (quotes: { quote?: string; page?: number }[]) => {
  const out: string[] = Array(20).fill("");
  for (const q of quotes) if (q.page) out[q.page - 1] += `${q.quote} `;
  return out;
};
const said = (p: Play) => [...p.results, ...p.knobs.flatMap((k) => (k.why ? [k.why] : [])), ...(p.sure ? [p.sure] : [])];
const code = (p: Play) => (p.code ? [p.code, { quote: p.code.url, page: p.code.page }] : []);
const check = (p: Play, from = p) =>
  faults(p, pages([...from.parts, ...from.story, ...code(from), ...(from.by ? [] : said(from))]), pages(said(from)));
const picks = (p: Play) => p.knobs.reduce<Pick[]>((all, k) => all.flatMap((a) => k.options.map(([v]) => ({ ...a, [k.key]: v }))), [{}]);

test.each(PLAYS.map((p) => [p.slug, p] as const))("%s: every design can be built, walked and tapped", (_, p) => {
  expect(check(p)).toEqual([]);
  for (const pick of picks(p)) {
    const s = build(p, pick),
      trip = stops(p, pick),
      numbers = [
        ...s.layout.blocks.flatMap((b) => [b.x, b.y, b.z, b.w, b.h, b.d, b.phase!]),
        ...s.layout.rods.flatMap((r) => [...r.from, ...r.to]),
        ...s.spots.flatMap((x) => [...x.at, ...x.size, x.step]),
      ];
    expect(numbers.every(Number.isFinite)).toBe(true);
    expect(s.layout.blocks.length).toBeLessThan(1400);
    for (const stop of trip)
      expect(
        s.spots.some((x) => x.id === stop),
        `${stop} ${JSON.stringify(pick)}`,
      ).toBe(true);
    for (const x of s.spots) expect(explains(p, x.id)).toBeTruthy();
  }
  for (const r of p.results) expect(measured(p, { ...p.start, ...r.pick })).toBe(r);
});
test("a wrong number, a made-up quote, a made-up reason or a missing part is caught", () => {
  const p = PLAYS[0],
    bad = structuredClone(p);
  bad.results[0].values.right = 0.6;
  bad.parts[0].quote = "never written";
  bad.parts[1].name = undefined;
  bad.knobs[0].why = { say: "Because.", quote: "never written either", page: 1 };
  expect(check(bad, p)).toHaveLength(4);
  const told = PLAYS[0],
    wrong = structuredClone(told);
  wrong.story[1].quote = "never written";
  expect(check(wrong, told)).toEqual([expect.stringMatching(/^story 2: .*never written/)]);
});
test("every playground has its picture on the papers page", () => {
  for (const p of PLAYS) expect(existsSync(`public/cards/${p.slug}.webp`), p.slug).toBe(true);
});
test("every recorded picture belongs to a part that is there", () => {
  for (const p of PLAYS) {
    const at = new Set(build(p, p.start).spots.map((s) => `${s.id}@${s.copy}`));
    for (const r of p.seen?.rows ?? []) expect(at.has(r), `${p.slug} ${r}`).toBe(true);
  }
});
test("the globe links papers that exist, from newer to older, and every playground is on it", () => {
  const { papers, links } = map as unknown as { papers: { id: string; year: number; at: number[] }[]; links: [number, number][] };
  for (const [a, b] of links) {
    expect(a).not.toBe(b);
    expect(papers[a].year).toBeGreaterThanOrEqual(papers[b].year);
  }
  for (const p of papers) expect(Math.hypot(...p.at)).toBeCloseTo(1, 1);
  for (const p of PLAYS)
    expect(
      papers.some((q) => q.id === (p.arxiv ?? p.slug)),
      p.slug,
    ).toBe(true);
});
test("the globe's papers are complete, and the front page counts them right", () => {
  const { fields, topics } = map as unknown as { fields: string[]; topics: { field: number }[] };
  expect(fields).toHaveLength(3);
  for (const t of topics) expect(fields[t.field]).toBeTruthy();
  const { papers } = map as unknown as {
      papers: { id: string; short: string; title: string; by: string; year: number; say: string; url?: string; kind?: string }[];
    },
    kinds = [
      "transformer",
      "convolutional",
      "unet",
      "diffusion",
      "graph",
      "gan",
      "recurrent",
      "autoencoder",
      "agent",
      "network",
      "experts",
      "words",
      "trying",
      "memory",
      "ring",
      "leader",
      "balance",
      "cache",
      "pack",
      "split",
      "search",
      "copies",
      "order",
      "batch",
      "shrink",
    ];
  expect(new Set(papers.map((p) => p.id)).size).toBe(papers.length);
  expect(new Set(papers.map((p) => p.short)).size).toBe(papers.length);
  for (const p of papers) {
    expect(p.title && p.by && p.say && p.year > 1940, p.id).toBeTruthy();
    expect(p.say.split(" ").length, p.id).toBeLessThan(21);
    expect(p.url || /^\d{4}\.\d{4,5}$/.test(p.id), p.id).toBeTruthy();
    if (p.kind) expect(kinds, p.id).toContain(p.kind);
  }
  expect(new Set(papers.map((p) => p.short)).size).toBe(papers.length);
  expect(readFileSync("components/Story.tsx", "utf8")).toContain(`${papers.length} papers on a globe, with short paths`); // the count now stands in the list of what the site does
});

test("every working model has its technical words, and its papers are on the globe", async () => {
  const { SPECS } = await import("../lib/specs"),
    { KIND_NAMES } = await import("../lib/read-paper"),
    opens = (await import("../data/kinds.json")).default as unknown as Record<string, { n: number; top: [string, string, number][] }>;
  const { papers } = map as unknown as { papers: { id: string; kind?: string }[] };
  expect(Object.keys(SPECS).sort()).toEqual(Object.keys(KIND_NAMES).sort());
  for (const s of Object.values(SPECS)) {
    expect(s.terms.length).toBeGreaterThan(1);
    expect(new Set(s.terms.map((t) => t[0])).size).toBe(s.terms.length);
  }
  for (const [kind, { n, top }] of Object.entries(opens)) {
    expect(n).toBe(papers.filter((p) => p.kind === kind).length);
    for (const [id] of top) expect(papers.find((p) => p.id === id)?.kind).toBe(kind);
  }
});

// A long thin model of two rows is folded, so it does not cross the screen as one line. Flamingo was 112 long and 10 deep.
test("a very long model with two rows is folded", () => {
  const p = PLAYS.find((x) => x.slug === "flamingo")!,
    b = build(p, p.start).layout.blocks,
    span = (lo: number[], hi: number[]) => Math.max(...hi) - Math.min(...lo);
  expect(
    span(
      b.map((q) => q.x - q.w / 2),
      b.map((q) => q.x + q.w / 2),
    ) /
      span(
        b.map((q) => q.z - q.d / 2),
        b.map((q) => q.z + q.d / 2),
      ),
  ).toBeLessThan(4);
});

test("a link to code must be the one the paper gives, on the page we say", () => {
  const bert = PLAYS.find((p) => p.slug === "bert")!;
  expect(bert.code?.url).toBe("https://github.com/google-research/bert");
  // Another repository, or the right one on the wrong page, is a fault. So is a link with no words from the paper beside it.
  expect(check({ ...bert, code: { ...bert.code!, url: "https://github.com/someone-else/bert" } }, bert)).toEqual([
    "code: page 2 does not give https://github.com/someone-else/bert",
  ]);
  expect(check({ ...bert, code: { ...bert.code!, page: 3 } }, bert)).toHaveLength(2);
  expect(check({ ...bert, code: { url: bert.code!.url } }, bert)).toEqual(["code: no quote"]);
});
test("a paper's story and its title are in every language the site is shown in", () => {
  const files = readdirSync("public/ui").filter((f) => f.endsWith(".json"));
  expect(files).toHaveLength(10);
  for (const f of files) {
    const words = JSON.parse(readFileSync(`public/ui/${f}`, "utf8"));
    for (const p of PLAYS) for (const s of [p.plain, ...p.story.map((x) => x.say)]) expect(words[s], `${f}: ${s}`).toBeTruthy();
  }
});
