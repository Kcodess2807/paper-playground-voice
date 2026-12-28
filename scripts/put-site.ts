// Puts the site's own words (menus, buttons, headings; not the papers) into each language with Sarvam 105B, once.
//   node --env-file=.env scripts/put-site.ts http://localhost:3333          translate what is new
//   node scripts/put-site.ts http://localhost:3333 --count                  only count, spend nothing
//   add --only hi-IN to do one language
// It reads the built site in a browser, so run `npm run build` and `npm start` first. Words already translated are kept, so running it again only pays for what changed.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { LANGUAGES, think, type Language } from "../lib/sarvam.ts";
import { KEPT, TONGUES } from "../lib/tongue.ts";

const map = JSON.parse(readFileSync("data/map.json", "utf8")) as { papers: { title: string; short: string; say: string; by: string }[] };
/** A paper's title, its authors and what we say about it are the paper, not the site. */
const TITLES = [
    ...map.papers.map((p) => p.title),
    ...readdirSync("papers")
      .filter((d) => existsSync(`papers/${d}/play.json`))
      .map((d) => JSON.parse(readFileSync(`papers/${d}/play.json`, "utf8")).title as string),
  ].filter((t) => t.length > 5),
  THEIRS = new Set(map.papers.flatMap((p) => [p.short, p.say, p.by]));
const paper = (s: string) =>
  /^(?:Paper Playground|Arush Karnatak)$/.test(s) ||
  /, (?:19|20)\d\d\b/.test(s) ||
  THEIRS.has(s) ||
  TITLES.some((t) => s.includes(t)) ||
  /\band \d+ others?\b/.test(s);

const site = process.argv[2] ?? "http://localhost:3333",
  count = process.argv.includes("--count"),
  only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : undefined;
