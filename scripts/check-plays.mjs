// Checks every quote and number in papers/*/play.json against the paper's own PDF, and every papers/*/deeper.json against the papers it cites and what its program prints (set PYTHON to one that has NumPy): node scripts/check-plays.mjs, or name the papers to check only those
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { bare, faults, PlaySchema } from "../lib/play.ts";

const pages = async (id, pdf = `https://arxiv.org/pdf/${id}`) => {
  // A download that never ends would hold the whole check up, so each gets ten minutes. The largest PDF here is tens of megabytes.
  const r = await fetch(pdf, { signal: AbortSignal.timeout(600_000) });
  if (!r.ok) throw new Error(`${r.status} for ${pdf}`);
  const doc = await getDocument({ data: new Uint8Array(await r.arrayBuffer()), verbosity: 0 }).promise,
    all = [];
  for (let i = 1; i <= Math.min(80, doc.numPages); i++)
    all.push((await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str + (x.hasEOL ? "\n" : "")).join(""));
  return all;
};
let bad = 0,
  done = 0;
const only = process.argv.slice(2),
  queue = readdirSync("papers").filter((s) => existsSync(`papers/${s}/play.json`) && (!only.length || only.includes(s)));
// A misspelt name would otherwise check nothing and still pass.
const unknown = only.filter((s) => !queue.includes(s));
if (unknown.length) {
  console.error("No such paper:", unknown.join(", "));
  process.exit(1);
}
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let slug; (slug = queue.shift());) {
      const file = `papers/${slug}/play.json`;
      const play = PlaySchema.parse(JSON.parse(readFileSync(file, "utf8"))),
        found = faults(play, await pages(play.arxiv, play.pdf), play.by && (await pages(play.by.arxiv)));
      if (play.code && !(await fetch(play.code.url, { headers: { "user-agent": "Mozilla/5.0" } }).catch(() => ({ ok: false }))).ok)
        found.push(`code: ${play.code.url} does not open`);
      if (existsSync(`papers/${slug}/deeper.json`)) {
        const deep = JSON.parse(readFileSync(`papers/${slug}/deeper.json`, "utf8")),
          same = (s) => s.replace(/\r/g, "").trimEnd();
        for (const l of deep.later)
          if (!bare((await pages(l.arxiv))[l.page - 1]).includes(bare(l.quote)))
            found.push(`${l.arxiv} page ${l.page} does not say “${l.quote.slice(0, 60)}”`);
        if (
          same(execFileSync(process.env.PYTHON ?? "python", [`papers/${slug}/deeper.py`], { encoding: "utf8", timeout: 120000 })) !==
          same(deep.prints)
        )
          found.push("deeper.py prints something else");
      }
      console.log(
        slug,
        found.length
          ? found
          : `fine: ${play.parts.filter((p) => p.quote).length} parts, ${play.results.length} results and ${play.knobs.filter((k) => k.why).length} reasons match the paper`,
      );
      bad += found.length;
      done++;
    }
  }),
);
// When every paper passes, the day is written down, and each paper's page shows it under "How this page was checked".
if (!bad && !only.length)
  writeFileSync("data/checked.json", JSON.stringify({ on: new Date().toISOString().slice(0, 10), papers: done }) + "\n");
process.exit(bad ? 1 : 0);
