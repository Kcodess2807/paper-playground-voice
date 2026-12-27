import { z } from "zod";
import { type Answer, refused, answer, lines, sayLink, trouble, weight } from "../../../lib/ask";
import { LANGUAGES, decide, dictate, identify, think, translate } from "../../../lib/sarvam";

export const maxDuration = 60;
const Pages = z.array(z.string().max(40_000)).min(1).max(80), Parts = z.array(z.string().max(200)).max(20), Before = z.object({ q: z.string().min(1).max(300), a: z.string().min(1).max(700) });
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** A learner's question about one paper, spoken or typed, with the paper's pages as the browser read them. Answers with the paper's own sentences. */
/** Asked for when the talk button is first pressed, so the server is awake by the time the speaker lets go. */
export const GET = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (+(request.headers.get("content-length") ?? 0) > 3_000_000) return sorry("That is too much to send at once. Ask in under 20 seconds.", 413);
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
  // A question tapped from a list is in English whatever the asker reads, so the page says which language to answer in.
  const named = String(form.get("language") ?? ""), language = named in LANGUAGES ? (named as keyof typeof LANGUAGES) : undefined;
  const spoken = audio instanceof Blob && audio.size > 0;
  if (!spoken && !question) return sorry("Ask a question first.", 400);
  const no = refused(request, undefined, weight(read.data));
  if (no) return sorry(no, 429);
  try {
    // Up to three lines: what was heard, the answer, then the answer with the paper's sentence in the asker's language. The page shows each as it comes, with how long each of Sarvam's models took.
    const told: object[] = [], line = (o: object) => new TextEncoder().encode(JSON.stringify(o) + "\n");
    let push = (_: object) => {}, wake = () => {};
    const some = new Promise<void>((r) => (wake = r)), tell = (o: object) => { told.push(o); push(o); wake(); };
    const shape = (a: Answer) => ({ heard: a.heard.text, quotes: a.quotes, reply: a.reply, language: a.language, named: LANGUAGES[a.language], part: a.part, through: a.through, near: a.near, checked: a.checked, took: a.took, say: sayLink(a.spoken, a.language) });
    const hear = async (...a: Parameters<typeof dictate>) => { const t = Date.now(), h = await dictate(...a); if (h.text) tell({ heard: h.text, took: [(Date.now() - t) / 1000] }); return h; };
    const whole = answer(lines(read.data), spoken ? { audio, parts, before } : { question, parts, before, language }, { identify, listen: hear, think, translate, check: decide }, (a) => tell(shape(a)));
    // Nothing is sent until something is known, so a question that was not heard still comes back as an error with its status.
    await Promise.race([some, whole]);
    return new Response(new ReadableStream({ async start(c) {
      for (const o of told) c.enqueue(line(o));
      push = (o) => c.enqueue(line(o));
      // If it fails from here on, the page keeps what it has and is told why there is no more.
      await whole.then((a) => c.enqueue(line(shape(a))), (e) => { console.error("Could not finish an answer:", e); c.enqueue(line({ problem: trouble(e)[0] })); });
      c.close();
    } }), { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  } catch (e) {
    console.error("Could not answer:", e);
    return sorry(...trouble(e));
  }
}