/** Pages whose every word is the site's own. */
const WHOLE = ["/", "/papers", "/path", "/about", "/your-paper", "/progress", "/glossary", "/try/translator", "/no-such-page"];
/** Pages about one paper. Only what all pages of a kind share is the site's own: the rest is the paper, which stays in English and is read aloud. */
const KINDS = [
  ["/papers/attention-is-all-you-need", "/papers/resnet", "/papers/gcn"],
  ["/play/attention-is-all-you-need", "/play/resnet", "/play/gcn"],
  /* Papers without a story yet open on a different first screen. */ ["/play/bert", "/play/vision-transformer", "/play/clip"],
  ["/path/chatgpt", "/path/seeing", "/path/small-changes"],
  ["/deeper/attention-is-all-you-need", "/deeper/deep-residual-learning", "/deeper/ddpm"],
  ["/inside/transformer", "/inside/diffusion", "/inside/graph"],
];
// ponytail: this is the same rule as swap() in components/Tongue.tsx, written twice because it runs inside the page. Change both together.
const read = (kept: string) => {
  const out = new Set<string>(),
    said = (s: string | null) => (s ?? "").replace(/\s+/g, " ").trim();
  for (const el of document.body.querySelectorAll("*")) {
    if (!(el instanceof HTMLElement) || el.closest(kept)) continue;
    for (const a of ["placeholder", "aria-label"]) if (el.hasAttribute(a)) out.add(said(el.getAttribute(a)));
    const texts = [...el.childNodes].filter((n) => n.nodeType === 3);
    if (!texts.length) continue;
    if (!el.children.length) out.add(said(texts.map((n) => n.nodeValue).join("")));
    else for (const n of texts) out.add(said(n.nodeValue));
  }
  return [...out];
};
/** What the voice panel says while it works. These are not on the page until someone asks, so a browser cannot read them off it. */
const ALSO = [
  "Play",
  "Run it for me",
  "Post my score on X",
  "You can edit it first. Only your score is in it, not what you said.",
  "Now change it",
  "Asking sends your question and this paper's text to Sarvam, whose models hear, answer and speak.",
  "Put into this language by Mayura and read by Bulbul, two of Sarvam's models. Not checked by a person.",
  "Save",
  "Saved",
  "Remove",
  "Walked",
  "Not walked yet",
  "How AI draws a picture, in four papers",
  "Type it instead",
  "Not what you said? Correct it",
  "Send",
  "Hold to talk",
  "Let go to send",
  "Listening. Let go to send.",
  "Hold the button while you speak, and let go to send.",
  "Menus, buttons and headings were put into this language by Sarvam 105B, a language model, and not checked by a person. The papers stay in English, and each step of a walk can be read aloud.",
  "Use a real one",
  "Break a real one",
  "Train a small one",
  "Follow one example",
  "Equation and code",
  "Change it",
  "Dictate is hearing your question…",
  "Sarvam 105B is finding the answer in the paper…",
  "hears your question",
  "finds the paper's sentences",
  "puts one into your language",
  "reads the answer aloud",
  "Sarvam's models at work",
  "hears your explanation",
  "puts it into English for marking",
  "checks it against each step",
  "looks again where Prism is unsure",
  "reads the result aloud",
  "This browser can't show 3D, so you see a picture of the model. You can still read and change everything.",
  "Getting the paper from arXiv…",
  "Something went wrong. Try again.",
  "We could not reach the server. Check your connection and try again.",
  "We could not get this paper from arXiv. Check your connection and try again.",
  "Your browser did not let us use the microphone. Type your question instead.",
  "You asked",
  "The paper says",
  "The short answer is",
  "The answer, read aloud",
  "The voice did not arrive.",
  "Try the voice again",
  "That is a lot in a short time. Wait a minute and try again.",
  "Today's free questions on this site are used up. They come back at 5:30 in the morning, India time, and every walk still works without them.",
  "You have used today's free questions. They come back at 5:30 in the morning, India time, and every walk still works without them.",
  "No answer here.",
  "Undo all",
  "Back",
  "Next",
  "Hear this step in",
  // The headline in another language, the panel that asks a paper, and the buttons of a walk.
  "Walk inside a research paper",
  "Ask this paper",
  "Ask out loud or type, in English, Hindi, Tamil or eight more Indian languages. You get the paper's own sentences with their pages, then a short answer read aloud in your language.",
  "Ask",
  "Type a question about this paper",
  "Questions to start with",
  "In short",
  "Walk on",
  "Leave",
  "Back to the paper",
  "11 steps",
  // Explaining a paper back at the end of its walk.
  "Explain it in your own words",
  "Hold the button and say what this model does. English, Hindi, Tamil or eight more Indian languages. You have one minute.",
  "Hold and explain",
  "Check",
  "Checking what you said against each step…",
  "Checking…",
  "The result, read aloud",
  "The voice did not arrive. The result is written above.",
  "Your best on this paper so far:",
  "Step by step",
  "Or check yourself: say each step, then open it",
  "Covered",
  "Left out",
  "Go to this step",
  "Your explanation of this model",
  "Your browser did not let us use the microphone. Type it instead.",
  "Explaining sends what you say to Sarvam. Sarvam 105B, a language model, checks it against our explanation of each step. No person checks it, and it can miss a point you made.",
  "Explaining sends what you say to Sarvam. Sarvam Prism, a model that only answers yes or no, checks it against our explanation of each step. Where Prism is unsure, Sarvam 105B, a language model, takes a second look. No person checks it, and it can miss a point you made.",
  // A paper the visitor brought: its sheet, the questions to tap, and explaining it back. The paper's own words stay as they are.
  "In its own words",
  "The paper's abstract",
  "Play with its ideas",
  "We couldn't tell what kind of model this is",
  "Words to know first",
  "How it is laid out",
  "Tap a section to ask what it says.",
  "Its figures and tables",
  "The first sentence under each one we could read. Tap one to ask what it shows. Open the paper to see them.",
  "Papers it builds on",
  "What problem does this paper solve?",
  "What is the main idea?",
  "How does it work?",
  "What is the main result?",
  "What are its limits?",
  "The closest the paper comes",
  "The paper does not say this directly. A second model read these sentences and judged that they do not state what you asked.",
  "checks they really say it",
  "Explain it back",
  "The best test of having read a paper is saying it back. We find the sentences where this paper states its problem, its idea, how it works, its result and its limits. Then you say the paper in your own words, in any of eleven languages, and see which of those you covered.",
  "Find its main points",
  "Finding its main points…",
  "Hold the button and say what this paper is about, as you would tell a friend. English, Hindi, Tamil or eight more Indian languages. You have one minute.",
  "Checking what you said against each point…",
  "checks it against each point",
  "Point by point",
  "Or check yourself: say each point, then open it",
  "Your explanation of this paper",
  "The problem",
  "The main idea",
  "How it works",
  "The main result",
  "Its limits",
  "Explaining sends what you say to Sarvam. Sarvam Prism, a model that only answers yes or no, checks it against the paper's own sentences for each point. Sarvam 105B chose those sentences and Prism checked them. Where Prism is unsure, Sarvam 105B, a language model, takes a second look. No person checks it, and it can miss a point you made.",
  // The progress page, once there is something to show.
  "You finished every path you started",
  "There are more, and each starts with a guess.",
  "Carry on",
  "Choose another path",
  "Explained back",
  "Not explained back yet",
  "Clear my progress",
  "Your progress was cleared.",
  "Undo",
  "(done)",
  "See all your progress",
  "On a keyboard, hold the Space key instead.",
  "Say it again",
  "Ready to explain again from memory. The wait gets longer each time.",
  "Explain it again",
  "Nothing to say again today. Next:",
  "Explain a paper back and it comes up here again: after 1 day, then 3, 7, 14 and 30.",
  "Get the authors' code",
  "The paper gives this link on page 1. We have not run it.",
  // A plan once it is set.
  "Some dates have passed.",
  "Start the dates again from today",
  "Add to my calendar",
  "Change the plan",
  "Plan finished. You walked every paper on it.",
  "Make another plan",
  "You walked every paper on this path.",
  // Talking to the site.
  "Talk to the site",
  "Talk",
  "Reading every step aloud. Close to stop.",
  "Read every step from here",
  "Stop after this step",
  "Working out what you said…",
  "You said",
  "Close",
  "The reply, read aloud",
  "Your voice goes to Sarvam, whose models hear, choose and speak.",
  "You can say: open the Transformer paper, show the paths, next step, or switch to Hindi.",
  "Your browser did not let us use the microphone.",
];
const browser = await chromium.launch({ channel: "msedge" }),
  page = await browser.newPage();
