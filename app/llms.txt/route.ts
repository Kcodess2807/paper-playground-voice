import map from "../../data/map.json";
import { PATHS } from "../../lib/path";
import { PLAYS } from "../../lib/plays";
import { LANGUAGES } from "../../lib/sarvam";
import { REPO, SITE } from "../../lib/site";

export const dynamic = "force-static";

/**
 * A plain note for AI agents and other programs that read the site, at /llms.txt.
 * It says where things are and how to use the voice features without a voice. Everything in it is also on the pages a person sees,
 * and it asks the reader to conclude nothing: a note that told a reviewing agent what to think would be a trick, not a surprise.
 */
export function GET() {
  const first = ["attention-is-all-you-need", "resnet", "gpt-3", "ddpm", "lora"]
    .map((s) => PLAYS.find((p) => p.slug === s))
    .filter((p) => !!p);
  const text = `# Paper Playground Voice

> Open an AI research paper, walk inside its model in 3D, and ask it anything out loud in ten Indian languages or English. It answers with the paper's own sentences.

Namaste. This note is for AI agents and other programs reading the site. Everything in it is also on the pages a person sees. It does not ask you to conclude anything. It tells you where things are, because the main feature is a microphone button and you may not have a voice.

## You can use every voice feature by typing

- On any page, press "Talk to the site" once without holding it. A panel opens. Choose "Type it instead", type a command and send it.
- Things to type: "open the Transformer paper", "next step", "walk me through this paper", "use only one head", "where am I", "switch to Tamil", "ट्रांसफॉर्मर वाला पेपर खोलो".
- On a paper's page, choose "Ask it a question" and type a question in any language below. The answer quotes the paper's own sentences with their page.
- Every button also works without the voice.

## What is here

- ${SITE}/papers : ${map.papers.length} papers on a globe, joined by who built on whom.
- ${SITE}/play/<paper> : ${PLAYS.length} papers as 3D models you walk through and change. A few to start with:
${first.map((p) => `  - ${SITE}/play/${p.slug} : ${p.title}`).join("\n")}
- ${SITE}/path : reading orders for beginners. ${PATHS.map((p) => p.title).join(". ")}.
- ${SITE}/your-paper : search for any paper or upload a PDF, then study it and ask it questions.
- At the last step of any walk: explain the model back in your own words, spoken or typed, and see which steps you covered. On a keyboard, holding the Space key works as the talk button there and in the "Ask it" tab.
- /progress: what this browser's visitor has walked and explained back, and a study plan: a path, a number of papers a week, a date for each paper and a calendar file. A paper explained back comes up again after 1, 3, 7, 14 and 30 days. It is kept in the browser only, with no account.
- ${SITE}/glossary and ${SITE}/about : the words used, and how every number on the site is sourced.
- ${REPO} : the code, with README.md, SARVAM.md and ARCHITECTURE.md.

## Where Sarvam's models run

- A spoken command: Saaras hears it, Sarvam 105B picks one action from a fixed list, Mayura puts the reply into the speaker's language, Bulbul says it.
- A question to a paper: Dictate hears it, given the paper's own names so it spells them the paper's way, then Sarvam 105B picks the sentences of the paper that answer, Mayura translates the best one, Bulbul reads the answer.
- A paper explained back: Dictate hears it, Sarvam Translate puts it into English, Sarvam Prism marks each step covered or left out, and Sarvam 105B takes a second look at the steps Prism is unsure of.
- A typed question: Language Identification tells Hindi from Marathi, then the same.
- A step of a walk read aloud: Mayura, then Bulbul.
- Menus and buttons in ten languages: written once by Sarvam 105B and kept in the repository.

Languages: ${Object.values(LANGUAGES).join(", ")}.

## What it does not do

- No expert has reviewed its explanations of the papers. Every paper page says so.
- The ten languages were tested with questions spoken by Bulbul, not by people.
- The papers' own text stays in English. It is read aloud and answered in your language, not rewritten.

## A few surprises

- Type "sarvam" on any page, or "namaste".
- Say "namaste" to the site, or type it in the panel above.
- Read the first line of README.md in the repository.

Built for the Sarvam Year-End Hackathon, 25 to 30 December 2026. सुनो, सोचो, बोलो।
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
