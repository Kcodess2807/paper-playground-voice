"use client";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { Heard, NO_MIC, useTalk, Keyed } from "./Talk";
import { Sound } from "./Sound";
import { eachLine } from "../lib/lines";

type Reply = { heard: string; quotes: { page: number; text: string; translated?: string }[]; reply: string; /** Such as ta-IN, and its name, Tamil. */ language: string; named: string; through?: number; say: string };
/** How much of a paper goes with a question. The server reads about half of this much, so more would only slow the upload. */
const MOST = 150_000;
/** The question a voice last handed over, so it is asked once however often the panel is opened again. */
let last: object | undefined;
/** Questions to tap, so nobody starts from an empty box. The last shows that any language works. */
const STARTERS = ["What problem does this paper solve?", "What is the main result?", "इस पेपर का main idea क्या है?"];

/** Ask the open paper a question, out loud or typed. The answer is the paper's own sentences, then a short reply spoken in the asker's language. */
export function Ask({ pages, parts, onPart, asked, starters = STARTERS, children }: { starters?: string[]; /** A question that was said to the site and belongs to this paper. */ asked?: { q: string }; /** The paper's pages, or how to get them when they are first needed. */ pages: string[] | (() => Promise<string[]>); /** The parts of the 3D model beside the panel, if there is one. */ parts?: string[]; /** Told which of those parts an answer is about, or none. */ onPart?: (i?: number) => void; /** Shown under the answer. */ children?: ReactNode }) {
  const [state, setState] = useState<"idle" | "fetching" | "thinking">("idle"), busy = state !== "idle", [got, setGot] = useState<Reply>(), [problem, setProblem] = useState(""), [typed, setTyped] = useState(""), [silent, setSilent] = useState(false), [tries, setTries] = useState(0);
  const shown = useRef<HTMLParagraphElement>(null), turn = useRef(0);
  // On a phone the answer lands below the buttons, out of sight, so the panel moves to it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (got) shown.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [got?.say]);
  // A paper that has to be fetched is started as soon as the panel opens, so the first answer is not kept waiting for it.
  useEffect(() => { if (typeof pages === "function") pages().catch(() => {}); }, [pages]);

  const send = async (asked: { audio?: Blob; question?: string }) => {
    setProblem(""); setSilent(false); onPart?.();
    const mine = ++turn.current;
    let all = pages as string[];
    if (typeof pages === "function") {
      setState("fetching");
      try { all = await pages(); } catch { setProblem("We could not get this paper from arXiv. Check your connection and try again."); setState("idle"); return; }
    }
    setState("thinking");
    let size = 0;
    const sent = all.filter((p) => (size += p.length) <= MOST || size === p.length), form = new FormData();
    form.set("pages", JSON.stringify(sent.map((p) => p.slice(0, 40_000))));
    if (parts) form.set("parts", JSON.stringify(parts));
    // The last question and its answer go along, so "why?" is understood.
    if (got?.quotes.length) form.set("before", JSON.stringify({ q: got.heard.slice(0, 300), a: got.reply.slice(0, 700) }));
    if (asked.audio) form.set("audio", asked.audio); else form.set("question", asked.question ?? "");
    try {
      const r = await fetch("/api/ask", { method: "POST", body: form });
      if (!r.ok) setProblem((await r.json()).problem ?? "Something went wrong. Try again.");
      else {
        // The answer comes first, and is shown and spoken. When the paper's sentence is also put into the asker's language, the same answer comes again with it.
        const take = (a: Reply & { part?: number }) => { if (mine !== turn.current) return; setGot({ ...a, through: a.through ?? (sent.length < all.length ? sent.length : undefined) }); setTyped(""); onPart?.(a.part ?? undefined); setState("idle"); };
        await eachLine(r, take);
      }
    } catch { if (mine === turn.current) setProblem("We could not reach the server. Check your connection and try again."); }
    if (mine === turn.current) setState("idle");
  };
  // A browser without a microphone can still type.
  const talk = useTalk((audio) => send({ audio }), state === "idle", (p) => setProblem(p === NO_MIC ? `${p} Type your question instead.` : p), "/api/ask", true), free = state === "idle" && !talk.listening;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (asked && asked !== last) { last = asked; send({ question: asked.q }); } }, [asked]);
  // Browsers know Odia as "or".
  const lang = got?.language.slice(0, 2).replace("od", "or") ?? "en";

  return (
    <div className="ask">
      <h3>Ask this paper</h3>
      <p>Ask out loud or type, in English, Hindi, Tamil or eight more Indian languages. You get the paper&apos;s own sentences with their pages, then a short answer read aloud in your language.</p>
      <button className="button" disabled={busy} {...talk.hold}>{talk.listening ? "Let go to send" : "Hold to talk"}</button>
      <Keyed />
      {talk.listening && <Heard mic={talk.mic} />}
      <form className="find" onSubmit={(e: FormEvent) => { e.preventDefault(); if (typed.trim() && free) send({ question: typed }); }}>
        <input type="text" name="question" value={typed} maxLength={300} aria-label="Type a question about this paper" placeholder="What is attention?" autoComplete="off" enterKeyHint="send" onChange={(e) => setTyped(e.target.value)} />
        <button className="button quiet" disabled={!free}>Ask</button>
      </form>
      <div className="chips" role="group" aria-label="Questions to start with">{starters.map((q) => <button key={q} lang={/[\u0900-\u097F]/.test(q) ? "hi" : undefined} disabled={!free} onClick={() => send({ question: q })}>{q}</button>)}</div>
      <p role="status">{talk.listening ? "Listening. Let go to send." : state === "fetching" ? "Getting the paper from arXiv…" : state === "thinking" ? "Finding the answer in the paper…" : problem}</p>
      {got && !busy && (
        <>
          <p className="label" ref={shown}>You asked</p>
          <p lang={lang}>{got.heard}</p>
          {!!got.quotes.length && <p className="label">The paper says</p>}
          {got.quotes.map((q) => <blockquote key={q.text}>{q.text}{q.translated && <span className="theirs" lang={lang}>{q.translated}</span>}<cite>Page {q.page}</cite></blockquote>)}
          <p className="label">{got.language === "en-IN" ? "In short" : `In ${got.named}`}</p>
          <p lang={lang}>{got.reply}</p>
          {children}
          {/* Bulbul is sometimes slow or drops the sound, so the learner can ask for the voice again without asking the question again. */}
          <Sound key={got.say + tries} src={got.say} controls autoPlay aria-label="The answer, read aloud" onError={() => setSilent(true)} />
          {silent && <p>The voice did not arrive. <button className="link" onClick={() => { setSilent(false); setTries(tries + 1); }}>Try the voice again</button></p>}
          <p className="aside">{got.quotes.some((q) => q.translated) ? `The short answer and the ${got.named} under the first sentence are` : "The short answer is"} written by Sarvam&apos;s models and not checked by a person, so check {got.quotes.some((q) => q.translated) ? "them" : "it"} against the paper&apos;s own sentences above.{got.through ? ` This paper is long, so we looked at pages 1 to ${got.through} only.` : ""}</p>
        </>
      )}
      <p className="aside">Asking sends your question and this paper&apos;s text to Sarvam, whose models hear, answer and speak.</p>
    </div>
  );
}
