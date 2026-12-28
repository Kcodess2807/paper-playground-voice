import { z } from "zod";
import { refused, trouble } from "../../../lib/ask";
import { back } from "../../../lib/back";
import { awake, inLines, sorry, tooBig } from "../../../lib/reply";

export const maxDuration = 60;
export const GET = awake;

const Steps = z.array(z.string().max(60)).min(1).max(20);
/** The points of a paper the learner brought, as /api/points found them: a name, and the paper's own sentences for it. */
const Points = z
  .array(z.object({ name: z.string().min(1).max(60), say: z.string().min(20).max(1200) }))
  .min(2)
  .max(5);
const BROKEN = "What you said did not arrive whole. Try again.";

/** What was sent, or nothing when it cannot be read or a part is missing. */
async function read(request: Request) {
  try {
    const form = await request.formData();
    // A long explanation comes as a few pieces, each short enough for Sarvam to hear.
    const audio = form
      .getAll("audio")
      .filter((clip): clip is File => clip instanceof Blob && clip.size > 0)
      .slice(0, 4);
    const text = String(form.get("text") ?? "")
      .trim()
      .slice(0, 1500);
    if (!text && !audio.length) return undefined;
    const paper = String(form.get("paper") ?? "").slice(0, 60);
    if (!form.has("points")) return { said: text || audio, paper, steps: Steps.parse(JSON.parse(String(form.get("steps")))) };
    const title =
      String(form.get("title") ?? "")
        .trim()
        .slice(0, 200) || "this paper";
    return { said: text || audio, paper, steps: [], own: { title, parts: Points.parse(JSON.parse(String(form.get("points")))) } };
  } catch {
    return undefined;
  }
}

/** A paper explained back by a learner, spoken or typed. Answers with which steps of the walk they covered. */
export async function POST(request: Request) {
  if (tooBig(request)) return sorry("That is too much to send at once. Speak for under a minute.", 413);
  const sent = await read(request);
  if (!sent) return sorry(BROKEN, 400);
  const no = refused(request);
  if (no) return sorry(no, 429);
  try {
    // Up to three lines: what was heard, the marks Prism is sure of, then all the marks. The last takes seconds.
    return await inLines(
      (tell) =>
        back(
          sent.said,
          sent.paper,
          sent.steps,
          undefined,
          (heard, language) => tell({ heard, language }),
          sent.own,
          (sure, open) => tell({ sure, open }),
        ),
      (e) => {
        console.error("Could not check an explanation:", e);
        return { problem: trouble(e)[0] };
      },
    );
  } catch (e) {
    if ((e as Error).message === "No such paper.") return sorry("We do not have this paper's steps. Open the paper again.", 404);
    console.error("Could not check an explanation:", e);
    const [problem, status] = trouble(e);
    return sorry(problem.replace("hear a question in that", "hear an explanation in that"), status);
  }
}
