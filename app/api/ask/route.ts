import { z } from "zod";
import { allowed, answer, lines, sayLink } from "../../../lib/ask";
import { LANGUAGES } from "../../../lib/sarvam";

export const maxDuration = 60;
const Pages = z.array(z.string().max(40_000)).min(1).max(80), Parts = z.array(z.string().max(200)).max(20);
const sorry = (problem: string, status: number) => Response.json({ problem }, { status });

/** A learner's question about one paper, spoken or typed, with the paper's pages as the browser read them. Answers with the paper's own sentences. */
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
  const spoken = audio instanceof Blob && audio.size > 0;
  if (!spoken && !question) return sorry("Ask a question first.", 400);
  try {
    const a = await answer(lines(read.data), spoken ? { audio, parts } : { question, parts });
    // How long each step took, where the browser's network panel shows it.
    const timing = ["hear", "find", "translate"].map((step, i) => `${step};dur=${Math.round((a.took[i] ?? 0) * 1000)}`).join(", ");
    return Response.json({ heard: a.heard.text, quotes: a.quotes, reply: a.reply, language: a.language, named: LANGUAGES[a.language], part: a.part, through: a.through, say: sayLink(a.spoken, a.language) }, { headers: { "Server-Timing": timing } });
  } catch (e) {
    console.error("Could not answer:", e);
    const why = (e as Error).message;
    if (why === "No question was heard.") return sorry("We could not hear a question in that. Try again, a little closer to the microphone.", 400);
    // These three will not get better by trying again, so the learner is told what is wrong. None of them shows the key.
    if (why.startsWith("SARVAM_API_KEY is not set")) return sorry("Asking is not switched on here yet: this server has no Sarvam key.", 503);
    if (/answered 40[13]/.test(why)) return sorry("Sarvam refused this server's key, so it cannot answer right now.", 503);
    if (why.includes("answered 429")) return sorry("A lot of people are asking right now. Try again in a few seconds.", 503);
    if (why.includes("answered 402")) return sorry("This site's Sarvam credit has run out, so it cannot answer right now.", 503);
    return sorry("Sarvam's models did not answer in time. Try again in a moment.", 502);
  }
}
