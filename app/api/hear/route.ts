import { refused } from "../../../lib/ask";
import { put, step, walkStep } from "../../../lib/hear";
import { LANGUAGES, speakStream, type Language } from "../../../lib/sarvam";

export const maxDuration = 60;
// A step's words never change, so what is made for it is kept for a month and costs nothing the next time.
const KEEP = { "Cache-Control": "public, max-age=86400, s-maxage=2592000" };

/**
 * Reads one step of a paper's walk aloud, in any language Bulbul speaks. The words are looked up here,
 * from the paper's own file, so this cannot be made to speak other text.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams,
    language = q.get("language") ?? "",
    english = q.has("walk") ? await walkStep(q.get("walk"), q.get("part")) : step(q.get("paper"), q.get("part"));
  if (!english || !(language in LANGUAGES)) return new Response("There is no such step.", { status: 404 });
  const no = refused(request);
  if (no) return new Response(no, { status: 429 });
  try {
    const text = await put(english, language as Language);
    // ponytail: a sound that breaks off halfway could be kept too. Check the length before keeping it if learners report cut-off steps.
    return new Response(await speakStream(text, language as Language), { headers: { "Content-Type": "audio/mpeg", ...KEEP } });
  } catch (e) {
    console.error("Could not read a step aloud:", e);
    return new Response("The voice did not answer. The words are on the page.", { status: 502 });
  }
}
