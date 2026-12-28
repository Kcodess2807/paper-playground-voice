// Asks a real paper a real question, end to end, without the website.
//   node --env-file=.env scripts/try-ask.ts <paper.pdf> <question in words, or an audio file> [where to save the spoken reply, an MP3 file]
import { readFileSync, writeFileSync } from "node:fs";
import { answer, fit, lines } from "../lib/ask.ts";
import { speakStream } from "../lib/sarvam.ts";

const [pdfPath, asked, out] = process.argv.slice(2);
const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
const doc = await pdf.getDocument({ data: new Uint8Array(readFileSync(pdfPath)), verbosity: 0 }).promise,
  pages: string[] = [];
// The same reading the upload page does in the browser.
for (let i = 1; i <= doc.numPages; i++)
  pages.push((await (await doc.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : "") : "")).join(""));
const all = lines(pages);
console.log(`${pages.length} pages, ${all.length} sentences, ${fit(all).length} sent`);
const isFile = /\.(wav|webm|mp3|ogg|m4a)$/i.test(asked),
  start = Date.now();
const a = await answer(
  all,
  isFile ? { audio: new Blob([readFileSync(asked)], { type: asked.endsWith(".webm") ? "audio/webm" : "audio/wav" }) } : { question: asked },
);
console.log(
  `${((Date.now() - start) / 1000).toFixed(1)} s in all. Hearing, finding, translating: ${a.took.map((s) => s.toFixed(1)).join(", ")} s`,
);
console.log("Heard:", a.heard.text, `(${a.heard.language})`);
for (const q of a.quotes) console.log(`Page ${q.page}: ${q.text}${q.translated ? `\n  In ${a.language}: ${q.translated}` : ""}`);
console.log("Reply:", a.reply, a.through ? `(looked at pages 1 to ${a.through} only)` : "");
if (out) {
  const t = Date.now();
  writeFileSync(out, Buffer.from(await new Response(await speakStream(a.spoken, a.language)).arrayBuffer()));
  console.log(`Spoken in ${((Date.now() - t) / 1000).toFixed(1)} s: ${a.spoken}`);
}