// The front page fetches a sample paper from arXiv ahead of time, which can outlast the wait for a quiet network. Only the site's own words are read here.
await page.route("https://arxiv.org/**", (r) => r.abort());
const words = async (path: string) => {
  await page.goto(site + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  let seen = await page.evaluate(read, KEPT);
  // A playground keeps its panels behind these buttons.
  for (const name of ["Walk through it", "Show me how it works", "Change it", "Ask it a question"]) {
    const b = page.getByRole("button", { name, exact: true }).first();
    if (await b.isVisible().catch(() => false)) {
      await b.click().catch(() => {});
      await page.waitForTimeout(500);
      seen = [...seen, ...(await page.evaluate(read, KEPT))];
    }
  }
  return [...new Set(seen)].filter((s) => /[A-Za-z]{2}/.test(s) && s.length <= 900 && /^[A-Z0-9“]/.test(s) && !paper(s));
};
/** A paper's story and its plain title are our own words, not the paper's, so they are put into each language too. */
const STORIES = readdirSync("papers")
  .filter((d) => existsSync(`papers/${d}/play.json`))
  .map((d) => JSON.parse(readFileSync(`papers/${d}/play.json`, "utf8")) as { plain: string; story: { say: string }[] })
  .flatMap((p) => [p.plain, ...p.story.map((x) => x.say)]);
const all = new Set<string>([...ALSO, ...STORIES]),
  sizes: string[] = [];
for (const path of WHOLE) {
  const got = await words(path);
  got.forEach((s) => all.add(s));
  sizes.push(`${path}: ${got.length} pieces, ${got.join("").length} characters`);
}
for (const kind of KINDS) {
  const got: string[][] = [];
  for (const path of kind) got.push(await words(path));
  const shared = got[0].filter((s) => got.every((g) => g.includes(s)));
  shared.forEach((s) => all.add(s));
  sizes.push(
    `${kind[0].split("/")[1]} pages: ${shared.length} shared pieces, ${shared.join("").length} characters (of ${got[0].length} on one page)`,
  );
}
await browser.close();
const english = [...all].sort(),
  letters = english.join("").length;
console.log(sizes.join("\n"));
console.log(`${english.length} pieces, ${letters} characters in all`);
if (count) {
  writeFileSync(process.argv[4] ?? "ui-words.txt", english.join("\n"));
  process.exit(0);
}

// Sarvam 105B does this and not Mayura. Mayura is given one piece with nothing around it, and put "0 papers" into Hindi as "zero questions".
// 105B can be told what the site is and that each line is a button or a heading, and it takes a numbered batch and gives the same numbers back.
const brief = (
  language: string,
) => `You translate the text of a website into ${language}. The site, Paper Playground, teaches AI research papers to beginners: a visitor opens a paper as a 3D model, changes its parts, and asks it questions out loud.
Each numbered line is a separate menu item, button, heading or sentence from that site. Put each one into simple, natural ${language}, in ${language} script, the way a well-made app in ${language} would say it.
"Paper" always means a research paper. A "path" is a short course through several papers. "Walk through" and "walk inside" mean exploring a model step by step.
Keep names (Paper Playground, GPT, BERT, ResNet, arXiv, Sarvam, GitHub, Hugging Face), numbers and symbols as they are. Write the names of people and of the cat (Arush Karnatak, Stefan van der Walt, Chelsea) in English letters, exactly as given.
Where a line speaks of explaining a paper "back", put the meaning into ${language}: the learner says the paper in their own words, to check that they understood it. It is not a name, so never spell the English phrase in ${language} letters, and it never means explaining again, translating, or being given an explanation.
A line that is one verb is a button, so write it as a polite command. "Leave" is the button that closes a walkthrough and goes back; "Walk on" goes to the next step. Translate ordinary words such as "steps" and "done", and never spell an ordinary English word in ${language} letters when ${language} has its own word.
Use only ${language} script and English letters, never the script of another Indian language. A technical word a student would say in English (AI, model, 3D, PDF, GPU, layer) may be written in ${language} script.
Write every number in the digits 0 to 9, exactly as given. Reply with the same line numbers, one line for each, and nothing else.`;
/** Digits of the nine scripts, written 0 to 9, so the numbers on a page all look alike and can be checked. */
const plain = (s: string) =>
  s.replace(
    /[\u0966-\u096F\u09E6-\u09EF\u0A66-\u0A6F\u0AE6-\u0AEF\u0B66-\u0B6F\u0BE6-\u0BEF\u0C66-\u0C6F\u0CE6-\u0CEF\u0D66-\u0D6F]/g,
    (d) => String((d.charCodeAt(0) & 15) - 6),
  );
/** Bengali once gave 571 for 581. A piece that loses or changes a number is not used, and that text stays in English. */
const whole = (english: string, to: string) =>
  (english.match(/\d[\d,.]*\d|\d/g) ?? []).every((n) => to.includes(n)) &&
  ["Arush Karnatak", "Chelsea"].every((name) => !english.includes(name) || to.includes(name));
/** Where each language's letters sit. A tester found a Kannada word that ended in Bengali letters, and such a piece is not used either. Hindi's full stop is used by others too. */
const SCRIPT: Record<string, number> = {
  hi: 0x900,
  mr: 0x900,
  bn: 0x980,
  pa: 0xa00,
  gu: 0xa80,
  od: 0xb00,
  ta: 0xb80,
  te: 0xc00,
  kn: 0xc80,
  ml: 0xd00,
};
const pure = (code: string, to: string) =>
  [...to].every((c) => {
    const n = c.codePointAt(0)!;
    return n < 0x900 || n > 0xd7f || n === 0x964 || n === 0x965 || (n & ~0x7f) === SCRIPT[code.slice(0, 2)];
  });
// The numbers may come back in the language's own digits, as Bengali's did, so any digits count and the order of the lines is trusted.
const numbered = (reply: string, n: number) => {
  const got = reply
    .split("\n")
    .map((l) => /^\s*\p{Nd}+[.)]\s*(.+)$/u.exec(l)?.[1].trim())
    .filter((l): l is string => !!l);
  return got.length === n ? got : undefined;
};
/** What the model is given in place of two idioms it cannot carry over: it kept "back" as a word of its own in six languages, and so lost the meaning. The site's own English is unchanged. "Leave", "(done)" and the counts of steps are written by hand in public/ui, since they came back in the sounds of English. */
const plainer = (s: string) =>
  s
    .replace(/\b(explain\w*|say\w*)( it| a paper| the paper| them)? back\b/gi, "$1$2 in your own words")
    .replace(/(in your own words)(,? in your own words)+/gi, "$1");
