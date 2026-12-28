import { z } from "zod";
import { refused, trouble } from "../../../lib/ask";
import { back } from "../../../lib/back";

export const maxDuration = 60;
const Steps = z.array(z.string().max(60)).min(1).max(20);
/** The points of a paper the learner brought, as /api/points found them: a name, and the paper's own sentences for it. */
const Points = z.array(z.object({ name: z.string().min(1).max(60), say: z.string().min(20).max(1200) })).min(2).max(5);
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** Asked for when the button is first pressed, so the server is awake by the time the speaker lets go. */
export const GET = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** A paper explained back by a learner, spoken or typed. Answers with which steps of the walk they covered. */
export async function POST(request: Request) {
  if (+(request.headers.get("content-length") ?? 0) > 3_000_000) return sorry("That is too much to send at once. Speak for under a minute.", 413);
  let audio: Blob[] = [], steps: unknown, text = "", paper = "", points: unknown, title = "";
  try { const form = await request.formData(); /* A long explanation comes as a few pieces, each short enough for Sarvam to hear. */ audio = form.getAll("audio").filter((clip): clip is File => clip instanceof Blob && clip.size > 0).slice(0, 4); text = String(form.get("text") ?? "").trim().slice(0, 1500); paper = String(form.get("paper") ?? "").slice(0, 60); points = form.has("points") ? JSON.parse(String(form.get("points"))) : undefined; title = String(form.get("title") ?? "").trim().slice(0, 200) || "this paper"; steps = points ? ["own"] : JSON.parse(String(form.get("steps"))); } catch { return sorry("What you said did not arrive whole. Try again.", 400); }
  const walked = Steps.safeParse(steps), own = points === undefined ? undefined : Points.safeParse(points);
  if (!walked.success || (own && !own.success) || (!text && !audio.length)) return sorry("What you said did not arrive whole. Try again.", 400);
  const no = refused(request);
  if (no) return sorry(no, 429);
  try {
    // Up to three lines: what was heard, the marks Prism is sure of, then all the marks. The page shows each as it comes, because the last takes seconds.
    const early: object[] = []; let came = () => {}, tell = (o: object) => { early.push(o); came(); };
    const first = new Promise<void>((r) => (came = r)), whole = back(text || audio, paper, walked.data, undefined, (heard, language) => tell({ heard, language }), own?.success ? { title, parts: own.data } : undefined, (sure, open) => tell({ sure, open }));
    // A fault before anything was sent is answered with its own status, below.
    await Promise.race([first, whole]);
    const line = (o: object) => new TextEncoder().encode(JSON.stringify(o) + "\n");
    return new Response(new ReadableStream({ async start(c) {
      for (const o of early) c.enqueue(line(o));
      tell = (o) => c.enqueue(line(o));
      c.enqueue(line(await whole.catch((e) => { console.error("Could not check an explanation:", e); return { problem: trouble(e)[0] }; })));
      c.close();
    } }), { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
  }
  catch (e) {
    if ((e as Error).message === "No such paper.") return sorry("We do not have this paper's steps. Open the paper again.", 404);
    console.error("Could not check an explanation:", e);
    const [problem, status] = trouble(e);
    return sorry(problem.replace("hear a question in that", "hear an explanation in that"), status);
  }
}
