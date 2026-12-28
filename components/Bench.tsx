"use client";
import dynamic from "next/dynamic";
import { type ReactNode, useMemo, useState } from "react";
import { type Bench as Data, BENCHES, type Choice, type Pick, same } from "../lib/benches";
import { useDevice } from "./PlayParts";

const ModelScene = dynamic(() => import("./BenchScenes").then((m) => m.ModelScene), { ssr: false });
/** The model on one side, the story and its controls on the other. */
export const Trial = ({ scene, children }: { scene: ReactNode; children: ReactNode }) => (
  <section className="trial" id="try" aria-label="Try it">
    <div className="trial-scene">{scene}</div>
    <div className="trial-card">{children}</div>
  </section>
);
export const NoScene = ({ see }: { see: string }) => (
  <p className="trial-none">{see} This browser can&apos;t show it in 3D, but everything beside it works.</p>
);

export const Choose = ({ c, value, set }: { c: Choice; value: number; set: (v: number) => void }) => (
  <fieldset>
    <legend>
      {c.name} <small>{c.hint}</small>
    </legend>
    <div className="choices" style={{ "--n": c.options.length, "--at": c.options.findIndex(([v]) => v === value) } as React.CSSProperties}>
      {c.options.map(([v, label]) => (
        <label key={v}>
          <input type="radio" name={c.key} checked={v === value} onChange={() => set(v)} />
          <span>{label}</span>
        </label>
      ))}
    </div>
  </fieldset>
);

/** Every measured version on one line each. A row that the model can show is a button. */
export function Strip({ chart: c, at, onPick }: { chart: NonNullable<Data["chart"]>; at: Pick; onPick: (p: Pick) => void }) {
  const place = (v: number) => (v - c.low) / (c.high - c.low);
  return (
    <section className="strip" id="results">
      <h2>{c.title}</h2>
      <div className="strip-ends" aria-hidden>
        <span>{c.ends[0]}</span>
        <span>{c.ends[1]}</span>
      </div>
      <ul>
        {c.rows.map((r) => {
          const inside = (
            <>
              <span>{r.name}</span>
              <i aria-hidden>
                <b style={{ left: `${place(r.value) * 100}%` }} />
              </i>
              <strong>{r.show}</strong>
            </>
          );
          return (
            <li key={r.name} data-on={(r.pick && same(r.pick, at)) || undefined} data-own={r.own || undefined}>
              {r.pick ? (
                <button aria-pressed={same(r.pick, at)} onClick={() => onPick(r.pick!)}>
                  {inside}
                </button>
              ) : (
                <div>{inside}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="at">From the paper. {c.note}</p>
    </section>
  );
}
function Pile({ pile: p, at }: { pile: NonNullable<Data["pile"]>; at: Pick }) {
  const bars = p.bars(at),
    top = Math.max(...bars.map((b) => b[0])),
    most = Math.max(...bars.map((b) => b[1]));
  return (
    <section className="strip pile" id="results">
      <h2>{p.title}</h2>
      <div
        className="piles"
        role="img"
        aria-label="How many trained versions reached each score. The versions that match your choices are marked in black."
      >
        {bars.map(([all, these], i) => (
          <i key={i} style={{ "--all": all / top, "--these": these / most } as React.CSSProperties} />
        ))}
      </div>
      <div className="strip-ends">
        <span>{p.ends[0]}</span>
        <span>{p.ends[1]}</span>
      </div>
      <p className="legend">
        <span>
          <i className="key-these" />
          Yours, drawn taller so the shape can be seen
        </span>
        <span>
          <i className="key-all" />
          All of them
        </span>
      </p>
      <p className="at">From the paper. {p.note}</p>
    </section>
  );
}

export default function Bench({ slug }: { slug: string }) {
  const b = BENCHES[slug],
    d = useDevice(),
    [at, setAt] = useState(0),
    [pick, setPick] = useState(b.steps[0].pick);
  const step = same(b.steps[at].pick, pick) ? b.steps[at] : undefined,
    r = b.read(pick),
    next = b.steps[at + 1],
    layout = useMemo(() => b.layout(pick), [b, pick]),
    labels = useMemo(() => b.labels?.(pick), [b, pick]);
  const go = (i: number) => {
    setAt(i);
    setPick(b.steps[i].pick);
  };
  return (
    <>
      <Trial
        scene={
          d &&
          (d.gl ? (
            <ModelScene
              layout={layout}
              labels={labels}
              photo={b.photo}
              pad={b.pad}
              side={b.side}
              tilt={b.tilt}
              still={d.still}
              label={b.see(pick)}
            />
          ) : (
            <NoScene see={b.see(pick)} />
          ))
        }
      >
        <div className="told" aria-live="polite">
          <p className="say">{step ? step.say : r.say}</p>
          <div className="found" data-photos={r.wrong !== undefined || undefined}>
            {r.wrong !== undefined && (
              <div className="photos" aria-hidden>
                {Array.from({ length: 100 }, (_, i) => (
                  <i key={i} data-wrong={i < r.wrong! || undefined} />
                ))}
              </div>
            )}
            <p className={r.big ? "big" : "big none"}>
              {r.big ?? r.unit}
              {r.big && <small>{r.unit}</small>}
            </p>
            <p className="tag">
              {r.big ? (
                <>
                  <b>From the paper.</b> {r.where}
                </>
              ) : step ? (
                r.say
              ) : (
                r.where
              )}
            </p>
          </div>
        </div>
        <div className="go">
          {next ? (
            <button className="button" onClick={() => go(at + 1)}>
              {next.go}
            </button>
          ) : (
            <button className="button" onClick={() => go(0)}>
              Start again
            </button>
          )}
          <span>
            {at + 1} of {b.steps.length}
          </span>
        </div>
        <div className="set" data-many={b.choices.length > 2 || undefined}>
          {b.choices.map((c) => (
            <Choose key={c.key} c={c} value={pick[c.key]} set={(v) => setPick({ ...pick, [c.key]: v })} />
          ))}
        </div>
      </Trial>
      {b.chart && <Strip chart={b.chart} at={pick} onPick={setPick} />}
      {b.pile && <Pile pile={b.pile} at={pick} />}
    </>
  );
}
