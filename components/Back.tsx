"use client";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Heard, NO_MIC, useTalk } from "./Talk";

type Got = { heard: string; got: number[]; of: number; reply: string; language: string; say: string };
/** The best try at each paper, kept in this browser only. */
const KEY = "backs";
const kept = (): Record<string, [number, number]> => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; } };

/** At the end of a walk, the learner says the model back in their own words and sees which steps they covered. Without a try, it is the list of steps to check oneself against. */
export function Back({ paper, steps, onVisit }: { paper: string; steps: { id: string; name: string; say: string }[]; onVisit: (id: string) => void }) {
  const [busy, setBusy] = useState(false), [got, setGot] = useState<Got>(), [problem, setProblem] = useState(""), [typed, setTyped] = useState(""), [best, setBest] = useState<[number, number]>(), [silent, setSilent] = useState(false);
  const shown = useRef<HTMLParagraphElement>(null);
  useEffect(() => setBest(kept()[paper]), [paper]);
  useEffect(() => { if (got) shown.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [got]);
  const send = async (said: Blob | string) => {
    setProblem(""); setSilent(false); setBusy(true);
    const form = new FormData(); form.set("paper", paper); form.set("steps", JSON.stringify(steps.map((s) => s.id)));
    if (typeof said === "string") form.set("text", said); else form.set("audio", said);
    try {
      const r = await fetch("/api/back", { method: "POST", body: form }), a = await r.json();
      if (!r.ok) setProblem(a.problem ?? "Something went wrong. Try again.");
      else {
        setGot(a); setTyped("");
        // Only a better try replaces the one remembered.
        const all = kept(), was = all[paper];
        if (!was || a.got.length >= was[0]) { try { localStorage.setItem(KEY, JSON.stringify({ ...all, [paper]: [a.got.length, a.of] })); } catch { /* A browser may keep nothing. */ } setBest([a.got.length, a.of]); }
      }
    } catch { setProblem("We could not reach the server. Check your connection and try again."); }
    setBusy(false);
  };
  const talk = useTalk(send, !busy, (p) => setProblem(p === NO_MIC ? `${p} Type it instead.` : p), "/api/back");
  // Browsers know Odia as "or".
  const lang = got?.language.slice(0, 2).replace("od", "or") ?? "en";
  return (
    <details className="says recall back" open>
      <summary>Explain it in your own words</summary>
      <p>Hold the button and say what this model does. English, Hindi, Tamil or eight more Indian languages. You have 20 seconds.</p>
      <button className="button" disabled={busy} {...talk.hold}>{talk.listening ? "Let go to send" : "Hold and explain"}</button>
      {talk.listening && <Heard mic={talk.mic} />}
      <details><summary>Type it instead</summary>
        <form className="find" onSubmit={(e: FormEvent) => { e.preventDefault(); if (typed.trim() && !busy) send(typed); }}>
          <input type="text" value={typed} maxLength={600} aria-label="Your explanation of this model" autoComplete="off" enterKeyHint="send" onChange={(e) => setTyped(e.target.value)} />
          <button className="button quiet" disabled={busy}>Check</button>
        </form>
      </details>
      <p role="status">{talk.listening ? "Listening. Let go to send." : busy ? "Checking what you said against each step…" : problem}</p>
      {got && !busy && <>
        <p className="label" ref={shown}>You said</p>
        <p lang={lang}>{got.heard}</p>
        <p className="told" lang={lang}>{got.reply}</p>
        <audio key={got.say} src={got.say} controls autoPlay aria-label="The result, read aloud" onError={() => setSilent(true)} />
        {silent && <p>The voice did not arrive. The result is written above.</p>}
      </>}
      {!got && best && <p>Your best on this paper so far: <b data-keep>{best[0]} / {best[1]}</b></p>}
      <p className="label">{got ? "Step by step" : "Or check yourself: say each step, then open it"}</p>
      {steps.map((s, i) => { const hit = got?.got.includes(i); return (
        <details key={s.id} name="recall" data-hit={got ? hit : undefined}>
          <summary><span>{s.name}</span>{got && <b>{hit ? "Covered" : "Left out"}</b>}</summary>
          <p>{s.say}</p>
          {got && !hit && <button className="link" onClick={() => onVisit(s.id)}>Go to this step</button>}
        </details>
      ); })}
      <p className="aside">Explaining sends what you say to Sarvam. Sarvam 105B, a language model, checks it against our explanation of each step. No person checks it, and it can miss a point you made.</p>
    </details>
  );
}
