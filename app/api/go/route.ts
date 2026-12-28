import { z } from "zod";
import { refused, trouble } from "../../../lib/ask";
import { command } from "../../../lib/go";
import { awake, inLines, sorry, tooBig } from "../../../lib/reply";

export const maxDuration = 60;
export const GET = awake;

const Here = z.object({
  page: z.string().max(200),
  pick: z.record(z.string().max(40), z.number()).optional(),
  at: z.string().max(60).optional(),
});
const BROKEN = "What you said did not arrive whole. Try again.";

/** Something said to the site, with the page it was said on. Answers with the one thing to do, chosen from a fixed list, and a spoken reply. */
export async function POST(request: Request) {
  if (tooBig(request)) return sorry("That is too much to send at once. Speak for under 20 seconds.", 413);
  let audio: unknown,
    here: unknown,
    text = "";
  try {
    const form = await request.formData();
    audio = form.get("audio");
    text = String(form.get("text") ?? "")
      .trim()
      .slice(0, 300);
    here = JSON.parse(String(form.get("here")));
  } catch {
    return sorry(BROKEN, 400);
  }

  const where = Here.safeParse(here),
    said = text || (audio instanceof Blob && audio.size > 0 ? audio : undefined);
  if (!where.success || !said) return sorry(BROKEN, 400);
  const no = refused(request);
  if (no) return sorry(no, 429);
  try {
    // Two lines when the reply needs translating: what to do, then what to say. The page acts on the first without waiting for the second.
    let start = {};
    return await inLines(
      (tell) =>
        command(said, where.data, undefined, (first) => {
          start = first;
          tell(first);
        }),
      // The page has already acted. It gets an empty reply and stays as it is.
      (e) => {
        console.error("Could not make the spoken reply:", e);
        return { ...start, reply: "" };
      },
    );
  } catch (e) {
    console.error("Could not follow a spoken command:", e);
    return sorry(...trouble(e));
  }
}
