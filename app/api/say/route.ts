import { refused, sayRequest } from "../../../lib/ask";
import { speakStream } from "../../../lib/sarvam";

export const maxDuration = 60;

/** Speaks one reply. Only links that /api/ask made work here, so this cannot be used to speak other text. */
export async function GET(request: Request) {
  const asked = sayRequest(new URL(request.url).searchParams);
  if (!asked) return new Response("This link is too old. Ask the question again.", { status: 403 });
  const no = refused(request);
  if (no) return new Response(no, { status: 429 });
  try {
    // The sound is passed on while Bulbul is still making it, so it starts playing in about a second.
    return new Response(await speakStream(asked.text, asked.language), {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=3600, s-maxage=86400" },
    });
  } catch (e) {
    console.error("Could not speak:", e);
    return new Response("The voice did not answer. The written reply is above.", { status: 502 });
  }
}
