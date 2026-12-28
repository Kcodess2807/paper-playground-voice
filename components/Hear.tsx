"use client";
import { useEffect, useRef, useState } from "react";
import { Sound } from "./Sound";
import { TONGUES, type Tongue, choose, html } from "../lib/tongue";
import { useTongue } from "./Tongue";

/**
 * Reads one step of a walk aloud in the learner's language. Nothing is asked of Sarvam until they press play.
 * It can also read the whole walk: when a step has been heard, the next one is shown and read, until the last or until it is switched off.
 */
export function Hear({
  paper,
  part,
  next,
  onward,
}: {
  paper: string;
  part: string;
  /** The step after this one. It is fetched while this one plays, so it starts without a wait. */ next?: string;
  /** Shows the next step. Left out at the last one. */ onward?: () => void;
}) {
  const language = useTongue(),
    [silent, setSilent] = useState(false),
    [tries, setTries] = useState(0),
    [through, setThrough] = useState(false),
    sound = useRef<HTMLAudioElement>(null);
  useEffect(() => setSilent(false), [paper, part, language]);
  return (
    <div className="hear">
      <label>
        Hear this step in{" "}
        <select value={language} onChange={(e) => choose(e.target.value as Tongue)}>
          {Object.entries(TONGUES).map(([code, name]) => (
            <option key={code} value={code} lang={html(code)}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <Sound
        key={paper + part + language + tries}
        controls
        lazy
        src={`/api/hear?${new URLSearchParams({ paper, part, language })}`}
        aria-label="This step, read aloud"
        ref={sound}
        autoPlay={through}
        onPlay={() => {
          if (next)
            fetch(`/api/hear?${new URLSearchParams({ paper, part: next, language })}`)
              .then((r) => r.blob())
              .catch(() => {});
        }}
        onEnded={() => through && onward?.()}
        onError={() => setSilent(true)}
      />
      {(onward || through) && (
        <button
          className="link"
          aria-pressed={through}
          onClick={() => {
            setThrough(!through);
            if (!through) sound.current?.play().catch(() => {});
          }}
        >
          {through ? "Stop after this step" : "Read every step from here"}
        </button>
      )}
      {silent && (
        <p>
          The voice did not arrive.{" "}
          <button
            className="link"
            onClick={() => {
              setSilent(false);
              setTries(tries + 1);
            }}
          >
            Try the voice again
          </button>
        </p>
      )}
      {language !== "en-IN" && (
        <p className="aside">Put into this language by Mayura and read by Bulbul, two of Sarvam&apos;s models. Not checked by a person.</p>
      )}
    </div>
  );
}
