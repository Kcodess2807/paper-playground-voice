import { expect, test } from "vitest";
import { BENCHES, limits, matching, middle, models, same } from "../lib/benches";
import { edges } from "../lib/layouts";
import { Balancer, lost, push } from "../lib/ppo";
import { PAPERS } from "../lib/read-paper";
import { ending, LESSONS, RUNS, trail, WORDS } from "../lib/runs";
import { STUDIES } from "../lib/studies";
import { credit, top, WORKED } from "../lib/worked";

test("every page is complete, and every number says where it comes from", () => {
  expect(STUDIES.map((s) => s.slug)).toEqual(expect.arrayContaining(Object.values(PAPERS)));
  for (const s of STUDIES) {
    expect(WORKED[s.slug] || s.slug === "react", s.slug).toBeTruthy();
    for (const [name, value, at] of s.made) expect(at || /not given/i.test(value), `${s.slug}: ${name}`).toBeTruthy();
    for (const [text, at] of [...s.found, ...s.limits, ...s.careful]) expect(at || !/\d/.test(text), text).toBeTruthy();
    for (const l of [...s.before, ...s.after]) expect(l.url).toMatch(/^https:\/\/arxiv\.org\/abs\//);
  }
});
test("every design either has a sourced result or says the paper gives none", () => {
  for (const [slug, b] of Object.entries(BENCHES)) {
    let all = [{}] as Record<string, number>[];
    for (const c of b.choices) all = all.flatMap((p) => c.options.map(([v]) => ({ ...p, [c.key]: v })));
    for (const p of all) {
      const r = b.read(p),
        l = b.layout(p),
        name = `${slug} ${JSON.stringify(p)}`;
      expect(r.big ? r.where : r.unit, name).toMatch(r.big ? /Table|data file/ : /gives no result/);
      if (b.chart) expect(!!r.big, name).toBe(b.chart.rows.some((x) => same(x.pick!, p)));
      // The renderer has room for 1,400 pieces of each kind. A bent rod takes nine.
      expect(l.blocks.length, name).toBeLessThan(1400);
      expect(
        l.rods.reduce((n, x) => n + (x.bend ? 9 : 1), 0),
        name,
      ).toBeLessThan(1400);
      expect(edges(l).every(Number.isFinite), name).toBe(true);
    }
    for (const s of b.steps)
      expect(
        all.some((p) => same(p, s.pick)),
        slug,
      ).toBe(true);
  }
});
test("the numbers written into the stories are the papers' own", () => {
  const [res, words, mol] = ["deep-residual-learning", "attention-is-all-you-need", "graph-networks"].map((k) => BENCHES[k]);
  expect(res.steps.map((s) => res.read(s.pick).big)).toEqual(["27.9", "28.5", "25.0", "21.4", undefined]);
  expect(words.steps.map((s) => words.read(s.pick).big)).toEqual(["25.8", "24.9", "25.4", "23.7", undefined]);
  expect(mol.steps.map((s) => mol.read(s.pick).big)).toEqual(["0.63", "0.68", "0.76", "0.78", "0.78"]);
  expect(models.length).toBe(864);
  expect(matching({ atoms: 1, bonds: 1, whole: 1, layers: 2 }).length).toBe(27);
  expect(middle([1, 2, 3, 4])).toBe(2.5);
  expect(limits!.rows.map((r) => r.value)).toEqual([-0.39, 0.76, 0.82, 0.7, 0.68, 0.74, 0.71, 0.62, 0.71, 0.72, 0.69]);
});
test("the recorded runs end the way we say", () => {
  expect(RUNS.map(ending)).toEqual(["right", "right", "wrong", "wrong", "stuck"]);
  for (const r of RUNS) {
    expect(LESSONS[r.id]).toBeTruthy();
    expect(WORDS[r.truth]).toBeTruthy();
    expect(r.right).toBe(r.answer === r.truth);
    for (let n = 1; n <= r.steps.length; n++) expect(trail(r, n).layout.blocks.length).toBeGreaterThan(n);
  }
  expect(RUNS.at(-1)!.steps.every((s) => s.closed)).toBe(true);
});
test("the small agent learns, and the limit does what the paper says", () => {
  expect(push([0, 0, 0, 0], true)[1]).toBeGreaterThan(0);
  expect(lost([0, 0, 0.3, 0])).toBe(true);
  expect(lost([0, 0, 0.1, 0])).toBe(false);
  const b = new Balancer(0.2, 1),
    first = b.round();
  let last = first;
  for (let i = 0; i < 11; i++) last = b.round();
  expect(last.lasted).toBeGreaterThan(first.lasted * 3);
  expect(first.film.length).toBe(8 * 128 * 2);
  expect(last.cut).toBeGreaterThan(0);
  expect(credit(1.3, 0.2)).toBe(1.2);
  expect(credit(0.7, 0.2)).toBe(0.7);
});
test("the calculators follow the papers' formulas", () => {
  expect(top(512, true)).toBe(top(1, true));
  expect(top(64, false)).toBeGreaterThan(0.99);
  for (const w of Object.values(WORKED)) {
    expect(w.values).toContain(w.start);
    for (const v of w.values)
      for (const [name, share, label] of w.of(v).bars) {
        expect(share, `${name} at ${v}`).toBeGreaterThanOrEqual(0);
        expect(share).toBeLessThanOrEqual(1.0001);
        expect(label).not.toMatch(/NaN|Infinity/);
      }
  }
});
