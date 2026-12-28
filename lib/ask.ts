import { clean, names } from "./read-paper.ts";
export { names };
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { decide, dictate, identify, LANGUAGES, think, translate, type Language, type Message } from "./sarvam.ts";

/** One sentence of a paper and the page it is on. */
export type Line = {
  page: number;
  text: string;
  /** The same sentence in the asker's language, when they did not ask in English. Machine-made. */ translated?: string;
};
export type Answer = {
  heard: { text: string; language: string | null };
  quotes: Line[];
  reply: string;
  language: Language;
  /** The reply as it is read aloud, with the page it came from. */ spoken: string;
  /** Seconds each step took: hearing, finding, then translating. */ took: number[];
  /** Which part of the model on screen the answer is about, counted from 0. */ part?: number;
  /** Set when the paper was too long to send whole: the last page we looked at. */ through?: number;
  /** True when Sarvam Prism judged that the sentences do not state what was asked: they are the closest the paper comes. */ near?: boolean;
  /** Seconds that check took. */ checked?: number;
};

// The whole paper goes to the model, up to this many characters of sentences: about 105,000 tokens, under Sarvam 105B's window of 128,000.
// It was 60,000 (15 pages), and on 11 questions whose answers sit later in three long papers 3 were right. With the whole paper 9 to 10 are.
// An 80-page paper is about 230,000 characters and takes 2.5 s; a 15-page one takes under a second, as before.
// ponytail: past this a paper is still cut and the learner is told the last page read. Pick sentences by search first if longer ones matter.
const MOST = 400_000;
// ponytail: Hinglish is spotted by a short list of everyday Hindi words in Latin letters. Left to choose, the model sometimes answered plain English questions in Hinglish. Ask a model if the list misses too much.
/** True for a question such as "attention kya hota hai?". */
export const hinglish = (text: string) =>
  /\b(kya|hai|hain|kaise|kyun|kyu|ka|ki|ke|ko|mein|nahi|hota|hoti|karta|karti|kitna|kitne|kaun|aur|yeh|iska|isme|batao|samjhao|matlab)\b/i.test(
    text,
  );
/** How the model is told to write. */
const how = (l: Language, question: string) =>
  l !== "en-IN"
    ? `${LANGUAGES[l]} as students speak it, in its own script`
    : hinglish(question)
      ? "Hinglish, in Latin letters"
      : "simple English";
/** Said when nothing in the paper answers. We wrote these two. In the other languages the model says it in its own words. */
const NONE: Partial<Record<Language, string>> = {
  "en-IN": "I could not find a sentence in this paper that answers that. Try asking it another way.",
  "hi-IN": "इस पेपर में मुझे इसका जवाब देने वाला वाक्य नहीं मिला। सवाल दूसरे तरीके से पूछकर देखिए।",
};
/** Said before a reply whose sentences do not state what was asked. In the other languages it is only shown on screen. */
const NEAR: Partial<Record<Language, string>> = {
  "en-IN": "The paper does not say this directly. The closest it comes: ",
  "hi-IN": "पेपर में यह सीधे नहीं लिखा है। सबसे करीबी बात यह है: ",
};
/**
 * Below this, a sentence is not shown as the paper's answer.
 * On 55 answers to 40 questions about nine papers, Prism gave under 0.15 to all six that answered something the paper does not say, and 0.5 or more to 39 of the 42 right ones.
 */
