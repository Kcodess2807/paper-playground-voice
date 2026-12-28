import { expect, test } from "vitest";
import attention from "../data/attention.json";
import resnet from "../data/inside-resnet.json";
import translator from "../data/inside-transformer.json";
import graph from "../data/inside-graph.json";
import diffusion from "../data/inside-diffusion.json";
import { signal } from "../lib/layouts";
import { reach } from "../lib/walk-graph";
import { STOPS } from "../lib/scene";
import journey from "../data/journey.json";

const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

test("every recording says what it is and where it came from", () => {
  for (const d of [attention, resnet, translator, journey, diffusion, graph]) {
    expect(d.label).toBe("Our own run");
    expect(d.source.length).toBeGreaterThan(10);
  }
});
test("the residual network has a first layer and 16 blocks, with nine pictures each", () => {
  expect(resnet.sheets.length).toBe(17);
  for (const s of resnet.sheets) expect(bytes(s.maps).length).toBe(9 * s.side ** 2);
});
test("in the shortcut picture, input plus change really is the sum", () => {
  const [a, b, c] = [resnet.block.came, resnet.block.change, resnet.block.sum].map(bytes);
  a.forEach((v, i) => expect(Math.abs(v - 127.5 + (b[i] - 127.5) - (c[i] - 127.5))).toBeLessThan(2.5));
});
test("the activation only ever removes negative values", () => {
  const before = bytes(resnet.block.before);
  bytes(resnet.block.after).forEach((v, i) => expect(Math.abs(v - Math.max(before[i], 127.5))).toBeLessThanOrEqual(1));
});
test("one correction changes the answer, as the page says", () => {
  const [name, was, now] = resnet.right as [string, number, number];
  expect(resnet.before[0][0]).not.toBe(name);
  expect(resnet.after[0]).toEqual([name, now]);
  expect(was).toBeLessThan(1);
});
test("the error starts equal everywhere and gets more pointed on its way back to the picture", () => {
  const maps = resnet.error.map((e) => bytes(e.map)),
    strong = maps.map((m) => m.filter((v) => v > 128).length / m.length);
  resnet.error.forEach((e, i) => expect(maps[i].length).toBe(e.side ** 2));
  expect(Math.min(...maps[0])).toBeGreaterThan(250);
  expect(strong[1]).toBeGreaterThan(strong[2]);
  expect(strong[2]).toBeGreaterThan(strong.at(-1)!);
});
test("each word's attention adds up to 100%", () => {
  for (const row of attention.looks) expect(row.reduce((a, b) => a + b)).toBeCloseTo(100, 0);
  const E = translator.english.length,
    all = bytes(translator.encoder);
  expect(all.length).toBe(6 * 8 * E * E);
  // The chapter's head is the same one as in the walk.
  const at = ((attention.layer - 1) * 8 + attention.head - 1) * E * E;
  attention.looks.flat().forEach((v, i) => expect(Math.abs(all[at + i] / 2.55 - v)).toBeLessThan(0.3));
});
test("the diffusion pictures are complete, and the noise schedule matches the page's own", () => {
  for (const m of [
    diffusion.added,
    diffusion.thought,
    ...diffusion.path.map((p) => p.maps),
    ...diffusion.tries,
    ...diffusion.levels.flatMap((l) => [l.noisy, l.guess]),
  ])
    expect(bytes(m).length).toBe(diffusion.side ** 2);
  expect(diffusion.path.map((p) => p.step)).toEqual([1000, 800, 600, 450, 300, 200, 100, 0]);
  for (const l of diffusion.levels) expect(Math.abs(l.kept / 100 - signal(l.step))).toBeLessThan(0.002);
});
test("the club and the papers are complete, and the scores on the page match the recorded guesses", () => {
  const { club, cora } = graph,
    all = club.side.map((_, i) => i);
  expect([club.at.length, club.links.length]).toEqual([34, 78]);
  club.sure.forEach((s, r) => expect(all.slice(1, -1).filter((i) => +(bytes(s)[i] > 127) === club.side[i]).length).toBe(club.right[r]));
  for (const m of [cora.start, ...cora.depths]) expect([bytes(m.at).length, bytes(m.right).length]).toEqual([cora.papers * 2, cora.papers]);
  expect(cora.told).toBe(140);
});
test("each layer lets a person hear one step further", () => {
  const far = [0, 1, 2].map((l) => reach(11, l).size);
  expect(far.slice(0, 2)).toEqual([1, 2]); // person 12 has one friend: the instructor
  expect(far[2]).toBe(reach(0, 1).size);
});
test("the opening list gives each walk's real number of steps", async () => {
  const walks = {
    "residual-network": import("../lib/walk-resnet"),
    transformer: import("../lib/walk-transformer"),
    graph: import("../lib/walk-graph"),
    diffusion: import("../lib/walk-diffusion"),
  };
  for (const [id, load] of Object.entries(walks)) {
    const { default: walk } = await load;
    expect(walk.stops(walk.start).length).toBe(STOPS[`/inside/${id}`]);
  }
});
