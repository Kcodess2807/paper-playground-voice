// Asks real papers questions whose answers we know, through the same code the site runs, and counts how many come back right.
//   node --env-file=.env scripts/try-papers.ts <folder of PDFs> [out.json]
// The questions are in scripts/paper-questions.json. Each names its paper: an arXiv number, so 2407.21783 is read from
// <folder>/2407.21783.pdf, or "glove" for the GloVe paper. "where" says where the answer sits: early (in the first 15 pages),
// late (after them, which the site could not see before 27 December 2026) or none (the paper does not say).
// "answer" is a pattern the right sentence or reply must hold. A question with none is right when no sentence is shown as
// the answer: either nothing is quoted, or the sentences are marked as only the closest the paper comes.
import { readFileSync, writeFileSync } from "node:fs";
import { answer, lines, type Line } from "../lib/ask.ts";
import { decide, identify, think } from "../lib/sarvam.ts";

const [folder, out] = process.argv.slice(2);
const items: { paper: string; where: string; question: string; answer?: string }[] = JSON.parse(
  readFileSync(new URL("./paper-questions.json", import.meta.url), "utf8"),
);
const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs"),
  read = new Map<string, Line[]>(),
  rows: object[] = [],
  by: Record<string, [number, number]> = {};
for (const it of items) {
  if (!read.has(it.paper)) {
    // The same reading the upload page does in the browser, and its limit of 80 pages.
    const doc = await pdf.getDocument({ data: new Uint8Array(readFileSync(`${folder}/${it.paper}.pdf`)), verbosity: 0 }).promise,
      pages: string[] = [];
    for (let i = 1; i <= Math.min(doc.numPages, 80); i++)
      pages.push(
        (await (await doc.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : "") : "")).join(""),
      );
    read.set(it.paper, lines(pages));
  }
  const began = Date.now();
  // The sentence is not put into the asker's language here: that step changes nothing about which sentences are chosen.
  const a = await answer(
    read.get(it.paper)!,
    { question: it.question },
    { identify, listen: async () => ({ text: "", language: null }), think, translate: async (t: string) => t, check: decide },
  ).catch((e) => ({ error: String(e) }));
  const gold = it.answer ? new RegExp(it.answer, "i") : undefined;
  const right =
    "error" in a
      ? false
      : gold
        ? !a.near && a.quotes.length > 0 && (a.quotes.some((q) => gold.test(q.text)) || gold.test(a.reply))
        : !a.quotes.length || !!a.near;
  (by[it.where] ??= [0, 0])[1]++;
  if (right) by[it.where][0]++;
  rows.push({
    ...it,
    right,
    seconds: (Date.now() - began) / 1000,
    ...("error" in a
      ? a
      : { near: a.near, checked: a.checked, pages: a.quotes.map((q) => q.page), quotes: a.quotes.map((q) => q.text), reply: a.reply }),
  });
  console.log(
    right ? "right" : "WRONG",
    it.paper,
    it.where,
    "error" in a ? a.error : `${a.near ? "(closest only) " : ""}${a.reply.slice(0, 110)}`,
  );
}
if (out) writeFileSync(out, JSON.stringify(rows, null, 1));
console.log(
  Object.entries(by)
    .map(([k, [n, of]]) => `${k}: ${n} of ${of}`)
    .join(", "),
  `| in all ${Object.values(by).reduce((n, b) => n + b[0], 0)} of ${items.length}`,
);