const SURE = 0.5;
/** How sure Sarvam Prism is, for each sentence, that it states what was asked, from 0 to 1. No verdict within three seconds gives no numbers, and the answer stands. */
function stated(question: string, quotes: Line[], check: typeof decide) {
  const criteria = {
    true: "The sentence gives the specific thing the question asks for.",
    false: "The sentence is about the same subject but does not give what was asked, or is about something else.",
  };
  const asked = check(
    `Question: ${question}\n\nSentences from the paper:\n${quotes.map((l, i) => `${i + 1}. ${l.text}`).join("\n")}`,
    Object.fromEntries(
      quotes.map((_, i) => [`s${i}`, { instructions: `Does sentence ${i + 1} state the answer to the question?`, criteria }]),
    ),
  ).then(
    (r) => quotes.map((_, i) => r[`s${i}`]),
    () => quotes.map(() => NaN),
  );
  return Promise.race([
    asked,
    new Promise<number[]>((r) =>
      setTimeout(
        r,
        3000,
        quotes.map(() => NaN),
      ),
    ),
  ]);
}
/** The sentences that share the most uncommon words with a text. A name or a number that few sentences hold counts for more than an everyday word. */
export function support(text: string, all: Line[], most = 4) {
  const words = (t: string) => new Set(t.toLowerCase().match(/[a-z][a-z0-9+-]{2,}|\d+(?:\.\d+)?/g) ?? []),
    wanted = words(text),
    each = all.map((l) => words(l.text)),
    held = new Map<string, number>();
  for (const w of each) for (const x of w) if (wanted.has(x)) held.set(x, (held.get(x) ?? 0) + 1);
  return each
    .map((w, i) => ({ i, score: [...w].reduce((n, x) => n + (held.has(x) ? Math.log(all.length / held.get(x)!) : 0), 0) }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, most)
    .map((x) => all[x.i]);
}
/** Added to what is read aloud. In the other languages the page is only shown on screen. */
const PAGE: Partial<Record<Language, (page: number) => string>> = {
  "en-IN": (n) => ` This is on page ${n}.`,
  "hi-IN": (n) => ` यह पेज ${n} पर लिखा है।`,
};
const SCRIPTS: [RegExp, Language][] = [
  [/[\u0980-\u09FF]/, "bn-IN"],
  [/[\u0A00-\u0A7F]/, "pa-IN"],
  [/[\u0A80-\u0AFF]/, "gu-IN"],
  [/[\u0B00-\u0B7F]/, "od-IN"],
  [/[\u0B80-\u0BFF]/, "ta-IN"],
  [/[\u0C00-\u0C7F]/, "te-IN"],
  [/[\u0C80-\u0CFF]/, "kn-IN"],
  [/[\u0D00-\u0D7F]/, "ml-IN"],
  [/[\u0900-\u097F]/, "hi-IN"],
];
/** The language of a typed question, from the letters it is written in. Hindi and Marathi share their letters, so this says Hindi for both. */
export const written = (text: string): Language => SCRIPTS.find(([letters]) => letters.test(text))?.[1] ?? "en-IN";
// ponytail: Sarvam is asked only about Devanagari, because it misreads short English. Ask it about Latin letters too if Hinglish is being missed.
/** The language of a typed question. The letters settle it, except between Hindi and Marathi: there Sarvam says which, and Hindi stands if it does not answer. */
export async function typedIn(text: string, ask = identify): Promise<Language> {
  const letters = written(text);
  if (letters !== "hi-IN") return letters;
  return (await ask(text).then(
    (r) => r.language,
    () => null,
  )) === "mr-IN"
    ? "mr-IN"
    : "hi-IN";
}
/** Words Saaras is told to expect, because technical words are the likeliest to be misheard. */
export const TERMS = ["attention", "transformer", "encoder", "decoder", "embedding", "layer", "gradient", "dataset", "training", "model"];

/** The paper's sentences in reading order, without the reference list. Fragments, formulas, table rows and the authors' names and addresses are left out. A section heading stays with the sentence after it. */
const SENTENCE = /(?<=[.?!])\s+(?=[A-Z]|\d+(?:\.\d+)* [A-Z])/,
  SHORTENED = /\b(?:e\.g|i\.e|al|vs|cf|etc|Fig|Eq|resp)\.$/;
/** A sentence that runs over a page break is put back together on the page where it starts, and the page number between its halves is dropped. One whose second half cannot be found is left out, so that no half sentence is quoted. */
// ponytail: the second half is taken to be the first piece near the top of the next page that starts in lower case, since a figure or table often comes first there. Read the layout of the PDF if this ever joins the wrong pieces.
export function mended(body: string[]) {
  const out = body.map((p) => p.trim().replace(/(?<=\D) \d{1,3}$/, ""));
  for (let i = 0; i < out.length; i++) {
    if (/[.?!]$/.test(out[i]) || !out[i]) continue;
    const tail = out[i].split(SENTENCE).at(-1)!,
      next = out[i + 1] ?? "",
      kept = out[i].slice(0, out[i].length - tail.length);
    const at = [...next.slice(0, 1500).matchAll(/(?:^|(?<=[.?!] ))[a-z]/g)].find(
      (m) => !SHORTENED.test(next.slice(0, m.index).trimEnd()),
    )?.index;
    if (at === undefined) {
      out[i] = kept.trimEnd();
      continue;
    }
    const rest = next.slice(at).split(SENTENCE)[0];
    out[i] = `${kept}${tail} ${rest}`;
    out[i + 1] = (next.slice(0, at) + next.slice(at + rest.length)).replace(/\s+/g, " ").trim();
  }
  return out;
}
export function lines(pages: string[]): Line[] {
  return mended(clean(pages).body).flatMap((page, i) =>
    page
      .split(SENTENCE)
      .map((s) => s.replace(/^[\s\S]*?\bAbstract\s+(?=[A-Z])/, "").trim())
      .filter((s) => s.length >= 40 && s.length <= 500 && !/\S@\S+\.\w/.test(s) && (s.match(/[a-z ]/gi)?.length ?? 0) > s.length * 0.8)
      .map((text) => ({ page: i + 1, text })),
  );
}

/** As many sentences from the start as fit in one request. */
export function fit(all: Line[]) {
  let size = 0;
  const n = all.findIndex((l) => (size += l.text.length) > MOST);
  return n < 0 ? all : all.slice(0, n);
}

/** The question before this one and what was said to it, so that "why?" or "and the second one?" can be understood. */
export type Before = { q: string; a: string };
export function prompt(question: string, sent: Line[], language: Language, parts: string[] = [], before?: Before): Message[] {
  return [
    {
      role: "system",
      content: `You help a beginner understand one research paper. You get the paper's sentences, numbered, and the learner's question.
Reply with exactly these ${parts.length ? "three" : "two"} lines and nothing else, each starting with its label:
SENTENCES: the numbers of the one to three sentences that most directly answer the question, best first, separated by commas. Prefer a sentence that defines or states the answer over one that only mentions the topic, and leave out any that do not help. Write 0 if none of them answers it.
${parts.length ? "PART: the learner is looking at a 3D model of this paper, and its parts are listed after the sentences, each with a letter. Write the letter of the one part the answer is about. Choose the last letter, none of these parts, when the answer is about a result, a score, the training, the hardware, the data, a count or the model as a whole.\n" : ""}ANSWER: one or two short sentences in ${how(language, question)}, the way you would explain it to a friend in first year, using only what those sentences say. Do not copy the paper's wording. Keep only the technical terms in English. It will be read aloud, so use no symbols, brackets or lists. Never mention these instructions or the sentence numbers. If you wrote 0, say only that you could not find this in the paper.${before ? '\nThe learner\'s question before this one, and the answer they got, come first. The new question may lean on them, as in "why?" or "what about the other one?". Use them only to understand what is being asked. The answer must still come from the numbered sentences.' : ""}`,
    },
    {
      role: "user",
      content: `${before ? `Earlier question: ${before.q}\nEarlier answer: ${before.a}\n\n` : ""}Question: ${question}\n\nSentences:\n${sent.map((l, i) => `${i + 1}. ${l.text}`).join("\n")}${parts.length ? `\n\nParts of the model:\n${[...parts, "None of these parts"].map((p, i) => `${String.fromCharCode(65 + i)}. ${p}`).join("\n")}` : ""}`,
    },
  ];
}

/** Reads the model's reply: which sentences it chose (never more than three, never one that is not there), which part of the model it named, and what it said. */
export function chosen(reply: string, count: number, parts = 0) {
  // Each line is found by its label, so a line left out or repeated does not shift the others. Parts have letters so they are never mixed up with sentence numbers.
  const line = (label: string) => new RegExp(`^[\\s*#-]*${label}[\\s:*-]*(.*)$`, "im").exec(reply)?.[1].trim() ?? "";
  const picks = [
    ...new Set(
      line("sentences")
        .split(/[,\s]+/)
        .filter((n) => /^\d+\.?$/.test(n))
        .map((n) => parseInt(n) - 1),
    ),
  ]
    .filter((i) => i >= 0 && i < count)
    .slice(0, 3);
  const named = (/^[a-z](?![a-z])/i.exec(line("part"))?.[0].toUpperCase().charCodeAt(0) ?? 0) - 65;
  const said = (reply.split(/^[\s*#-]*answer[\s:*-]*/im)[1] ?? "")
    .split(/^[\s*#-]*(?:sentences|part|answer)\b/im)[0]
    .replace(/\s+/g, " ")
    .trim();
  return { picks, said, part: named >= 0 && named < parts ? named : undefined };
}

/**
 * A reply in an Indian language without a long English ending. In 42 Hindi replies, one ended with a sentence copied from the paper.
 * It is cut only at the very end and only after a sentence that ends in the learner's own letters, so "vs." or "et al." never cuts a sentence in half. Under eight words it is kept, because it may be a paper's name.
 */
export const native = (said: string) =>
  said.replace(/(।|[\u0900-\u0D7F][.?!])\s+([^\u0900-\u0D7F]+)$/, (all, end: string, rest: string) =>
    rest.trim().split(/\s+/).length < 8 ? all : end,
  );

// ponytail: answers are remembered in one server's memory, so each server learns them again. Use a shared store when the site runs on many.
/** Answers to typed questions already asked of the same paper. Many learners tap the same starter question, and the second one costs no Sarvam call. */
const kept = new Map<string, Answer>(),
  KEPT = 500;

/** Hears or reads a question, finds the paper's own sentences that answer it, and writes a short answer in the asker's language. */
export async function answer(
  all: Line[],
  asked: {
    audio?: Blob;
    question?: string;
    parts?: string[];
    before?: Before;
    /** The language to answer in, when the question was tapped and not written by the asker: the one they read the site in. */ language?: Language;
  },
  ai: { identify: typeof identify; listen: typeof dictate; think: typeof think; translate: typeof translate; check?: typeof decide } = {
    identify,
    listen: dictate,
    think,
    translate,
    check: decide,
  },
  /** Given the answer before its first sentence has been put into the asker's language. That is the slowest step, and the reply can be shown and spoken without it. */ early?: (
    first: Answer,
  ) => void,
): Promise<Answer> {
  const times = [Date.now()],
    lap = <T>(x: T) => (times.push(Date.now()), x);
  const key = asked.audio
    ? ""
    : createHash("sha256")
        .update(
          JSON.stringify([
            (asked.question ?? "").trim().toLowerCase(),
            asked.parts ?? [],
            asked.before ?? 0,
            asked.language ?? 0,
            fit(all).map((l) => l.text),
          ]),
        )
        .digest("base64");
  const before = kept.get(key);
  if (before) return { ...before, took: [0, 0, 0] };
  const heard = lap(
    asked.audio
      ? await ai.listen(asked.audio, [...TERMS, ...names(all.map((l) => l.text))])
      : { text: (asked.question ?? "").trim(), language: asked.language ?? (await typedIn(asked.question ?? "", ai.identify)) },
  );
  if (!heard.text) throw new Error("No question was heard.");
  // A language Bulbul does not speak is answered in English.
  const language: Language = heard.language && heard.language in LANGUAGES ? (heard.language as Language) : "en-IN";
  const sent = fit(all),
    parts = asked.parts ?? [],
    { picks, said, part } = chosen(lap(await ai.think(prompt(heard.text, sent, language, parts, asked.before))), sent.length, parts.length);
  const found = picks.length > 0 && said.length > 0;
  // The paper is in English. For a learner who asked in another language, the sentence that answers best is also put into theirs. If that fails or is slow, it is shown without.
  // ponytail: only the first sentence, because translation costs as much per character as the voice and three would double the price of a question. Translate the others when one is tapped if learners want them.
  const reply = found ? (language === "en-IN" ? said : native(said)) : (NONE[language] ?? (said || NONE["en-IN"]!));
  // A second model checks the first. A sentence is shown as the paper's answer only if Sarvam Prism agrees that it states what was asked.
  // The reply is often right while a sentence beside it is not the one that says so. Then the sentences that share the reply's rarest words are checked too.
  let plain: Line[] = picks.map((i) => sent[i]),
    near: true | undefined,
    checked: number | undefined;
  if (found && ai.check) {
    const began = Date.now(),
      sure = await stated(heard.text, plain, ai.check);
    if (!sure.some(Number.isNaN)) {
      let good = plain.filter((_, i) => sure[i] >= SURE);
      if (!good.length) {
        const more = support(`${said} ${heard.text}`, sent).filter((l) => !plain.includes(l)),
          again = more.length ? await stated(heard.text, more, ai.check) : [];
        good = more
          .map((l, i) => ({ l, sure: again[i] }))
          .filter((x) => x.sure >= SURE)
          .sort((a, b) => b.sure - a.sure)
          .slice(0, 3)
          .map((x) => x.l);
      }
      if (good.length) plain = good;
      else near = true;
      checked = (Date.now() - began) / 1000;
    }
  }
  const where = found && !near ? (PAGE[language]?.(plain[0].page) ?? "") : "";
  const whole = (quotes: Line[]): Answer => ({
    heard,
    quotes: found ? quotes : [],
    reply,
    language,
    spoken: (near ? (NEAR[language] ?? "") : "") + reply + where,
    took: times.slice(1).map((t, i) => (t - times[i]) / 1000 - (i === 2 ? (checked ?? 0) : 0)),
    part: found && !near ? part : undefined,
    through: sent.length < all.length ? sent.at(-1)?.page : undefined,
    near,
    checked,
  });
  const theirs = found && language !== "en-IN";
  if (theirs) early?.(whole(plain));
  const made = whole(
    lap(
      theirs ? [{ ...plain[0], translated: await ai.translate(plain[0].text, language).catch(() => undefined) }, ...plain.slice(1)] : plain,
    ),
  );
  // Only a whole answer is remembered: one whose translation failed should get another try.
  if (key && found && (language === "en-IN" || made.quotes[0].translated)) {
    if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
    kept.set(key, made);
  }
  return made;
}

/** The five things a reader should be able to say about any paper, each with the question Sarvam Prism is asked about the sentences chosen for it. */
export const POINTS = [
  ["PROBLEM", "The problem", "What problem or gap does this paper set out to solve?", "the problem or gap the paper sets out to solve."],
  [
    "IDEA",
    "The main idea",
    "What is the main idea or contribution of this paper?",
    "the main idea or contribution, as the authors sum it up.",
  ],
  ["METHOD", "How it works", "How does the method or system in this paper work?", "how the method or system works."],
  ["RESULT", "The main result", "What is the main result of this paper?", "the main result, with its number if there is one."],
  [
    "LIMITS",
    "Its limits",
    "What limitation, weakness or open problem do the authors admit?",
    "a limitation, weakness or open problem that the authors admit.",
  ],
] as const;
/**
 * The paper's own sentences for each of those five points, to mark a reader's explanation against.
 * Sarvam 105B reads the whole paper once and names up to two sentences for each point. Sarvam Prism then checks every one, and a
 * sentence that does not state its point is dropped. A point the paper does not state, often its limits, is left out.
 */
// ponytail: set by eye on the ten points of two papers. A paper's summary of its method or result is a broader thing than the answer to one question, and Prism gave 0.43 and 0.47 to two good ones and 0.34 or less to the poor ones. Try it on more papers if good points are being dropped.
const POINT = 0.4;
export async function points(all: Line[], ai: { think: typeof think; check?: typeof decide } = { think, check: decide }) {
  const sent = fit(all);
  const reply = await ai.think([
    {
      role: "system",
      content: `You help a beginner study one research paper. You get the paper's sentences, numbered.
For each of the five things below, find the sentences in which the paper itself states it most directly, best first: at most three for each. Write 0 if the paper does not state it.
Reply with exactly these five lines and nothing else, each starting with its label, then only the numbers, separated by commas, and never the sentences themselves:
${POINTS.map(([label, , , what]) => `${label}: ${what}`).join("\n")}`,
    },
    // The lines are asked for again after the sentences. With only the request above, an 80-page paper got a written summary back, with no numbers in it.
    {
      role: "user",
      content: `Sentences:\n${sent.map((l, i) => `${i + 1}. ${l.text}`).join("\n")}\n\nNow reply with the five lines, ${POINTS.map(([label]) => label).join(", ")}: each label, then at most three sentence numbers and nothing else.`,
    },
  ]);
  const found = await Promise.all(
    POINTS.map(async ([label, name, question]) => {
      // A line counts only if a number follows its label, since the model sometimes repeats the five labels with their descriptions first.
      const said = new RegExp(`^[\\s*#-]*${label}[\\s:*-]*(\\d.*)$`, "im").exec(reply)?.[1] ?? "";
      // Only the numbers the line opens with count: when the model copies a sentence out after its number, the digits inside it are not choices.
      const quotes = [...new Set((/^[\d,.\s]+/.exec(said)?.[0].match(/\d+/g) ?? []).map((n) => +n - 1))]
        .filter((i) => i >= 0 && i < sent.length)
        .slice(0, 3)
        .map((i) => sent[i]);
      const sure = quotes.length && ai.check ? await stated(question, quotes, ai.check) : [];
      if (sure.some(Number.isNaN)) return { name, quotes: quotes.slice(0, 2) };
      // The two Prism is surest of. One that says nearly the same as a better one, as an abstract and an introduction often do, is left out.
      const words = (l: Line) => new Set(l.text.toLowerCase().match(/[a-z]{4,}/g) ?? []),
        alike = (a: Line, b: Line) => {
          const x = words(a),
            y = words(b);
          return [...x].filter((w) => y.has(w)).length > 0.6 * Math.min(x.size, y.size);
        };
      return {
        name,
        quotes: quotes
          .map((l, i) => ({ l, sure: sure[i] }))
          .filter((x) => x.sure >= POINT)
          .sort((a, b) => b.sure - a.sure)
          .map((x) => x.l)
          .filter((l, i, kept) => !kept.slice(0, i).some((k) => alike(k, l)))
          .slice(0, 2),
      };
    }),
  );
  return found.filter((p) => p.quotes.length);
}

/** What to tell someone when the question could not be answered, and the status that goes with it. None of these shows the key. */
export function trouble(e: unknown): [string, number] {
  const why = (e as Error).message;
  if (why === "No question was heard.") return ["We could not hear a question in that. Try again, a little closer to the microphone.", 400];
  // These will not get better by trying again, so the learner is told what is wrong.
  if (why.startsWith("SARVAM_API_KEY is not set")) return ["Asking is not switched on here yet: this server has no Sarvam key.", 503];
  if (/answered 40[13]/.test(why)) return ["Sarvam refused this server's key, so it cannot answer right now.", 503];
  if (why.includes("answered 429")) return ["A lot of people are asking right now. Try again in a few seconds.", 503];
  if (why.includes("answered 402")) return ["This site's Sarvam credit has run out, so it cannot answer right now.", 503];
  return ["Sarvam's models did not answer in time. Try again in a moment.", 502];
}

const mark = (s: string) =>
  createHmac("sha256", process.env.SARVAM_API_KEY ?? "")
    .update(s)
    .digest("base64url");
/**
 * The address that speaks one reply. It is signed, so nobody can make our key speak a text of their own.
 * It is the same address all day and stops working at the end of the next day, so a reply that was spoken once is kept and costs nothing to hear again.
 */
export function sayLink(text: string, language: Language, now = Date.now()) {
  const q = new URLSearchParams({ text, language, until: String((Math.floor(now / 864e5) + 2) * 864e5) });
  return `/api/say?${q}&mark=${mark(q.toString())}`;
}
/** What a say link asks for, or nothing if it was changed or is too old. */
export function sayRequest(params: URLSearchParams, now = Date.now()) {
  const q = new URLSearchParams(params),
    given = Buffer.from(q.get("mark") ?? "");
  q.delete("mark");
  const want = Buffer.from(mark(q.toString()));
  if (given.length !== want.length || !timingSafeEqual(given, want) || !(+(q.get("until") ?? 0) > now)) return undefined;
  return { text: q.get("text") ?? "", language: q.get("language") as Language };
}

// ponytail: these counts live in one server's memory, so several servers each allow this many. Use a shared store before the site is busy.
const PER_MINUTE = 12,
  PER_VISITOR = 120,
  seen = new Map<string, number[]>(),
  used = new Map<string, number>();
let day = 0,
  today = 0;
const BACK = "They come back at 5:30 in the morning, India time, and every walk still works without them.";
/**
 * Each call costs money, so one visitor gets a dozen a minute and 120 a day (about sixty questions with their spoken answers), and the whole site a few hundred a day.
 * Gives the sentence to show when a call is refused, or nothing when it may go ahead.
 * SARVAM_DAY_BUDGET is how many calls a server makes in a day. Set it to 0 to stop spending at once: asking pauses and the rest of the site carries on. Anything that is not a number counts as 0.
 * Call it only once the request has been read and found whole: a request with nothing in it must not use up the day (found in the audit of 27 December 2026).
 */
export function refused(request: Request, now = Date.now()) {
  // A page on another website can make its visitors' browsers post here, each from their own address, which walks round the limit for one visitor.
  // Browsers say where a request comes from and a page cannot change that. A program that sends neither header is held by the counts below.
  const site = request.headers.get("sec-fetch-site"),
    origin = request.headers.get("origin");
  if (site ? site !== "same-origin" && site !== "none" : origin && !ours(origin, request))
    return "This can only be asked from Paper Playground's own pages.";
  if (Math.floor(now / 864e5) !== day) {
    day = Math.floor(now / 864e5);
    today = 0;
    seen.clear();
    used.clear();
  }
  const who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local",
    recent = (seen.get(who) ?? []).filter((t) => t > now - 60_000),
    mine = used.get(who) ?? 0;
  if (today >= (+(process.env.SARVAM_DAY_BUDGET ?? 600) || 0)) return `Today's free questions on this site are used up. ${BACK}`;
  if (mine >= PER_VISITOR) return `You have used today's free questions. ${BACK}`;
  if (recent.length >= PER_MINUTE) return "That is a lot in a short time. Wait a minute and try again.";
  seen.set(who, [...recent, now]);
  used.set(who, mine + 1);
  today++;
}
const ours = (origin: string, request: Request) => {
  try {
    return new URL(origin).host === (request.headers.get("x-forwarded-host") ?? request.headers.get("host"));
  } catch {
    return false;
  }
};
// ponytail: a question counts as one call whatever the paper's length, by the owner's decision of 27 December 2026. Count by length if long texts are sent to run up the bill.
