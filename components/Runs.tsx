"use client";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { DOES, type End, ending, LESSONS, RUNS, SOURCE, trail, WORDS } from "../lib/runs";
import { NoScene, Trial } from "./Bench";
import { Chips, useDevice } from "./PlayParts";

const ModelScene = dynamic(() => import("./BenchScenes").then((m) => m.ModelScene), { ssr: false });
const GUESSES: [End, string][] = [
  ["right", "It gets it right"],
  ["wrong", "It gets it wrong"],
  ["stuck", "It gets stuck"],
];
/** Room for the labels, and for the next step when there is only one. */
const NEAR: Pad = [-0.4, -1.5, 0, 0.4, 0, 0],
  ALONE: Pad = [-0.4, -1.5, 0, 3.6, 0, 0];
const NOTED: Record<End, string> = { right: "get it right", wrong: "get it wrong", stuck: "get stuck" },
  DOING: Record<string, string> = { search: "Searches", lookup: "Looks up", finish: "Answers" };

type Pad = [number, number, number, number, number, number];
/** Recorded runs of the paper's agent, one step at a time. */
export default function Runs() {
  const d = useDevice(),
    [which, setWhich] = useState(0),
    [shown, setShown] = useState(1),
    [guess, setGuess] = useState<End>();
  const run = RUNS[which],
    end = ending(run),
    over = shown === run.steps.length,
    view = useMemo(() => trail(run, shown), [run, shown]),
    s = run.steps[shown - 1];
  const open = (i: number) => {
    setWhich(i);
    setShown(1);
    setGuess(undefined);
  };
  const see = `${shown} of ${run.steps.length} steps: ${run.steps
    .slice(0, shown)
    .map((x) => `${DOES[x.act]} ${x.arg}`)
    .join(", then ")}.`;
  return (
    <>
      <Trial
        scene={
          d &&
          (d.gl ? (
            <ModelScene
              layout={view.layout}
              labels={view.labels}
              pad={shown > 1 ? NEAR : ALONE}
              side={-0.32}
              tilt={0.2}
              still={d.still}
              label={see}
            />
          ) : (
            <NoScene see={see} />
          ))
        }
      >
        <Chips name="A claim to check" items={RUNS.map((_, i) => i + 1)} on={(i) => i === which} pick={open} />
        <p className="claim">“{run.claim}”</p>
        <dl className="log" aria-live="polite">
          <div>
            <dt>Thinks</dt>
            <dd>{s.think}</dd>
          </div>
          <div>
            <dt>{DOING[s.act]}</dt>
            <dd>
              <b>{s.act === "finish" ? WORDS[s.arg] : s.arg}</b>
            </dd>
          </div>
          {s.see && (
            <div>
              <dt>Gets back</dt>
              <dd>{s.see}</dd>
            </div>
          )}
        </dl>
        {!guess ? (
          <div className="ask-end">
            <p>How do you think this ends?</p>
            <div className="chips">
              {GUESSES.map(([g, words]) => (
                <button
                  key={g}
                  onClick={() => {
                    setGuess(g);
                    setShown(2);
                  }}
                >
                  {words}
                </button>
              ))}
            </div>
          </div>
        ) : over ? (
          <div className="verdict">
            <p>
              <b>
                {end === "right"
                  ? "Right."
                  : end === "wrong"
                    ? `Wrong. The answer was “${WORDS[run.truth].toLowerCase()}”.`
                    : "Stuck. It ran out of its seven steps with no answer."}
              </b>{" "}
              {guess === end ? "You called it." : `You guessed it would ${NOTED[guess]}.`} {LESSONS[run.id]}
            </p>
            <button className="button" onClick={() => open((which + 1) % RUNS.length)}>
              {which + 1 < RUNS.length ? "Next claim" : "Back to the first claim"}
            </button>
          </div>
        ) : (
          <div className="go">
            <button className="button" onClick={() => setShown(shown + 1)}>
              Next step
            </button>
            <span>Step {shown}</span>
          </div>
        )}
        <p className="tag">
          <b>A real recorded run.</b> The words are GPT-3&apos;s own, from the authors&apos; notebook.
        </p>
      </Trial>
      <section className="strip tally" id="results">
        <h2>All 500 runs in that notebook</h2>
        <div className="share" role="img" aria-label="270 right, 221 wrong, 9 without an answer">
          <i style={{ flexGrow: 270 }} />
          <i style={{ flexGrow: 221 }} />
          <i style={{ flexGrow: 9 }} />
        </div>
        <p className="legend">
          <span>
            <i className="key-right" />
            270 right
          </span>
          <span>
            <i className="key-wrong" />
            221 wrong
          </span>
          <span>
            <i className="key-stuck" />9 never answered
          </span>
        </p>
        <p className="at">
          Counted by us from the notebook, which used GPT-3 (text-davinci-002). “Look up” was used 217 times, and in 147 of them no page was
          open, so it could not have worked. The paper&apos;s own tables use a different model, PaLM. {SOURCE}
        </p>
      </section>
    </>
  );
}
