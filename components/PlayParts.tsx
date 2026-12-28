import { createContext, type PointerEvent, type ReactNode, type RefObject, useContext, useEffect, useRef, useState } from "react";
import type { Room } from "../lib/camera";
import type { Live } from "../lib/live";
import type { Lesson, Taught } from "../lib/live.worker";
import { type Kind, PAPERS, type Reading, type Setting, USES } from "../lib/read-paper";
import opens from "../data/kinds.json";
import { DARK } from "../lib/scene";
import { SPECS } from "../lib/specs";
import type { Line } from "../lib/share";

/** What every playground shares: the card, its controls, and settings that can travel in a link. `given` came with the link, `now` is what the visitor has set. */
export const Shared = createContext<{ kind: Kind; given: Record<string, unknown>; now: Record<string, unknown> }>({
  kind: "transformer",
  given: {},
  now: {},
});
/** Like `useState`, for a setting that belongs in the link. `read` turns down anything that does not fit. */
export function useKept<T>(name: string, start: T | (() => T), read: (v: unknown) => T | undefined, write: (v: T) => unknown = (v) => v) {
  const { given, now } = useContext(Shared),
    state = useState<T>(() => (name in given ? read(given[name]) : undefined) ?? (start instanceof Function ? start() : start)),
    value = state[0];
  useEffect(() => {
    now[name] = write(value);
  });
  return state;
}
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** The pointer over something in the 3D view that can be pressed. */
export const hand = (on: boolean) => () => {
  document.body.style.cursor = on ? "pointer" : "";
};
export const percent = (v: number) => `${Math.round(v * 100)}%`;
const NAMES: Record<Setting, string> = { layers: "Layers", heads: "Attention heads", width: "Numbers per word", steps: "Noise steps" };

/** What every playground needs from the browser. */
export function useDevice() {
  const [d, set] = useState<{ gl: boolean; still: boolean }>();
  useEffect(() => {
    Promise.allSettled(
      ['400 20px "STIX Two Text Variable"', '550 20px "Instrument Sans Variable"'].map((f) => document.fonts.load(f)),
    ).then(() =>
      set({ gl: !!document.createElement("canvas").getContext("webgl2"), still: matchMedia("(prefers-reduced-motion: reduce)").matches }),
    );
  }, []);
  return d;
}
export const Chips = ({
  name,
  items,
  on,
  pick,
  hint,
}: {
  name: string;
  items: readonly (string | number)[];
  on: (i: number) => boolean;
  pick: (i: number) => void;
  hint?: string;
}) => (
  <fieldset>
    <legend>{name}</legend>
    <div className="chips">
      {items.map((w, i) => (
        <button key={i} aria-pressed={on(i)} title={hint} onClick={() => pick(i)}>
          {w}
        </button>
      ))}
    </div>
  </fieldset>
);

/** Draw with a finger or a mouse. Points run from -1 to 1. */
export function Pad({ lines, onDraw, label }: { lines: Line[]; onDraw: (l: Line[]) => void; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null!),
    live = useRef<Line[] | null>(null);
  const at = (e: PointerEvent): [number, number] => {
    const q = canvas.current.getBoundingClientRect();
    return [((e.clientX - q.left) / q.width) * 2 - 1, ((e.clientY - q.top) / q.height) * 2 - 1];
  };
  useEffect(() => {
    const c = canvas.current.getContext("2d")!;
    c.clearRect(0, 0, 320, 320);
    c.strokeStyle = DARK;
    c.lineWidth = 16;
    c.lineCap = c.lineJoin = "round";
    for (const l of lines) {
      c.beginPath();
      l.forEach(([x, y], i) => c[i ? "lineTo" : "moveTo"]((x + 1) * 160, (y + 1) * 160));
      if (l.length === 1) c.lineTo((l[0][0] + 1) * 160, (l[0][1] + 1) * 160);
      c.stroke();
    }
  }, [lines]);
  return (
    <div className="pad">
      <canvas
        ref={canvas}
        width={320}
        height={320}
        role="img"
        aria-label={label}
        onPointerDown={(e) => {
          canvas.current.setPointerCapture(e.pointerId);
          live.current = [...lines, [at(e)]];
          onDraw(live.current);
        }}
        onPointerMove={(e) => {
          if (!live.current) return;
          const last = live.current.at(-1)!;
          live.current = [...live.current.slice(0, -1), [...last, at(e)]];
          onDraw(live.current);
        }}
        onPointerUp={() => {
          live.current = null;
        }}
        onPointerCancel={() => {
          live.current = null;
        }}
      />
      {lines.length ? (
        <button className="link" onClick={() => onDraw([])}>
          Clear
        </button>
      ) : (
        <span>Draw here</span>
      )}
    </div>
  );
}

