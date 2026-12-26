import { z } from "zod";
import { type Answer, allowed, answer, lines, sayLink, trouble } from "../../../lib/ask";
import { LANGUAGES } from "../../../lib/sarvam";

export const maxDuration = 60;
const Pages = z.array(z.string().max(40_000)).min(1).max(80), Parts = z.array(z.string().max(200)).max(20), Before = z.object({ q: z.string().min(1).max(300), a: z.string().min(1).max(700) });
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** A learner's question about one paper, spoken or typed, with the paper's pages as the browser read them. Answers with the paper's own sentences. */
/** Asked for when the talk button is first pressed, so the server is awake by the time the speaker lets go. */
export const GET = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (+(request.headers.get("content-length") ?? 0) > 3_000_000) return sorry("That is too much to send at once. Ask in under 20 seconds.", 413);
  if (!allowed(request)) return sorry("That is a lot of questions in a short time. Wait a minute and ask again.", 429);
  let form: FormData, pages: unknown;
  try { form = await request.formData(); pages = JSON.parse(String(form.get("pages"))); } catch { return sorry("The question did not arrive whole. Try again.", 400); }
  const read = Pages.safeParse(pages), audio = form.get("audio"), question = String(form.get("question") ?? "").trim().slice(0, 300);
  if (!read.success) return sorry("We need the paper's pages to answer from. Open the paper again.", 400);
  // The parts of the 3D model beside the panel, when the question comes from a paper's 3D page.
  let parts: string[] = [];
  try { parts = Parts.parse(JSON.parse(String(form.get("parts") ?? "[]"))); } catch { /* Without them the answer still comes, it just lights no part. */ }
  // The question asked just before, when there was one, so a follow-up can be understood. A broken one is left out.
  let before: z.infer<typeof Before> | undefined;
  try { before = form.has("before") ? Before.parse(JSON.parse(String(form.get("before")))) : undefined; } catch { /* The question is answered on its own. */ }
  const spoken = audio instanceof Blob && audio.size > 0;
  if (!spoken && !question) return sorry("Ask a question first.", 400);
  try {
    // Two lines when the paper's sentence needs translating: the answer, then the answer with that sentence in the asker's language. The page shows and speaks the first without waiting for the second.
    let tell = (_: Answer) => {};
    const first = new Promise<Answer>((r) => (tell = r)), whole = answer(lines(read.data), spoken ? { audio, parts, before } : { question, parts, before }, undefined, tell), start = await Promise.race([first, whole]);
    const line = (a: Answer) => new TextEncoder().encode(JSON.stringify({ heard: a.heard.text, quotes: a.quotes, reply: a.reply, language: a.language, named: LANGUAGES[a.language], part: a.part, through: a.through, say: sayLink(a.spoken, a.language) }) + "\n");
    // How long each step took, where the browser's network panel shows it.
    const timing = ["hear", "find", "translate"].flatMap((step, i) => (start.took[i] === undefined ? [] : [`${step};dur=${Math.round(start.took[i] * 1000)}`])).join(", ");
    return new Response(new ReadableStream({ async start(c) {
      c.enqueue(line(start));
      // The page already has the answer. If the translation fails now, it keeps the paper's sentence as it is.
      if (start.took.length < 3) await whole.then((a) => c.enqueue(line(a)), (e) => console.error("Could not finish an answer:", e));
      c.close();
    } }), { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no", "Server-Timing": timing } });
  } catch (e) {
    console.error("Could not answer:", e);
    return sorry(...trouble(e));
  }
}
