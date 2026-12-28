import { decide, think } from "./sarvam.ts";

/** How sure Prism must be, either way, for its mark to stand without a second look. In our trial (scripts/try-back.ts) every mark this sure was right. */
export const SURE = 0.75;
/** How long 105B gets, in milliseconds, before Prism's guess is used. It usually answers in under ten seconds. */
export const WAIT = 16_000;

/**
 * Marks an explanation against the steps of a walk, and returns the steps it covers, counted from 0.
 * Sarvam Prism marks every step at once, in about a third of a second, and says how sure it is. If it is sure of every step, that
 * is the answer. Otherwise Sarvam 105B reasons through the explanation for some seconds, and its word is taken for the steps Prism
 * was unsure of. 105B is asked twice at the same moment. It sees every step both times, but in a long walk each answer marks only half
 * of them: on 28 December 2026, marking all eight steps of one Hindi explanation, 5 of 6 answers never came, because all the tokens
 * went on thinking. Marking half, 6 of 6 came. A short list is marked whole by both, and a step counts if either finds it. For a step
 * with no answer, or after WAIT, Prism's better guess stands, so the learner always gets a mark. Without Prism every step is 105B's, as it was before Prism was added.
 */
export async function mark(
  title: string,
  parts: { name?: string; say?: string }[],
  meant: string,
  ai: { think: typeof think; decide?: typeof decide } = { think, decide },
  /** The parts are points of a paper, each given in the paper's own sentences, and not steps of a model. */ points = false,
  /** Told which steps Prism is already sure are covered, and which are still open, before 105B is asked. */ soon?: (
    sure: number[],
    open: number[],
  ) => void,
) {
  const all = parts.map((_, i) => i);
  const odds = await ai
    .decide?.(
      `A beginner explains the research paper "${title}" back in their own words:\n${meant}`,
      Object.fromEntries(
        parts.map((p, i) => [
          `s${i + 1}`,
          {
            instructions: points
              ? `Does the beginner's explanation give this point of the paper? ${p.name}, in the paper's own words: ${p.say}`
              : `Does the beginner's explanation give the main idea of this step of the model? The step: ${p.name}. ${p.say}`,
            criteria: points
              ? {
                  true: "The explanation says the same thing as the paper's words, in any words of its own, even if a detail or a number is left out.",
                  false:
                    "The explanation does not mention this, says something wrong about it, or only names the subject without saying what the paper says about it.",
                }
              : {
                  true: "The explanation says what this step does, in any words, even if a detail is left out.",
                  false:
                    "The explanation does not mention this idea, says something wrong about it, or only names it without saying what it does.",
                },
          },
        ]),
      ),
    )
    .then(
      (o) => all.map((i) => o[`s${i + 1}`]),
      () => undefined,
    );
  // A step with no number from Prism is an open one too.
  const open = all.filter((i) => !odds || !(odds[i] >= SURE || odds[i] <= 1 - SURE)),
    got = new Set(odds ? all.filter((i) => odds[i] >= SURE) : []);
  if (open.length) {
    if (open.length < all.length) soon?.([...got], open);
    // This is the one place the model reasons before it answers. Without that it was right on 4 of 17 trial explanations, with it on 16.
    // 105B sees every step, because it marked a few steps on their own more generously than the same steps in the whole list.
    const half = Math.ceil(all.length / 2),
      shares = (all.length > 5 ? [all.slice(0, half), all.slice(half)] : [all, all]).filter((share) => share.some((i) => open.includes(i)));
    const ask = (share: number[]) =>
        ai.think(
          [
            {
              role: "system",
              content: `A beginner has walked through the research paper "${title}" and now explains it back in their own words, in English or an Indian language. You get the ${points ? "main points of the paper, each in the paper's own words" : "steps of the walk"}, numbered, and what they said.
Go through ${share.length < all.length ? `only steps ${share[0] + 1} to ${share.at(-1)! + 1},` : "the steps"} one at a time. For each step write one line: its number, then yes if their explanation gives the main idea of that step, in any words and any language, even if a detail is left out, or no if it does not mention that idea or says something wrong about it. Using the step's name without saying what it does is a no. Write nothing else.`,
            },
            {
              role: "user",
              content: `Steps:\n${parts.map((p, i) => `${i + 1}. ${p.name}: ${p.say}`).join("\n")}\n\nWhat they said: ${meant}`,
            },
          ],
          true,
        ),
      late = new Promise<undefined>((done) => setTimeout(done, WAIT));
    let fault: unknown;
    const replies = await Promise.all(
        shares.map(ask).map((asked) =>
          (odds ? Promise.race([asked, late]) : asked).catch((e) => {
            fault = e;
            return undefined;
          }),
        ),
      ),
      answered = new Set(shares.flatMap((share, k) => (replies[k] === undefined ? [] : share)));
    if (!odds && answered.size < all.length) throw fault;
    // Only a line that gives a real step a plain yes counts, so the count can never be more than what was walked.
    shares.forEach((share, k) => {
      for (const m of (replies[k] ?? "").matchAll(/^\D{0,8}(\d+)\D{0,8}\b(yes|no)\b/gim)) {
        const i = +m[1] - 1;
        if (m[2].toLowerCase() === "yes" && share.includes(i) && open.includes(i)) got.add(i);
      }
    });
    for (const i of open) if (!answered.has(i) && odds![i] >= 0.5) got.add(i);
  }
  return [...got].sort((x, y) => x - y);
}