export type Run = { name: string; right: number; rounds: number };
/** Trains a model in the background and keeps a copy here to look inside. */
export function useLesson<S, M extends Live>(kind: Taught, set: S, build: (s: S) => M, name: string) {
  const key = JSON.stringify(set),
    [state, setState] = useState<{ model: M; key: string; right: number; rounds: number; done: boolean; early: boolean }>(),
    [runs, setRuns] = useState<Run[]>([]),
    label = useRef(name),
    seen = useRef(new Map<string, { right: number; full: boolean }>());
  label.current = name;
  useEffect(() => {
    const worker = new Worker(new URL("../lib/live.worker.ts", import.meta.url), { type: "module" }),
      model = build(JSON.parse(key));
    worker.onmessage = ({ data }: MessageEvent<Lesson>) => {
      let at = 0;
      for (const w of model.weights) {
        w.v.set(data.weights.subarray(at, at + w.v.length));
        at += w.v.length;
      }
      setState({ model, key, right: data.right, rounds: data.rounds, done: data.done, early: data.early });
      // The last score of each setup, finished or not, so a comparison never lacks its other half.
      if (data.rounds && !seen.current.get(label.current)?.full)
        seen.current.set(label.current, { right: data.right, full: data.done && !data.early });
      // A run cut short would make an unfair comparison, so it is not listed.
      if (data.done && !data.early)
        setRuns((old) =>
          [{ name: label.current, right: data.right, rounds: data.rounds }, ...old.filter((r) => r.name !== label.current)].slice(0, 4),
        );
    };
    worker.postMessage({ kind, set: JSON.parse(key) });
    return () => worker.terminate();
  }, [key, kind, build]);
  const fresh = state?.key === key;
  // Until the new model reports in, the old one stays on show but its score does not.
  return {
    model: state?.model,
    right: fresh ? state.right : 0,
    rounds: state && fresh ? state.rounds : 0,
    done: fresh && state.done && !state.early,
    early: fresh && state.early,
    tick: state,
    runs,
    seen: (name: string) => seen.current.get(name),
  };
}
export const Progress = ({
  right,
  rounds,
  done,
  early,
  what,
}: {
  right: number;
  rounds: number;
  done: boolean;
  early?: boolean;
  what: string;
}) => (
  <div className="learned">
    <p>
      <b>{percent(right)}</b> {what}
    </p>
    <i style={{ transform: `scaleX(${right})` }} />
    <p className="small">
      {early
        ? `Out of time after ${rounds.toLocaleString("en-GB")} rounds on this device, so this score is not final.`
        : done
          ? `Stopped after ${rounds.toLocaleString("en-GB")} rounds of practice.`
          : rounds
            ? `Learning now, round ${rounds.toLocaleString("en-GB")}`
            : "Starting from random guesses"}
    </p>
  </div>
);
export const Runs = ({ runs }: { runs: Run[] }) =>
  runs.length < 2 ? null : (
    <table className="runs">
      <caption>What you have tried</caption>
      <tbody>
        {runs.map((r) => (
          <tr key={r.name}>
            <th scope="row">{r.name}</th>
            <td>{percent(r.right)} right</td>
            <td>{r.rounds.toLocaleString("en-GB")} rounds</td>
          </tr>
        ))}
      </tbody>
    </table>
  );

