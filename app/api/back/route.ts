import { z } from "zod";
import { allowed, trouble } from "../../../lib/ask";
import { back } from "../../../lib/back";

export const maxDuration = 60;
const Steps = z.array(z.string().max(60)).min(1).max(20);
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** Asked for when the button is first pressed, so the server is awake by the time the speaker lets go. */
export const GET = () => new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/** A paper explained back by a learner, spoken or typed. Answers with which steps of the walk they covered. */
export async function POST(request: Request) {
  if (+(request.headers.get("content-length") ?? 0) > 3_000_000) return sorry("That is too much to send at once. Speak for under 20 seconds.", 413);
  if (!allowed(request)) return sorry("That is a lot of tries in a short time. Wait a minute and try again.", 429);
  let audio: unknown, steps: unknown, text = "", paper = "";
  try { const form = await request.formData(); audio = form.get("audio"); text = String(form.get("text") ?? "").trim().slice(0, 600); paper = String(form.get("paper") ?? "").slice(0, 60); steps = JSON.parse(String(form.get("steps"))); } catch { return sorry("What you said did not arrive whole. Try again.", 400); }
  const walked = Steps.safeParse(steps);
  if (!walked.success || (!text && (!(audio instanceof Blob) || !audio.size))) return sorry("What you said did not arrive whole. Try again.", 400);
  try { return Response.json(await back(text || (audio as Blob), paper, walked.data)); }
  catch (e) {
    if ((e as Error).message === "No such paper.") return sorry("We do not have this paper's steps. Open the paper again.", 404);
    console.error("Could not check an explanation:", e);
    const [problem, status] = trouble(e);
    return sorry(problem.replace("hear a question in that", "hear an explanation in that"), status);
  }
}
