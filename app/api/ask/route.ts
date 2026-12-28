import { z } from "zod";
import { type Answer, answer, lines, refused, sayLink, trouble } from "../../../lib/ask";
import { awake, inLines, sorry, tooBig } from "../../../lib/reply";
import { LANGUAGES, type Language, decide, dictate, identify, think, translate } from "../../../lib/sarvam";

export const maxDuration = 60;
export const GET = awake;

const Pages = z.array(z.string().max(40_000)).min(1).max(80);
const Parts = z.array(z.string().max(200)).max(20);
const Before = z.object({ q: z.string().min(1).max(300), a: z.string().min(1).max(700) });

/** An extra the question can do without. One that is missing or broken is left out. */
function extra<T>(form: FormData, name: string, shape: z.ZodType<T>) {
  try {
    return shape.parse(JSON.parse(String(form.get(name))));
  } catch {
    return undefined;
  }
}

/** An answer as the page receives it. */
const shown = (a: Answer) => ({
  heard: a.heard.text,
  quotes: a.quotes,
  reply: a.reply,
  language: a.language,
  named: LANGUAGES[a.language],
  part: a.part,
  through: a.through,
  near: a.near,
  checked: a.checked,
  took: a.took,
  say: sayLink(a.spoken, a.language),
});

/** A learner's question about one paper, spoken or typed, with the paper's pages as the browser read them. Answers with the paper's own sentences. */
export async function POST(request: Request) {
  if (tooBig(request)) return sorry("That is too much to send at once. Ask in under 20 seconds.", 413);
  let form: FormData, pages: unknown;
  try {
    form = await request.formData();
    pages = JSON.parse(String(form.get("pages")));
  } catch {
    return sorry("The question did not arrive whole. Try again.", 400);
  }

  const read = Pages.safeParse(pages);
  if (!read.success) return sorry("We need the paper's pages to answer from. Open the paper again.", 400);
  const audio = form.get("audio"),
    spoken = audio instanceof Blob && audio.size > 0;
  const question = String(form.get("question") ?? "")
    .trim()
    .slice(0, 300);
  if (!spoken && !question) return sorry("Ask a question first.", 400);

  // The parts of the 3D model beside the panel, when the question comes from a paper's 3D page.
  const parts = extra(form, "parts", Parts) ?? [];
  // The question asked just before, when there was one, so a follow-up can be understood.
  const before = extra(form, "before", Before);
  // A question tapped from a list is in English whatever the asker reads, so the page says which language to answer in.
  const named = String(form.get("language") ?? ""),
    language = named in LANGUAGES ? (named as Language) : undefined;

  const no = refused(request);
  if (no) return sorry(no, 429);
  try {
    // Up to three lines: what was heard, the answer, then the answer with the paper's sentence in the asker's language, with how long each of Sarvam's models took.
    return await inLines(
      async (tell) => {
        const listen: typeof dictate = async (...said) => {
          const began = Date.now(),
            heard = await dictate(...said);
          if (heard.text) tell({ heard: heard.text, took: [(Date.now() - began) / 1000] });
          return heard;
        };
        const asked = spoken ? { audio, parts, before } : { question, parts, before, language };
        return shown(
          await answer(lines(read.data), asked, { identify, listen, think, translate, check: decide }, (first) => tell(shown(first))),
        );
      },
      (e) => {
        // The page keeps what it has and is told why there is no more.
        console.error("Could not finish an answer:", e);
        return { problem: trouble(e)[0] };
      },
    );
  } catch (e) {
    console.error("Could not answer:", e);
    return sorry(...trouble(e));
  }
}
