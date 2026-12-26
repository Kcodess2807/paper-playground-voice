/** Reads a reply that comes as one JSON object a line, and hands over each one as it arrives, so the page can act on the first without waiting for the rest. */
export async function eachLine<T>(r: Response, take: (o: T) => void) {
  const lines = r.body!.pipeThrough(new TextDecoderStream()).getReader();
  for (let kept = "", over = false; !over; ) { const { value, done } = await lines.read(); const all = (kept + (value ?? "")).split("\n"); kept = done ? "" : all.pop()!; over = done; for (const l of all) if (l.trim()) take(JSON.parse(l)); }
}
