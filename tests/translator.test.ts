import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { answer, EXAMPLES, translator } from "../lib/translator";
import cases from "./translator.json";

const book = JSON.parse(readFileSync("public/live/translator.json", "utf8")),
  bin = readFileSync("public/live/translator.bin"),
  net = translator(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, book);
test("the browser's translator says what PyTorch says, with any heads off", () => {
  for (const c of cases) {
    expect(net.cut(c.text), c.text).toEqual(c.ids);
    const t = performance.now(),
      r = net.say(c.ids, new Set(c.off), undefined, 30);
    console.log(c.text, Math.round(performance.now() - t), "ms");
    expect(r.ids).toEqual(c.out);
    r.sure.forEach((v, i) => expect(Math.abs(v - c.sure[i])).toBeLessThan(0.01));
    const n = c.ids.length;
    c.look.forEach((v, i) => expect(Math.abs(r.look[2 * 8 + 3][n + i] - v)).toBeLessThan(0.01));
    c.check.forEach((v, i) => expect(Math.abs(r.look[48 + 4 * 8 + 5][(r.ids.length - 1) * n + i] - v)).toBeLessThan(0.01));
  }
}, 30_000);
test("the recorded examples are what the translator says", () => {
  const { whole, single } = JSON.parse(readFileSync("public/live/examples.json", "utf8")),
    run = (text: string, off: number[]) => {
      const ids = net.cut(text);
      return answer(text, ids, net.say(ids, new Set(off)), book.words);
    };
  for (const e of EXAMPLES) expect(run(e, [])).toEqual(whole[`${e}/`]);
  expect(run(EXAMPLES[0], [40]).german).toBe(single[40].german);
  expect(Object.keys(whole)).toHaveLength(16);
  expect(single).toHaveLength(144);
}, 30_000);
