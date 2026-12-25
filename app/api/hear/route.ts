import { allowed } from "../../../lib/ask";
import { PLAYS } from "../../../lib/plays";
import { LANGUAGES, speakStream, translate, type Language } from "../../../lib/sarvam";

export const maxDuration = 60;

/**
 * Reads one step of a paper's walk aloud, in any language Bulbul speaks. The words are looked up here,
 * from the paper's own file, so this cannot be made to speak other text.
 */
export async function GET(request: Request) {
  const q = new URL(request.url).searchParams, language = q.get("language") ?? "";
  const part = PLAYS.find((p) => p.slug === q.get("paper"))?.parts.find((x) => x.id === q.get("part") && !x.like && x.say);
  if (!part || !(language in LANGUAGES)) return new Response("There is no such step.", { status: 404 });
  if (!allowed(request)) return new Response("Too many requests. Wait a minute.", { status: 429 });
  try {
    // "224 × 224" is written for the eye. Said aloud it is "224 by 224".
    const english = `${part.name}. ${part.say}`.replaceAll("×", " by ");
    const text = language === "en-IN" ? english : await translate(english, language as Language);
    // A step's words never change, so the sound is kept for a month and a step that was heard once costs nothing the next time.
    // ponytail: a sound that breaks off halfway could be kept too. Check the length before keeping it if learners report cut-off steps.
    return new Response(await speakStream(text, language as Language), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=86400, s-maxage=2592000" } });
  } catch (e) { console.error("Could not read a step aloud:", e); return new Response("The voice did not answer. The words are on the page.", { status: 502 }); }
}
