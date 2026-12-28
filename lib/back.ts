import { TERMS, names, sayLink, written } from "./ask.ts";
import { numbers } from "./go.ts";
import { put } from "./hear.ts";
import { whole } from "./play.ts";
import { PLAYS } from "./plays.ts";
import { mark } from "./mark.ts";
import { LANGUAGES, decide, dictate, type listen, think, translate, type Language } from "./sarvam.ts";

/**
 * A long explanation arrives as pieces of under 30 seconds, the longest clip Sarvam hears. They are heard at the same time and
 * joined in order. A piece with no words in it, such as a last fraction of a second, is left out.
 */
async function together(pieces: Promise<{ text: string; language: string | null }>[]) {
  const heard = await Promise.allSettled(pieces),
    whole = heard.flatMap((p) => (p.status === "fulfilled" && p.value.text?.trim() ? [p.value] : []));
  if (!whole.length) {
    const failed = heard.find((p) => p.status === "rejected");
    throw failed ? failed.reason : new Error("No question was heard.");
  }
  return { text: whole.map((p) => p.text.trim()).join(" "), language: whole[0].language };
}

/**
 * A learner says a paper back in their own words, spoken or typed, in any language we hear.
 * Sarvam Prism, with Sarvam 105B for the steps it is unsure of, is asked one thing only, step by step: does the explanation give this step's main idea?
 * What is said back is written here from those numbers, so the reply cannot say anything about the paper that we did not write.
 */
export async function back(
  said: Blob | Blob[] | string,
  paper: string,
  steps: string[],
  ai: {
    listen: typeof listen;
    think: typeof think;
    put: typeof put;
    english: (text: string, from: Language) => Promise<string>;
    decide?: typeof decide;
  } = {
    listen: dictate,
    think,
    decide,
    put,
    /** Mayura, the other way round: an explanation into English. */ english: (text: string, from: Language) =>
      translate(text.slice(0, 2000), "en-IN", from),
  },
  /** Given what was heard as soon as it has been heard. Marking takes several seconds more, and the learner should not wonder meanwhile whether they were heard. */ early?: (
    heard: string,
    language: Language,
  ) => void,
  /** A paper the learner brought: its title, and the points to mark against, each with the paper's own sentences. It takes the place of one of our papers and its steps. */ own?: {
    title: string;
    parts: { name: string; say: string }[];
  },
  /** Given the marks Prism is sure of, while 105B looks at the rest. */ soon?: (sure: number[], open: number[]) => void,
) {
  const play = own ? undefined : PLAYS.find((p) => p.slug === paper);
  // Only steps this paper really has are checked, in the order they were walked.
  const parts: { name?: string; say?: string; term?: string }[] = own
    ? own.parts
    : (play
        ? steps
            .filter((id) => play.parts.some((p) => p.id === id))
            .map((id) => whole(play, id))
            .filter((p) => p.name && p.say)
        : []
      ).slice(0, 20);
  if ((!play && !own) || !parts.length) throw new Error("No such paper.");
  const heard =
    typeof said === "string"
      ? { text: said, language: written(said) as string | null }
      : await together(
          [said].flat().map((clip) =>
            ai.listen(clip, [
              ...TERMS,
              ...parts.flatMap((p) => (p.term ? [p.term] : [])),
              ...names(
                parts.map((p) => `${p.name} ${p.say} ${p.term ?? ""}`),
                40,
              ).filter((w) => !parts.some((p) => p.term === w)),
            ]),
          ),
        );
  if (!heard.text?.trim()) throw new Error("No question was heard.");
  const spoke: Language = heard.language && heard.language in LANGUAGES ? (heard.language as Language) : "en-IN";
  if (typeof said !== "string") early?.(heard.text, spoke);
  // Sarvam 105B marked the same explanation more harshly in Hindi, Tamil and Bengali than in English, so it is put into English first, by Sarvam Translate (see translate in lib/sarvam.ts). If that fails it is marked as it was said.
  const meant = spoke === "en-IN" ? heard.text : await ai.english(heard.text, spoke).catch(() => heard.text);
  const got = await mark(own?.title ?? play!.title, parts, meant, ai, !!own, soon),
    n = parts.length;
  const english = own
    ? got.length === n
      ? `You covered all ${n} points. That is the paper, in your own words.`
      : got.length
        ? `You covered ${got.length} of ${n} points. The points to look at again are marked below.`
        : `That did not match any of the ${n} points yet. Start with the problem the paper solves, then say what it does about it.`
    : got.length === n
      ? `You covered all ${n} steps. That is the whole model, in your own words.`
      : got.length
        ? `You covered ${got.length} of ${n} steps. The steps to look at again are marked below.`
        : `That did not match any of the ${n} steps yet. Start with what goes in, then say what happens to it.`;
  // As with a spoken command: a translation that changes a number is not used.
  const told =
      spoke === "en-IN"
        ? english
        : await ai.put(english, spoke).then(
            (t) => (numbers(t) === numbers(english) ? t : english),
            () => english,
          ),
    language: Language = told === english ? "en-IN" : spoke;
  return { heard: heard.text, got, of: n, reply: told, language, say: sayLink(told, language) };
}
