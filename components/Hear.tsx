"use client";
import { useEffect, useState } from "react";

/** The languages a step can be heard in, each under its own name. A test checks this against the list Bulbul speaks. */
export const TONGUES = { "en-IN": "English", "hi-IN": "हिन्दी", "bn-IN": "বাংলা", "gu-IN": "ગુજરાતી", "kn-IN": "ಕನ್ನಡ", "ml-IN": "മലയാളം", "mr-IN": "मराठी", "od-IN": "ଓଡ଼ିଆ", "pa-IN": "ਪੰਜਾਬੀ", "ta-IN": "தமிழ்", "te-IN": "తెలుగు" };

/** Reads one step of a walk aloud in the learner's language. Nothing is asked of Sarvam until they press play. */
export function Hear({ paper, part }: { paper: string; part: string }) {
  const [language, setLanguage] = useState("en-IN"), [silent, setSilent] = useState(false), [tries, setTries] = useState(0);
  // The language is remembered, so it is chosen once and not at every step.
  useEffect(() => { const kept = localStorage.getItem("hear"); if (kept && kept in TONGUES) setLanguage(kept); }, []);
  useEffect(() => setSilent(false), [paper, part, language]);
  return (
    <div className="hear">
      <label>Hear this step in <select value={language} onChange={(e) => { setLanguage(e.target.value); localStorage.setItem("hear", e.target.value); }}>{Object.entries(TONGUES).map(([code, name]) => <option key={code} value={code} lang={code.slice(0, 2).replace("od", "or")}>{name}</option>)}</select></label>
      <audio key={paper + part + language + tries} controls preload="none" src={`/api/hear?${new URLSearchParams({ paper, part, language })}`} aria-label="This step, read aloud" onError={() => setSilent(true)} />
      {silent && <p>The voice did not arrive. <button className="link" onClick={() => { setSilent(false); setTries(tries + 1); }}>Try the voice again</button></p>}
      {language !== "en-IN" && <p className="aside">Put into {TONGUES[language as keyof typeof TONGUES]} by Mayura and read by Bulbul, two of Sarvam&apos;s models. Not checked by a person.</p>}
    </div>
  );
}
