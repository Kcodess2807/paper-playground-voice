import { clean } from "./read-paper.ts";
import { createHmac, timingSafeEqual } from "node:crypto";
import { listen, think, type Language, type Message } from "./sarvam.ts";

/** One sentence of a paper and the page it is on. */
export type Line = { page: number; text: string };
export type Answer = { heard: { text: string; language: string | null }; quotes: Line[]; reply: string; language: Language; /** The reply as it is read aloud, with the page it came from. */ spoken: string; /** Seconds each step took: hearing, then finding. */ took: number[]; /** Set when the paper was too long to send whole: the last page we looked at. */ through?: number };

// ponytail: a long paper is cut at this many characters, about 15 pages. Pick sentences by search first if longer papers matter.
const MOST = 60_000;
const NAMES: Record<Language, string> = { "en-IN": "simple English, or Hinglish in Latin letters if the question is in Hinglish", "hi-IN": "Hindi as students speak it, in Devanagari" };
const NONE: Record<Language, string> = { "en-IN": "I could not find a sentence in this paper that answers that. Try asking it another way.", "hi-IN": "इस पेपर में मुझे इसका जवाब देने वाला वाक्य नहीं मिला। सवाल दूसरे तरीके से पूछकर देखिए।" };
/** Words Saaras is told to expect, because technical words are the likeliest to be misheard. */
const TERMS = ["attention", "transformer", "encoder", "decoder", "embedding", "layer", "gradient", "dataset", "training", "model"];

/** The paper's sentences in reading order, without the reference list. Fragments, formulas and table rows are left out. A section heading stays with the sentence after it. */
export function lines(pages: string[]): Line[] {
  return clean(pages).body.flatMap((page, i) => page.split(/(?<=[.?!])\s+(?=[A-Z]|\d+(?:\.\d+)* [A-Z])/).map((s) => s.trim())
    .filter((s) => s.length >= 40 && s.length <= 500 && (s.match(/[a-z ]/gi)?.length ?? 0) > s.length * 0.8)
    .map((text) => ({ page: i + 1, text })));
}

/** As many sentences from the start as fit in one request. */
export function fit(all: Line[]) {
  let size = 0;
  const n = all.findIndex((l) => (size += l.text.length) > MOST);
  return n < 0 ? all : all.slice(0, n);
}

export function prompt(question: string, sent: Line[], language: Language): Message[] {
  return [
    { role: "system", content: `You help a beginner understand one research paper. You get the paper's sentences, numbered, and the learner's question.
Line 1 of your reply: the numbers of the one to three sentences that most directly answer the question, best first, separated by commas. Prefer a sentence that defines or states the answer over one that only mentions the topic, and leave out any that do not help. Write 0 if none of them answers it.
Line 2: answer the question in one or two short sentences in ${NAMES[language]}, the way you would explain it to a friend in first year, using only what those sentences say. Do not copy the paper's wording. Keep only the technical terms in English. It will be read aloud, so use no symbols, brackets or lists.` },
    { role: "user", content: `Question: ${question}\n\nSentences:\n${sent.map((l, i) => `${i + 1}. ${l.text}`).join("\n")}` },
  ];
}

/** Reads the model's reply: which sentences it chose (never more than three, never one that is not there) and what it said. */
export function chosen(reply: string, count: number) {
  const [first = "", ...rest] = reply.trim().split("\n");
  const picks = [...new Set((first.match(/\d+/g) ?? []).map((n) => +n - 1))].filter((i) => i >= 0 && i < count).slice(0, 3);
  return { picks, said: rest.join(" ").replace(/\s+/g, " ").trim() };
}

/** Hears or reads a question, finds the paper's own sentences that answer it, and writes a short answer in the asker's language. */
export async function answer(all: Line[], asked: { audio?: Blob; question?: string }): Promise<Answer> {
  const times = [Date.now()], lap = <T,>(x: T) => (times.push(Date.now()), x);
  const heard = lap(asked.audio ? await listen(asked.audio, TERMS) : { text: (asked.question ?? "").trim(), language: /[\u0900-\u097F]/.test(asked.question ?? "") ? "hi-IN" : "en-IN" });
  if (!heard.text) throw new Error("No question was heard.");
  // Bulbul speaks the two languages we have tried. Any other is answered in English.
  const language: Language = heard.language === "hi-IN" ? "hi-IN" : "en-IN";
  const sent = fit(all), { picks, said } = chosen(lap(await think(prompt(heard.text, sent, language))), sent.length);
  const quotes = picks.map((i) => sent[i]), found = quotes.length > 0 && said.length > 0;
  const reply = found ? said : NONE[language];
  const where = found ? (language === "hi-IN" ? ` यह पेज ${quotes[0].page} पर लिखा है।` : ` This is on page ${quotes[0].page}.`) : "";
  return { heard, quotes: found ? quotes : [], reply, language, spoken: reply + where, took: times.slice(1).map((t, i) => (t - times[i]) / 1000), through: sent.length < all.length ? sent.at(-1)?.page : undefined };
}

const mark = (s: string) => createHmac("sha256", process.env.SARVAM_API_KEY ?? "").update(s).digest("base64url");
/** The address that speaks one reply. It is signed, so nobody can make our key speak a text of their own, and it stops working after five minutes. */
export function sayLink(text: string, language: Language, now = Date.now()) {
  const q = new URLSearchParams({ text, language, until: String(now + 300_000) });
  return `/api/say?${q}&mark=${mark(q.toString())}`;
}
/** What a say link asks for, or nothing if it was changed or is too old. */
export function sayRequest(params: URLSearchParams, now = Date.now()) {
  const q = new URLSearchParams(params), given = Buffer.from(q.get("mark") ?? "");
  q.delete("mark");
  const want = Buffer.from(mark(q.toString()));
  if (given.length !== want.length || !timingSafeEqual(given, want) || !(+(q.get("until") ?? 0) > now)) return undefined;
  return { text: q.get("text") ?? "", language: q.get("language") as Language };
}

// ponytail: these counts live in one server's memory, so several servers each allow this many. Use a shared store before the site is busy.
const PER_MINUTE = 12, PER_DAY = 600, seen = new Map<string, number[]>();
let day = 0, today = 0;
/** Each call costs money, so one visitor gets a dozen a minute and the whole site a few hundred a day. */
export function allowed(request: Request, now = Date.now()) {
  if (Math.floor(now / 864e5) !== day) { day = Math.floor(now / 864e5); today = 0; seen.clear(); }
  const who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local", recent = (seen.get(who) ?? []).filter((t) => t > now - 60_000);
  if (recent.length >= PER_MINUTE || today >= PER_DAY) return false;
  seen.set(who, [...recent, now]); today++;
  return true;
}
