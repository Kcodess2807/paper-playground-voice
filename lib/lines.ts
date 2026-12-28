/** Reads a reply that comes as one JSON object a line, and hands over each one as it arrives, so the page can act on the first without waiting for the rest. */
export async function eachLine<T>(r: Response, take: (o: T) => void) {
  const lines = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  for (let kept = "", over = false; !over;) {
    const { value, done } = await lines.read();
    const all = (kept + (value ?? "")).split("\n");
    kept = done ? "" : all.pop()!;
    over = done;
    for (const l of all) if (l.trim()) take(JSON.parse(l));
  }
}

/** The part of a paper that goes with a request: all 80 pages we read of nearly every paper. The server drops the reference list and sends the model up to 400,000 characters of sentences. The routes turn away a page longer than this. */
export function share(pages: string[], most = 700_000, page = 40_000) {
  let size = 0;
  return pages.filter((p) => (size += p.length) <= most || size === p.length).map((p) => p.slice(0, page));
}
