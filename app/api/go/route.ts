import { z } from "zod";
import { allowed, trouble } from "../../../lib/ask";
import { command } from "../../../lib/go";

export const maxDuration = 60;
const Here = z.object({ page: z.string().max(200), pick: z.record(z.string().max(40), z.number()).optional(), at: z.string().max(60).optional() });
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** Something said to the site, with the page it was said on. Answers with the one thing to do, chosen from a fixed list, and a spoken reply. */
export async function POST(request: Request) {
  if (+(request.headers.get("content-length") ?? 0) > 3_000_000) return sorry("That is too much to send at once. Speak for under 20 seconds.", 413);
  if (!allowed(request)) return sorry("That is a lot of questions in a short time. Wait a minute and ask again.", 429);
  let audio: unknown, here: unknown, text = "";
  try { const form = await request.formData(); audio = form.get("audio"); text = String(form.get("text") ?? "").trim().slice(0, 300); here = JSON.parse(String(form.get("here"))); } catch { return sorry("What you said did not arrive whole. Try again.", 400); }
  const where = Here.safeParse(here);
  if (!where.success || (!text && (!(audio instanceof Blob) || !audio.size))) return sorry("What you said did not arrive whole. Try again.", 400);
  try { return Response.json(await command(text || (audio as Blob), where.data)); } catch (e) { console.error("Could not follow a spoken command:", e); return sorry(...trouble(e)); }
}
