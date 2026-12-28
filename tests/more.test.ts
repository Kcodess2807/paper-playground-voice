import { expect, test } from "vitest";
import { ask, KNOWN, parse, rank } from "../lib/arxiv";
import { tidy } from "../lib/count";
import { CLUB, Fills, inside, Listens, Recalls, Squeezes, trail } from "../lib/live-more";
import { many, pack, packLines, readLines, unpack } from "../lib/share";
import { add, grow, mul, over, random, rows, seeded, sigmoid, type T, tanh, times, trace, wrong } from "../lib/tensor";

test("blame is traced correctly through the new operations", () => {
  const r = seeded(3),
    a = random(2, 4, 0.7, r),
    b = random(4, 4, 0.7, r),
    k = random(1, 4, 0.7, r);
  const run = () => {
    const x = add(tanh(mul(a, b)), k),
      y = times(sigmoid(x), over(rows(x, [1]), rows(x, [0])));
    return rows(grow(y), [0, 1]);
  };
  const s = run();
  wrong(s, [3, 9]);
  trace(s);
  for (const w of [a, b, k] as T[])
    for (let i = 0; i < w.v.length; i++) {
      const old = w.v[i],
        h = 0.004;
      w.v[i] = old + h;
      const up = wrong(run(), [3, 9]);
      w.v[i] = old - h;
      const down = wrong(run(), [3, 9]);
      w.v[i] = old;
      expect(Math.abs((up - down) / (2 * h) - w.g[i])).toBeLessThan(0.004);
    }
});
test("over a long wait an LSTM remembers and a plain network does not, because the blame fades", () => {
  const taught = (gated: boolean, n: number) => {
      const m = new Recalls({ gated, wait: 24 });
      for (let i = 0; i < n; i++) m.step();
      return m;
    },
    plain = taught(false, 300),
    lstm = taught(true, 350),
    fade = (m: Recalls) => {
      const b = m.blame().map((r) => r.reduce((x, y) => x + y));
      return b[0] / b.at(-1)!;
    };
  expect(plain.test()).toBeLessThan(0.45);
  expect(lstm.test()).toBeGreaterThan(0.9);
  expect(fade(plain)).toBeLessThan(0.02);
  expect(fade(lstm)).toBeGreaterThan(fade(plain) * 20);
}, 60000);
test("the club network needs to listen to friends", () => {
  const right = (layers: number) => {
    const m = new Listens({ layers, told: [0, CLUB.size - 1], changed: [] });
    for (let i = 0; i < 120; i++) m.step();
    return m.test();
  };
  expect(right(2)).toBeGreaterThan(0.9);
  expect(right(0)).toBeLessThan(0.65);
});
test("more numbers in the code give closer copies", () => {
  const right = (code: number) => {
    const m = new Squeezes({ code, close: false });
    for (let i = 0; i < 250; i++) m.step();
    return m.test();
  };
  expect(right(8)).toBeGreaterThan(right(2) + 0.08);
}, 60000);
test("inside means closed off, and the U-Net learns it better with shortcuts", () => {
  const box = (open: boolean) =>
      trail([[[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], ...(open ? [] : [[-0.5, -0.5] as [number, number]])]]),
    dots = (p: Float32Array) => p.reduce((a, b) => a + b, 0);
  expect(dots(inside(box(false)))).toBeGreaterThan(80);
  expect(dots(inside(box(true)))).toBe(0);
  const right = (shortcuts: boolean) => {
    const m = new Fills({ levels: 2, shortcuts });
    for (let i = 0; i < 220; i++) m.step();
    return m.test();
  };
  expect(right(true)).toBeGreaterThan(right(false) + 0.05);
}, 60000);

test("a shared setup survives the trip, and a tampered link is turned down", () => {
  const lines = [
      [
        [-1, 0.5],
        [0.25, 1],
      ],
      [[0, 0]],
    ] as [number, number][][],
    back = unpack("#" + pack({ play: "unet", off: [3, 104], drawing: packLines(lines), gone: undefined }));
  expect(back.play).toBe("unet");
  expect(many(700)(back.off)).toEqual([3, 104]);
  expect("gone" in back).toBe(false);
  readLines(back.drawing)!
    .flat(2)
    .forEach((v, i) => expect(v).toBeCloseTo(lines.flat(2)[i], 2));
  expect(many(700)([3, 9999])).toBeUndefined();
  expect(many(700)("<b>")).toBeUndefined();
  expect(readLines("abc")).toBeUndefined();
  expect(readLines(7)).toBeUndefined();
  expect(unpack("#play=%7Bbroken")).toEqual({});
});
test("arXiv: links become numbers, answers are read, and landmark papers come first", () => {
  for (const s of ["1706.03762", "https://arxiv.org/abs/1706.03762v7", "arxiv.org/pdf/1706.03762", "arXiv:1706.03762"])
    expect(ask(s)!.get("id_list")).toBe("1706.03762");
  expect(ask("graph nets")!.get("search_query")).toContain('ti:"graph nets"');
  expect(ask(' "()" ')).toBeUndefined();
  const got = parse(
    `<feed><entry><id>http://arxiv.org/abs/9901.00001v2</id><title>Graph &amp; graph\n neural networks</title><published>2019-01-01T00:00:00Z</published><summary>A graph neural network. Graph neural networks. A GNN with message passing &lt;b&gt;.</summary><author><name>A. One</name></author><author><name>B. Two</name></author><author><name>C. Three</name></author></entry></feed>`,
  );
  expect(got).toMatchObject([
    { id: "9901.00001", title: "Graph & graph neural networks", authors: "A. One and 2 others", year: "2019", kind: "graph" },
  ]);
  expect(got[0].about).toContain("<b>");
  expect(rank("GAN", got)[0].id).toBe("1406.2661");
  expect(rank("graph & graph neural networks", got)[0].id).toBe("9901.00001");
  expect(new Set(KNOWN.map((k) => k.id)).size).toBe(KNOWN.length);
});
test("what is counted never carries a search, a question or the settings in a link", () => {
  expect(
    tidy({
      $current_url: "https://x.test/play/a#ask=%22what%22",
      $referrer: "https://x.test/your-paper?q=my+search",
      $pathname: "/play/a",
      n: 3,
      language: "hi-IN",
    }),
  ).toEqual({
    $current_url: "https://x.test/play/a",
    $referrer: "https://x.test/your-paper",
    $pathname: "/play/a",
    n: 3,
    language: "hi-IN",
  });
});