/** A batch that does not come back whole is cut in two and asked again. A single piece that fails stays in English. */
async function put(batch: string[], language: string): Promise<(string | undefined)[]> {
  let got: string[] | undefined;
  for (let tries = 0; tries < 3 && !got; tries++)
    try {
      got = numbered(
        await think([
          { role: "system", content: brief(language) },
          { role: "user", content: batch.map((s, i) => `${i + 1}. ${plainer(s)}`).join("\n") },
        ]),
        batch.length,
      );
    } catch {
      await new Promise((r) => setTimeout(r, 6000));
    }
  if (got) return got;
  if (batch.length === 1) return [undefined];
  const half = Math.ceil(batch.length / 2);
  return [...(await put(batch.slice(0, half), language)), ...(await put(batch.slice(half), language))];
}
mkdirSync("public/ui", { recursive: true });
// Two languages at a time: the live site shares the key, and Sarvam allows an account only so many requests a minute.
const codes = (Object.keys(TONGUES) as Language[]).filter((c) => c !== "en-IN" && (!only || c === only));
await Promise.all(
  [1, 2].map(async () => {
    for (let code: Language | undefined; (code = codes.shift());) {
      const file = `public/ui/${code}.json`,
        have: Record<string, string> = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {},
        batches: string[][] = [[]];
      for (const s of Object.keys(have)) {
        have[s] = plain(have[s]);
        if (!whole(s, have[s]) || !pure(code, have[s])) delete have[s];
      }
      const todo = english.filter((s) => !have[s]),
        save = () =>
          writeFileSync(file, JSON.stringify(Object.fromEntries(english.filter((s) => have[s]).map((s) => [s, have[s]])), null, 1));
      save();
      // An answer may be 1,024 tokens long at most, and these scripts take more tokens than English does, so a batch is kept small.
      for (const s of todo) {
        const last = batches.at(-1)!;
        if (last.length >= 15 || (last.length && [...last, s].join("").length > 450)) batches.push([s]);
        else last.push(s);
      }
      for (const batch of batches.filter((b) => b.length)) {
        (await put(batch, LANGUAGES[code])).forEach((to, i) => {
          if (to && whole(batch[i], plain(to)) && pure(code, to)) have[batch[i]] = plain(to);
        });
        // Written after every batch, so a run that stops halfway has lost nothing. Words the site no longer has are dropped.
        save();
      }
      console.log(
        `${code}: ${todo.length} new pieces, ${todo.join("").length} characters, ${english.filter((s) => !have[s]).length} left in English`,
      );
    }
  }),
);
