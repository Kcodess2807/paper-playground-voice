"use client";
import { useState, type CSSProperties } from "react";
import { WORKED } from "../lib/worked";

/** Put your own number into the paper's formula. */
export default function Worked({ slug }: { slug: string }) {
  const w = WORKED[slug],
    [at, setAt] = useState(w.values.indexOf(w.start)),
    v = w.values[at],
    { say, bars } = w.of(v);
  return (
    <div className="worked">
      <h3>{w.ask}</h3>
      <label className="slider" style={{ "--p": at / (w.values.length - 1) } as CSSProperties}>
        <span className="name">
          {w.name}
          <b>{w.show(v)}</b>
        </span>
        <input
          type="range"
          min={0}
          max={w.values.length - 1}
          value={at}
          aria-valuetext={w.show(v)}
          onChange={(e) => setAt(+e.target.value)}
        />
      </label>
      <dl className="bars">
        {bars.map(([name, share, label], i) => (
          <div key={i}>
            <dt>{name}</dt>
            <dd>
              <i style={{ transform: `scaleX(${share})` }} />
              <b>{label}</b>
            </dd>
          </div>
        ))}
      </dl>
      <p aria-live="polite">{say}</p>
      <p className="at">Calculated from the paper&apos;s formula. {w.at}</p>
    </div>
  );
}
