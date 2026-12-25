"use client";
import { type FormEvent, useEffect, useRef, useState } from "react";

type Reply = { heard: string; quotes: { page: number; text: string }[]; reply: string; language: "en-IN" | "hi-IN"; through?: number; say: string };
/** Seconds of speech in one question, and how much of a paper goes with it. The server reads about half of this much, so more would only slow the upload. */
const LONGEST = 20, MOST = 150_000;

/** Ask the open paper a question, out loud or typed. The answer is the paper's own sentences, then a short reply spoken in the asker's language. */
export function Ask({ pages }: { pages: string[] }) {
  const [state, setState] = useState<"idle" | "listening" | "thinking">("idle"), [got, setGot] = useState<Reply>(), [problem, setProblem] = useState(""), [typed, setTyped] = useState(""), [silent, setSilent] = useState(false), [tries, setTries] = useState(0);
  const recorder = useRef<MediaRecorder>(undefined), limit = useRef(0);
  useEffect(() => () => { clearTimeout(limit.current); recorder.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  const send = async (asked: { audio?: Blob; question?: string }) => {
    setState("thinking"); setProblem(""); setSilent(false);
    let size = 0;
    const sent = pages.filter((p) => (size += p.length) <= MOST || size === p.length), form = new FormData();
    form.set("pages", JSON.stringify(sent.map((p) => p.slice(0, 40_000))));
    if (asked.audio) form.set("audio", asked.audio); else form.set("question", asked.question ?? "");
    try {
      const r = await fetch("/api/ask", { method: "POST", body: form }), a = await r.json();
      if (r.ok) { setGot({ ...a, through: a.through ?? (sent.length < pages.length ? sent.length : undefined) }); setTyped(""); }
      else setProblem(a.problem ?? "Something went wrong. Try again.");
    } catch { setProblem("We could not reach the server. Check your connection and try again."); }
    setState("idle");
  };
  const listen = async () => {
    if (state === "listening") { recorder.current?.stop(); return; }
    setProblem("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), rec = new MediaRecorder(stream), parts: Blob[] = [];
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => { clearTimeout(limit.current); stream.getTracks().forEach((t) => t.stop()); send({ audio: new Blob(parts, { type: rec.mimeType }) }); };
      recorder.current = rec; rec.start(); setState("listening");
      limit.current = window.setTimeout(() => rec.stop(), LONGEST * 1000);
    } catch { setProblem("Your browser did not let us use the microphone. Type your question instead."); }
  };
  const lang = got?.language === "hi-IN" ? "hi" : "en";

  return (
    <div className="ask">
      <h3>Ask this paper</h3>
      <p>Ask out loud in Hindi, Hinglish or English, or type. You get the paper&apos;s own sentences with their pages, then a short answer read aloud.</p>
      <button className="button" aria-pressed={state === "listening"} disabled={state === "thinking"} onClick={listen}>{state === "listening" ? "Stop and send" : "Ask out loud"}</button>
      <form className="find" onSubmit={(e: FormEvent) => { e.preventDefault(); if (typed.trim() && state === "idle") send({ question: typed }); }}>
        <input type="text" name="question" value={typed} maxLength={300} aria-label="Type a question about this paper" placeholder="What is attention?" autoComplete="off" enterKeyHint="send" onChange={(e) => setTyped(e.target.value)} />
        <button className="button quiet" disabled={state !== "idle"}>Ask</button>
      </form>
      <p role="status">{state === "listening" ? `Listening. Ask your question, up to ${LONGEST} seconds.` : state === "thinking" ? "Finding the answer in the paper…" : problem}</p>
      {got && state !== "thinking" && (
        <>
          <p className="label">You asked</p>
          <p lang={lang}>{got.heard}</p>
          {!!got.quotes.length && <p className="label">The paper says</p>}
          {got.quotes.map((q) => <blockquote key={q.text}>{q.text}<cite>Page {q.page}</cite></blockquote>)}
          <p className="label">{got.language === "hi-IN" ? "In Hindi" : "In short"}</p>
          <p lang={lang}>{got.reply}</p>
          {/* Bulbul is sometimes slow or drops the sound, so the learner can ask for the voice again without asking the question again. */}
          <audio key={got.say + tries} src={got.say} controls autoPlay aria-label="The answer, read aloud" onError={() => setSilent(true)} />
          {silent && <p>The voice did not arrive. <button className="link" onClick={() => { setSilent(false); setTries(tries + 1); }}>Try the voice again</button></p>}
          <p className="aside">The short answer is written and spoken by Sarvam&apos;s models and not checked by a person, so check it against the sentences above.{got.through ? ` This paper is long, so we looked at pages 1 to ${got.through} only.` : ""}</p>
        </>
      )}
      <p className="aside">Asking sends your question and this paper&apos;s text to Sarvam, whose models hear, answer and speak.</p>
    </div>
  );
}
