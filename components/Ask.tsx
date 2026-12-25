"use client";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";

type Reply = { heard: string; quotes: { page: number; text: string; translated?: string }[]; reply: string; /** Such as ta-IN, and its name, Tamil. */ language: string; named: string; through?: number; say: string };
/** Seconds of speech in one question, and how much of a paper goes with it. The server reads about half of this much, so more would only slow the upload. */
const LONGEST = 20, MOST = 150_000;
/** A press shorter than this many milliseconds is a tap, not a question. */
const SHORTEST = 500, HOLD = "Hold the button while you speak, and let go to send.";
/** Questions to tap, so nobody starts from an empty box. The last shows that any language works. */
const STARTERS = ["What problem does this paper solve?", "What is the main result?", "इस पेपर का main idea क्या है?"];

/** Ask the open paper a question, out loud or typed. The answer is the paper's own sentences, then a short reply spoken in the asker's language. */
export function Ask({ pages, parts, onPart, starters = STARTERS, children }: { starters?: string[]; /** The paper's pages, or how to get them when they are first needed. */ pages: string[] | (() => Promise<string[]>); /** The parts of the 3D model beside the panel, if there is one. */ parts?: string[]; /** Told which of those parts an answer is about, or none. */ onPart?: (i?: number) => void; /** Shown under the answer. */ children?: ReactNode }) {
  const [state, setState] = useState<"idle" | "listening" | "fetching" | "thinking">("idle"), busy = state === "fetching" || state === "thinking", [got, setGot] = useState<Reply>(), [problem, setProblem] = useState(""), [typed, setTyped] = useState(""), [silent, setSilent] = useState(false), [tries, setTries] = useState(0), [mic, setMic] = useState({ level: 0, seconds: 0 });
  const recorder = useRef<MediaRecorder>(undefined), limit = useRef(0), deaf = useRef<() => void>(undefined), held = useRef(false), shown = useRef<HTMLParagraphElement>(null);
  // On a phone the answer lands below the buttons, out of sight, so the panel moves to it.
  useEffect(() => { if (got) shown.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [got]);
  // A paper that has to be fetched is started as soon as the panel opens, so the first answer is not kept waiting for it.
  useEffect(() => { if (typeof pages === "function") pages().catch(() => {}); }, [pages]);
  useEffect(() => () => { clearTimeout(limit.current); deaf.current?.(); recorder.current?.stream.getTracks().forEach((t) => t.stop()); }, []);

  const send = async (asked: { audio?: Blob; question?: string }) => {
    setProblem(""); setSilent(false); onPart?.();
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
    if (asked.audio) form.set("audio", asked.audio); else form.set("question", asked.question ?? "");
    try {
      const r = await fetch("/api/ask", { method: "POST", body: form }), a = await r.json();
      if (r.ok) { setGot({ ...a, through: a.through ?? (sent.length < all.length ? sent.length : undefined) }); setTyped(""); onPart?.(a.part ?? undefined); }
      else setProblem(a.problem ?? "Something went wrong. Try again.");
    } catch { setProblem("We could not reach the server. Check your connection and try again."); }
    setState("idle");
  };
  // The button is held while speaking and let go to send, as on a walkie-talkie, so nothing is sent by a pause or a noisy room.
  const release = () => { held.current = false; if (recorder.current?.state === "recording") recorder.current.stop(); };
  const press = async () => {
    if (held.current || state !== "idle") return;
    held.current = true; setProblem("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), /* A voice needs far less than the browser's usual sound quality, and a smaller file reaches the server sooner on a slow phone. */ rec = new MediaRecorder(stream, { audioBitsPerSecond: 32_000 }), parts: Blob[] = [];
      // The first time, the browser asks for the microphone and the finger comes up to answer it. A quick tap ends the same way.
      if (!held.current) { stream.getTracks().forEach((t) => t.stop()); setProblem(HOLD); return; }
      rec.ondataavailable = (e) => parts.push(e.data);
      rec.onstop = () => { clearTimeout(limit.current); deaf.current?.(); stream.getTracks().forEach((t) => t.stop()); held.current = false; if (Date.now() - began < SHORTEST) { setState("idle"); setProblem(HOLD); } else send({ audio: new Blob(parts, { type: rec.mimeType }) }); };
      const end = () => { if (rec.state === "recording") rec.stop(); }, began = Date.now();
      recorder.current = rec; rec.start(); setMic({ level: 0, seconds: 0 }); setState("listening");
      limit.current = window.setTimeout(end, LONGEST * 1000);
      // The learner sees that they are heard. If the browser will not measure the sound, the question is still recorded.
      try {
        const sound = new AudioContext(), ear = sound.createAnalyser(), wave = new Uint8Array(ear.fftSize);
        sound.createMediaStreamSource(stream).connect(ear);
        const tick = window.setInterval(() => {
          ear.getByteTimeDomainData(wave);
          const level = Math.sqrt(wave.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / wave.length), now = Date.now();
          setMic({ level, seconds: Math.floor((now - began) / 1000) });
        }, 100);
        deaf.current = () => { clearInterval(tick); sound.close(); deaf.current = undefined; };
      } catch { /* No meter. */ }
    } catch { held.current = false; setProblem("Your browser did not let us use the microphone. Type your question instead."); }
  };
  // Browsers know Odia as "or".
  const lang = got?.language.slice(0, 2).replace("od", "or") ?? "en";

  return (
    <div className="ask">
      <h3>Ask this paper</h3>
      <p>Ask out loud or type, in English, Hindi, Tamil or eight more Indian languages. You get the paper&apos;s own sentences with their pages, then a short answer read aloud in your language.</p>
      <button className="button" aria-pressed={state === "listening"} disabled={busy} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); press(); }} onPointerUp={release} onPointerCancel={release} onBlur={release} onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); if (!e.repeat) press(); } }} onKeyUp={(e) => { if (e.key === " " || e.key === "Enter") release(); }}>{state === "listening" ? "Let go to send" : "Hold to talk"}</button>
      {state === "listening" && <p className="mic"><meter min={0} max={0.25} value={Math.min(mic.level, 0.25)} aria-label="How loud the microphone hears you" /><span>0:{String(mic.seconds).padStart(2, "0")} of 0:{LONGEST}</span></p>}
      <form className="find" onSubmit={(e: FormEvent) => { e.preventDefault(); if (typed.trim() && state === "idle") send({ question: typed }); }}>
        <input type="text" name="question" value={typed} maxLength={300} aria-label="Type a question about this paper" placeholder="What is attention?" autoComplete="off" enterKeyHint="send" onChange={(e) => setTyped(e.target.value)} />
        <button className="button quiet" disabled={state !== "idle"}>Ask</button>
      </form>
      <div className="chips" role="group" aria-label="Questions to start with">{starters.map((q) => <button key={q} lang={/[\u0900-\u097F]/.test(q) ? "hi" : undefined} disabled={state !== "idle"} onClick={() => send({ question: q })}>{q}</button>)}</div>
      <p role="status">{state === "listening" ? "Listening. Let go to send." : state === "fetching" ? "Getting the paper from arXiv…" : state === "thinking" ? "Finding the answer in the paper…" : problem}</p>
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
          <audio key={got.say + tries} src={got.say} controls autoPlay aria-label="The answer, read aloud" onError={() => setSilent(true)} />
          {silent && <p>The voice did not arrive. <button className="link" onClick={() => { setSilent(false); setTries(tries + 1); }}>Try the voice again</button></p>}
          <p className="aside">{got.quotes.some((q) => q.translated) ? `The short answer and the ${got.named} under the first sentence are` : "The short answer is"} written by Sarvam&apos;s models and not checked by a person, so check {got.quotes.some((q) => q.translated) ? "them" : "it"} against the paper&apos;s own sentences above.{got.through ? ` This paper is long, so we looked at pages 1 to ${got.through} only.` : ""}</p>
        </>
      )}
      <p className="aside">Asking sends your question and this paper&apos;s text to Sarvam, whose models hear, answer and speak.</p>
    </div>
  );
}
