import { z } from "zod";
import { allowed, trouble } from "../../../lib/ask";
import { command } from "../../../lib/go";

export const maxDuration = 60;
const Here = z.object({ page: z.string().max(200), pick: z.record(z.string().max(40), z.number()).optional(), at: z.string().max(60).optional() });
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** Asked for when the talk button is first pressed, so the server is awake by the time the speaker lets go. */
export const GET = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** Something said to the site, with the page it was said on. Answers with the one thing to do, chosen from a fixed list, and a spoken reply. */
export async function POST(request: Request) {
  if (+(request.headers.get("content-length") ?? 0) > 3_000_000) return sorry("That is too much to send at once. Speak for under 20 seconds.", 413);
  if (!allowed(request)) return sorry("That is a lot of questions in a short time. Wait a minute and ask again.", 429);
  let audio: unknown, here: unknown, text = "";
  try { const form = await request.formData(); audio = form.get("audio"); text = String(form.get("text") ?? "").trim().slice(0, 300); here = JSON.parse(String(form.get("here"))); } catch { return sorry("What you said did not arrive whole. Try again.", 400); }
  const where = Here.safeParse(here);
  if (!where.success || (!text && (!(audio instanceof Blob) || !audio.size))) return sorry("What you said did not arrive whole. Try again.", 400);
  try {
    // Two lines when the reply needs translating: what to do, then what to say. The page acts on the first without waiting for the second.
    let tell = (_: object) => {};
    const first = new Promise<object>((r) => (tell = r)), whole = command(text || (audio as Blob), where.data, undefined, tell), start = await Promise.race([first, whole]);
    if ("reply" in start) return Response.json(start);
    const line = (o: object) => new TextEncoder().encode(JSON.stringify(o) + "\n");
    return new Response(new ReadableStream({ async start(c) {
      c.enqueue(line(start));
      // The page has already acted. If the reply fails now, it gets an empty one and stays as it is.
      c.enqueue(line(await whole.catch((e) => { console.error("Could not make the spoken reply:", e); return { ...start, reply: "" }; })));
      c.close();
    } }), { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  } catch (e) { console.error("Could not follow a spoken command:", e); return sorry(...trouble(e)); }
}
