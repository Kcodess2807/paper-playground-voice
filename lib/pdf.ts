const PAGES = 80, MEGABYTES = 50;

/** Brings a paper straight from arXiv to this device. */
export async function fetchPaper(id: string, tell: (s: string) => void) {
  const r = await fetch(`https://arxiv.org/pdf/${id}`); if (!r.ok || !r.body) throw new Error(`arXiv answered ${r.status}`);
  const all = +(r.headers.get("content-length") ?? 0), parts: Uint8Array<ArrayBuffer>[] = [], from = r.body.getReader(); let got = 0;
  for (;;) { const { done, value } = await from.read(); if (done) break; parts.push(value); got += value.length; if (got > MEGABYTES * 1e6) { from.cancel(); break; } tell(`Getting the paper from arXiv${all ? `, ${Math.min(100, Math.round((got / all) * 100))}%` : ""}`); }
  return new File(parts, `${id.replace("/", "-")}.pdf`, { type: "application/pdf" });
}

/** Reads the words out of a PDF, in the browser. The file is never sent anywhere. */
export async function words(file: File, tell: (s: string) => void) {
  if (file.size > MEGABYTES * 1e6) throw new Error(`That file is over ${MEGABYTES} MB. Try a version without large images.`);
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdf.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
  const task = pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  try {
    const doc = await task.promise, pages: string[] = [], n = Math.min(doc.numPages, PAGES);
    for (let i = 1; i <= n; i++) {
      tell(`Reading page ${i} of ${n}`);
      pages.push((await (await doc.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str + (x.hasEOL ? "\n" : "") : "")).join(""));
    }
    if (pages.join("").trim().length < 500) throw new Error("This PDF has pictures of pages but no text we can read. Try the version from the publisher or arXiv.");
    // Many PDFs carry their own title. Ones left by a word processor, such as "paper.dvi" or "Microsoft Word - draft", are no use.
    const named = ((await doc.getMetadata().catch(() => undefined))?.info as { Title?: unknown } | undefined)?.Title, title = typeof named === "string" && named.trim().length > 7 && named.length < 200 && !/\.(?:pdf|dvi|tex|docx?)$|^(?:Microsoft Word|untitled)/i.test(named.trim()) ? named.trim() : undefined;
    return { pages, title };
  } catch (e) {
    const name = (e as Error).name;
    if (name === "PasswordException") throw new Error("This PDF is locked with a password. Save an unlocked copy and try that.");
    if (name === "InvalidPDFException") throw new Error("That file isn't a PDF we can open. Choose the paper's PDF.");
    throw e;
  } finally { task.destroy(); }
}

const kept = new Map<string, Promise<string[]>>();
/** The pages of a paper on arXiv, fetched and read once and kept while the tab is open. */
export function arxivPages(id: string) {
  let pages = kept.get(id);
  if (!pages) { pages = fetchPaper(id, () => {}).then((file) => words(file, () => {})).then((r) => r.pages); pages.catch(() => kept.delete(id)); kept.set(id, pages); }
  return pages;
}
