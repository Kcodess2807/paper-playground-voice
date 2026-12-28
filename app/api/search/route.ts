import { ask, parse } from "../../../lib/arxiv";

// arXiv asks for one request at a time, at least three seconds apart.
// ponytail: this queue is per server, so several busy servers could ask more often. Use a shared store if the site gets that popular.
const GAP = 3000,
  MOST = 4;
let line: Promise<unknown> = Promise.resolve(),
  waiting = 0,
  last = 0;

/** Passes a search on to arXiv, which does not answer web pages directly. */
export async function GET(request: Request) {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 200),
    query = ask(q);
  if (!query) return Response.json({ problem: "Type a few words of the title or topic." }, { status: 400 });
  if (waiting >= MOST)
    return Response.json({ problem: "Many people are searching right now. Try again in a few seconds." }, { status: 429 });
  waiting++;
  const job = line.then(async () => {
    await new Promise((r) => setTimeout(r, last + GAP - Date.now()));
    try {
      const r = await fetch(`https://export.arxiv.org/api/query?${query}`, { signal: AbortSignal.timeout(12000), cache: "no-store" });
      if (!r.ok) throw new Error(`arXiv answered ${r.status}`);
      return parse(await r.text());
    } finally {
      last = Date.now();
      waiting--;
    }
  });
  line = job.catch(() => {});
  try {
    // arXiv updates once a day, so the same search is answered from Vercel's copy until then.
    return Response.json({ papers: await job }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
  } catch (e) {
    console.error("arXiv search failed:", e);
    return Response.json({ problem: "arXiv did not answer. Try again in a moment, or choose a PDF." }, { status: 502 });
  }
}
