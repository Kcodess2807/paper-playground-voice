"use client";
import { useEffect, useState } from "react";
import { TONGUES, type Tongue, choose, html } from "../lib/tongue";
import { useTongue } from "./Tongue";

/** Reads one step of a walk aloud in the learner's language. Nothing is asked of Sarvam until they press play. */
export function Hear({ paper, part }: { paper: string; part: string }) {
  const language = useTongue(), [silent, setSilent] = useState(false), [tries, setTries] = useState(0);
  useEffect(() => setSilent(false), [paper, part, language]);
  return (
    <div className="hear">
      <label>Hear this step in <select value={language} onChange={(e) => choose(e.target.value as Tongue)}>{Object.entries(TONGUES).map(([code, name]) => <option key={code} value={code} lang={html(code)}>{name}</option>)}</select></label>
      <audio key={paper + part + language + tries} controls preload="none" src={`/api/hear?${new URLSearchParams({ paper, part, language })}`} aria-label="This step, read aloud" onError={() => setSilent(true)} />
      {silent && <p>The voice did not arrive. <button className="link" onClick={() => { setSilent(false); setTries(tries + 1); }}>Try the voice again</button></p>}
      {language !== "en-IN" && <p className="aside">Put into this language by Mayura and read by Bulbul, two of Sarvam&apos;s models. Not checked by a person.</p>}
    </div>
  );
}