/** `guess` asks what will happen before the visitor tries it. `right` is worked out from the real result, never written in advance. */
export type Try = {
  say: string;
  done: boolean;
  guess?: { ask: string; options: string[]; right: number };
  /** What really happened, in one line. */ result?: string;
};
/** A reading taken from the running model: its name, its value, and what the value is counted in or out of. */
export type Fact = [name: string, value: string | number, of?: string];
/** The names papers use for what is on the page, and the papers on the globe that open this model. */
function Sheet({ kind }: { kind: Kind }) {
  const { known, terms } = SPECS[kind],
    from = (opens as unknown as Record<string, { n: number; top: [string, string, number][] }>)[kind];
  return (
    <details className="says sheet">
      <summary>Technical details</summary>
      <p>In papers this is {known}.</p>
      <table className="runs">
        <caption>This page&apos;s words, and the papers&apos; words</caption>
        <tbody>
          {terms.map(([here, there]) => (
            <tr key={here}>
              <th scope="row">{here}</th>
              <td>{there}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {from && (
        <>
          <p>
            <b>{from.n === 1 ? "One paper on the globe opens this model." : `${from.n} papers on the globe open this model.`}</b>
            {from.n > from.top.length && " The most referred to:"}
          </p>
          <ul>
            {from.top.map(([id, short, year]) => (
              <li key={id}>
                <a href={`/papers#${id}`}>{short}</a> <span>{year}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </details>
  );
}
/** The card beside the model: one thing to try, the controls, and what the paper says. */
export function Card({
  title,
  tries,
  paper,
  note,
  children,
  card,
  facts,
}: {
  title: string;
  tries: Try[];
  paper?: ReactNode;
  note: string;
  children: ReactNode;
  card: React.RefObject<HTMLElement | null>;
  facts?: Fact[];
}) {
  const met = useRef(new Map<number, string>()),
    [guesses, setGuesses] = useState<Record<number, number>>({}),
    { given, kind } = useContext(Shared);
  tries.forEach((t, i) => {
    if (t.done && !met.current.has(i))
      met.current.set(
        i,
        `${t.guess && guesses[i] !== undefined ? (guesses[i] === t.guess.right ? "You guessed right." : "Not what you guessed.") : "Good."}${t.result ? ` ${t.result}` : ""}`,
      );
  });
  const next = tries.findIndex((_, i) => !met.current.has(i)),
    now = tries[next],
    said = [...met.current.values()].at(-1),
    asking = now?.guess && guesses[next] === undefined;
  return (
    <section className="walk-card play-card" ref={card}>
      <h1>{title}</h1>
      <div className="try" aria-live="polite">
        <p>
          {said ? <b>{said} </b> : Object.keys(given).length > 1 && <b>Someone set this up for you. </b>}
          {!now ? "You have tried everything we suggest. Now break it your own way." : asking ? now.guess!.ask : now.say}
        </p>
        {asking && (
          <div className="chips">
            {now.guess!.options.map((o, i) => (
              <button key={o} onClick={() => setGuesses({ ...guesses, [next]: i })}>
                {o}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="walk-controls">{children}</div>
      {facts && (
        <dl className="gauges">
          {facts.map(([name, value, of]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>
                {typeof value === "number" ? value.toLocaleString("en-GB") : value}
                {of && <small> {of}</small>}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {paper}
      <Sheet kind={kind} />
      <p className="tag">
        <b>{note}</b>
        {PAPERS[kind] && (
          <>
            {" "}
            <a href={`/papers/${PAPERS[kind]}`}>See what the paper measured</a>
          </>
        )}
      </p>
    </section>
  );
}
export function Paper({ kind, reading, here }: { kind: Kind; reading?: Reading; here: Partial<Record<Setting, number>> }) {
  if (!reading) return null;
  const found = USES[kind].flatMap((s) => (reading.found[s][0] ? [[s, reading.found[s][0]] as const] : []));
  return (
    <details className="says">
      <summary>What your paper says</summary>
      {found.map(([s, f]) => (
        <div key={s}>
          <p>
            <b>
              {NAMES[s]}: {f.value.toLocaleString("en-GB")}
            </b>
            {here[s] !== undefined && here[s] !== f.value ? `. Here: ${here[s]}, so it can learn on your device.` : ""}
          </p>
          <blockquote>
            {f.quote}
            <cite>Page {f.page}</cite>
          </blockquote>
        </div>
      ))}
      {!found.length && (
        <p>{USES[kind].length ? "We found no sizes in it, so this copy uses our own." : "This copy uses our own sizes."}</p>
      )}
      {reading.why && (
        <blockquote>
          {reading.why.quote}
          <cite>Page {reading.why.page}</cite>
        </blockquote>
      )}
      <p>We read with simple rules and can pick up the wrong number, so check the quotes.</p>
    </details>
  );
}
export const COPY = "Running on your device now. A small copy of this kind of model, not your paper's own";
export type Props = { kind: Kind; reading?: Reading };
export const nearest = (options: number[], v?: number) =>
  v ? options.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a)) : undefined;

/** Measures what the card leaves free, on any window. */
/** The part of the window the scene may use. `foot` keeps a strip free under it on a wide screen. */
export function useRoom(card: RefObject<HTMLElement | null>, foot = 0) {
  const [room, setRoom] = useState<Room>();
  useEffect(() => {
    const measure = () => {
      const q = card.current!.getBoundingClientRect(),
        W = innerWidth,
        H = innerHeight,
        tall = W < H * 1.05,
        top = H < 560 ? 58 : tall ? 68 : 96;
      setRoom(
        tall
          ? { x: 18, y: top, w: W - 36, h: Math.max(120, q.top - top - 14) }
          : { x: q.right + W * 0.035, y: top, w: W * 0.945 - q.right - 24, h: H - top - (H <= 560 ? 18 : 56 + foot) },
      );
    };
    const watch = new ResizeObserver(measure);
    watch.observe(card.current!);
    addEventListener("resize", measure);
    return () => {
      watch.disconnect();
      removeEventListener("resize", measure);
    };
  }, [card, foot]);
  return room;
}
