import { TERMS, sayLink, written } from "./ask.ts";
import { numbers } from "./go.ts";
import { put } from "./hear.ts";
import { whole } from "./play.ts";
import { PLAYS } from "./plays.ts";
import { LANGUAGES, listen, think, translate, type Language } from "./sarvam.ts";

/**
 * A learner says a paper back in their own words, spoken or typed, in any language we hear.
 * Sarvam 105B is asked one thing only, step by step: does the explanation give this step's main idea? It answers yes or no for each.
 * What is said back is written here from those numbers, so the reply cannot say anything about the paper that we did not write.
 */
export async function back(said: Blob | string, paper: string, steps: string[], ai = { listen, think, put, /** Mayura, the other way round: an explanation into English. */ english: (text: string, from: Language) => translate(text.slice(0, 1000), "en-IN", from) }) {
  const play = PLAYS.find((p) => p.slug === paper);
  // Only steps this paper really has are checked, in the order they were walked.
  const parts = (play ? steps.filter((id) => play.parts.some((p) => p.id === id)).map((id) => whole(play, id)).filter((p) => p.name && p.say) : []).slice(0, 20);
  if (!play || !parts.length) throw new Error("No such paper.");
  const heard = typeof said === "string" ? { text: said, language: written(said) as string | null } : await ai.listen(said, TERMS);
  if (!heard.text?.trim()) throw new Error("No question was heard.");
  const spoke: Language = heard.language && heard.language in LANGUAGES ? (heard.language as Language) : "en-IN";
  // Sarvam 105B marked the same explanation more harshly in Hindi, Tamil and Bengali than in English, so Mayura puts it into English first. If that fails it is marked as it was said.
  const meant = spoke === "en-IN" ? heard.text : await ai.english(heard.text, spoke).catch(() => heard.text);
  // This is the one place the model reasons before it answers. Without that it was right on 4 of 17 trial explanations, with it on 16, at about four seconds in place of a fifth of one.
  const reply = await ai.think([
    { role: "system", content: `A beginner has walked through the research paper "${play.title}" and now explains it back in their own words, in English or an Indian language. You get the steps of the walk, numbered, and what they said.
Go through the steps one at a time. For each step write one line: its number, then yes if their explanation gives the main idea of that step, in any words and any language, even if a detail is left out, or no if it does not mention that idea or says something wrong about it. Using the step's name without saying what it does is a no. Write nothing else.` },
    { role: "user", content: `Steps:\n${parts.map((p, i) => `${i + 1}. ${p.name}: ${p.say}`).join("\n")}\n\nWhat they said: ${meant}` },
  ], true);
  // Only a line that gives a real step a plain yes counts, so the count can never be more than what was walked.
  const got = [...new Set([...reply.matchAll(/^\D{0,8}(\d+)\D{0,8}\b(yes|no)\b/gim)].filter((m) => m[2].toLowerCase() === "yes").map((m) => +m[1] - 1))].filter((i) => i < parts.length && i >= 0).sort((x, y) => x - y), n = parts.length;
  const english = got.length === n ? `You covered all ${n} steps. That is the whole model, in your own words.` : got.length ? `You covered ${got.length} of ${n} steps. The steps to look at again are marked below.` : `That did not match any of the ${n} steps yet. Start with what goes in, then say what happens to it.`;
  // As with a spoken command: a translation that changes a number is not used.
  const told = spoke === "en-IN" ? english : await ai.put(english, spoke).then((t) => (numbers(t) === numbers(english) ? t : english), () => english), language: Language = told === english ? "en-IN" : spoke;
  return { heard: heard.text, got, of: n, reply: told, language, say: sayLink(told, language) };
}
