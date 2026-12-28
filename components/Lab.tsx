"use client";
import { useEffect, useRef, useState } from "react";
import { BATCH, Network, SIDE, target } from "../lib/drawing.ts";
import type { Frame, Order } from "../lib/drawing.worker.ts";

type Plan = { depth: number; width: number; rate: number; rounds: number; shortcuts: boolean };
type Try = Frame & { id: number; name: string; why: string; plan: Plan };
const BASE: Plan = { depth: 4, width: 24, rate: 0.004, rounds: 600, shortcuts: false };

/** Each one changes a single setting, so the difference in the drawing has a single cause. */
const IDEAS: { name: string; what: string; why: string; change: Partial<Plan> }[] = [
  {
    name: "Give it a smaller brain",
    what: "4 neurons in each layer, not 24",
    why: "Fewer neurons give it fewer shapes to build with, so it keeps the outline and loses the details.",
    change: { width: 4 },
  },
  {
    name: "Cut its practice short",
    what: "100 rounds, not 600",
    why: "It finds the big shapes first. Eyes and whiskers need more practice.",
    change: { rounds: 100 },
  },
  {
    name: "Make it learn too slowly",
    what: "Corrections 40 times smaller",
    why: "It is told the same things but barely changes each time, so it runs out of rounds.",
    change: { rate: 0.0001 },
  },
  {
    name: "Take away its layers",
    what: "1 layer, not 4",
    why: "Each layer builds on the one before. With one, it can't combine simple shapes into finer ones.",
    change: { depth: 1 },
  },
];
const OPTIONS: { key: "depth" | "width" | "rounds" | "rate"; name: string; hint: string; values: [number, string][] }[] = [
  {
    key: "depth",
    name: "Layers",
    hint: "Steps between question and answer",
    values: [
      [1, "1"],
      [2, "2"],
      [4, "4"],
      [8, "8"],
    ],
  },
  {
    key: "width",
    name: "Neurons per layer",
    hint: "How much it can hold at each step",
    values: [
      [4, "4"],
      [8, "8"],
      [24, "24"],
      [40, "40"],
    ],
  },
  {
    key: "rounds",
    name: "Practice rounds",
    hint: `${BATCH} random spots each`,
    values: [
      [100, "100"],
      [300, "300"],
      [600, "600"],
      [1200, "1,200"],
    ],
  },
  {
    key: "rate",
    name: "Learning rate",
    hint: "Size of each correction",
    values: [
      [0.0001, "0.0001"],
      [0.001, "0.001"],
      [0.004, "0.004"],
      [0.1, "0.1"],
    ],
  },
];
const settings = (p: Plan) =>
  `${p.depth} ${p.depth === 1 ? "layer" : "layers"}, ${p.width} neurons, ${p.rounds} rounds, rate ${p.rate}${p.shortcuts ? ", shortcuts" : ""}`;

function Picture({ of, label }: { of?: Float32Array; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null!);
  useEffect(() => {
    if (!of) return;
    const ctx = canvas.current.getContext("2d")!,
      image = ctx.createImageData(SIDE, SIDE);
    of.forEach((v, i) => {
      const t = Math.min(1, Math.max(0, (v + 1) / 2));
      image.data.set([27 + t * 223, 26 + t * 221, 24 + t * 217, 255], i * 4);
    });
    ctx.putImageData(image, 0, 0);
  }, [of]);
  return <canvas ref={canvas} width={SIDE} height={SIDE} role="img" aria-label={label} />;
}

/** What each paper says about its own experiment. "Not reported" means we did not find it in the paper. */
const REPORTED = [
  {
    id: "resnet",
    name: "Residual networks",
    data: "1.28 million photos",
    machine: "Not reported",
    time: "Up to 600,000 rounds",
    repeats: "Not reported",
    source: "Sections 3.4 and 4.1",
  },
  {
    id: "transformer",
    name: "Transformer, base model",
    data: "About 4.5 million sentence pairs",
    machine: "8 GPUs",
    time: "12 hours",
    repeats: "Not reported",
    source: "Sections 5.1 and 5.2",
  },
  {
    id: "graph",
    name: "Graph network on Cora",
    data: "2,708 documents, 20 labelled per class",
    machine: "A GPU",
    time: "4 seconds",
    repeats: "100 times",
    source: "Tables 1 and 2, Sections 5.1 and 6.1",
  },
  {
    id: "diffusion",
    name: "Diffusion on CIFAR10",
    data: "Photos of 32 × 32 pixels",
    machine: "A TPU, similar to 8 GPUs",
    time: "10.6 hours",
    repeats: "Not reported",
    source: "Appendix B",
  },
];

export default function Lab({ still }: { still: boolean }) {
  const [tries, setTries] = useState<Try[]>([]);
  const [now, setNow] = useState<{ frame?: Frame; name: string; plan: Plan }>();
  const [blank, setBlank] = useState<Float32Array>();
  const [plan, setPlan] = useState(BASE);
  const [failed, setFailed] = useState(false);
  const worker = useRef<Worker>(null),
    easel = useRef<HTMLDivElement>(null!);
  const stop = () => {
    worker.current?.terminate();
    worker.current = null;
  };
  useEffect(() => {
    setBlank(new Network(BASE, false, 1).draw());
    return stop;
  }, []);

  const teach = (plan: Plan, name: string, why = "") => {
    stop();
    setFailed(false);
    setNow({ name, plan });
    easel.current.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    const w = (worker.current = new Worker(new URL("../lib/drawing.worker.ts", import.meta.url), { type: "module" }));
    w.onerror = () => {
      stop();
      setNow(undefined);
      setFailed(true);
    };
    w.onmessage = ({ data: frame }: MessageEvent<Frame>) => {
      if (frame.done) {
        stop();
        setNow(undefined);
        setTries((all) => [...all, { ...frame, id: all.length + 1, name, why, plan }]);
      } else if (!still) setNow({ frame, name, plan });
    };
    w.postMessage({ ...plan, seed: 1 + Math.floor(Math.random() * 1e8), show: still ? 0 : 4500 } satisfies Order);
  };

  const last = tries.at(-1),
    first = tries[0],
    shown = now ? now.frame : last;
  const gap = last && first && last !== first ? Math.round(last.score) - Math.round(first.score) : 0;
  const custom = () => teach(plan, "Your own settings");

  return (
    <>
      <section className="lab" aria-labelledby="lab-title">
        <div className="lab-head">
          <div>
            <p className="label">Experiment</p>
            <h2 id="lab-title">Teach a tiny network to draw a cat</h2>
          </div>
          <p>
            It starts with a scribble. Each round, it guesses, sees how wrong it was and corrects itself a little. Every AI model in these
            papers learned this way.
          </p>
        </div>

        <div className="easel" ref={easel}>
          <figure>
            <Picture of={target} label="The picture to copy: a striped cat facing you." />
            <figcaption>What it should draw</figcaption>
          </figure>
          <figure>
            <Picture
              of={shown?.picture ?? blank}
              label={last && !now ? `The network's drawing, a ${Math.round(last.score)}% match.` : "The network's drawing so far."}
            />
            <figcaption>What it draws{!tries.length && !now && " before any practice"}</figcaption>
          </figure>
          <div className="coach">
            {now ? (
              <>
                <h3>{now.name}</h3>
                <p className="big">
                  {Math.round(now.frame?.score ?? 0)}%<small>match with the real cat</small>
                </p>
                <div className="meter" style={{ "--p": (now.frame?.round ?? 0) / now.plan.rounds } as React.CSSProperties} />
                <p>
                  Practice round {now.frame?.round ?? 0} of {now.plan.rounds}
                </p>
                <button
                  className="button"
                  onClick={() => {
                    stop();
                    setNow(undefined);
                  }}
                >
                  Stop
                </button>
              </>
            ) : last ? (
              <>
                <h3>{last.name}</h3>
                <p className="big">
                  {Math.round(last.score)}%<small>match with the real cat</small>
                </p>
                <p>
                  {last.score < 20 ? (
                    "This one got stuck and stopped learning. Run it again: a new random start often fixes it."
                  ) : last === first ? (
                    "It was never told what a cat is, only how wrong each guess was."
                  ) : (
                    <>
                      <b>
                        {gap === 0
                          ? "The same score as"
                          : `${Math.abs(gap)} ${Math.abs(gap) === 1 ? "point" : "points"} ${gap < 0 ? "worse" : "better"} than`}{" "}
                        your first drawing.
                      </b>{" "}
                      {gap < 0 && last.why}
                    </>
                  )}
                </p>
                <button className="link" onClick={() => teach(last.plan, last.name, last.why)}>
                  Run the same one again
                </button>
              </>
            ) : (
              <>
                <h3>Ready when you are</h3>
                <p>
                  {failed
                    ? "Training couldn't start in this browser. Try a recent version of Chrome, Edge, Firefox or Safari."
                    : "This is a real network, and it learns on your device in a few seconds. Nothing is recorded in advance."}
                </p>
                <button className="button" onClick={() => teach(BASE, "Your first drawing")}>
                  Start teaching
                </button>
              </>
            )}
            <p className="hush" role="status">
              {last && !now ? `${last.name}: ${Math.round(last.score)}% match.` : ""}
            </p>
          </div>
        </div>

        {first && (
          <>
            <div className="ideas">
              <h3>Now change one thing. What happens to the cat?</h3>
              <div>
                {IDEAS.map((i) => (
                  <button key={i.name} disabled={!!now} onClick={() => teach({ ...BASE, ...i.change }, i.name, i.why)}>
                    <b>{i.name}</b>
                    <span>{i.what}</span>
                  </button>
                ))}
              </div>
            </div>
            {tries.length > 1 && (
              <div className="shelf">
                <h3>Your drawings, side by side</h3>
                <ul>
                  {tries.map((t) => (
                    <li key={t.id}>
                      <Picture of={t.picture} label={`${t.name}: ${Math.round(t.score)}% match.`} />
                      <b>{Math.round(t.score)}%</b>
                      <span>{t.name}</span>
                      <small>{settings(t.plan)}</small>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}

        <details className="bench">
          <summary>Set everything yourself</summary>
          <div className="dials">
            {OPTIONS.map((o) => (
              <fieldset
                key={o.key}
                style={{ "--n": o.values.length, "--at": o.values.findIndex(([v]) => v === plan[o.key]) } as React.CSSProperties}
              >
                <legend>
                  {o.name}
                  <small>{o.hint}</small>
                </legend>
                <div className="choices">
                  {o.values.map(([v, text]) => (
                    <label key={v}>
                      <input
                        type="radio"
                        name={`lab-${o.key}`}
                        checked={plan[o.key] === v}
                        onChange={() => setPlan({ ...plan, [o.key]: v })}
                      />
                      <span>{text}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            ))}
            <fieldset style={{ "--n": 2, "--at": +plan.shortcuts } as React.CSSProperties}>
              <legend>
                Shortcuts<small>The residual networks idea</small>
              </legend>
              <div className="choices">
                {[false, true].map((v) => (
                  <label key={`${v}`}>
                    <input
                      type="radio"
                      name="lab-shortcuts"
                      checked={plan.shortcuts === v}
                      onChange={() => setPlan({ ...plan, shortcuts: v })}
                    />
                    <span>{v ? "On" : "Off"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <button className="button" disabled={!!now} onClick={custom}>
              Teach with these settings
            </button>
          </div>
          <div className="lab-notes">
            <p>
              <b>What it cost.</b>{" "}
              {last
                ? `Your last drawing took ${Math.round(last.work / 1e6).toLocaleString("en-GB")} million multiplications (calculated) and ${(last.ms / 1000).toFixed(1)} seconds of training (measured on your device).`
                : "Teach it once to see how much computing it took."}
            </p>
            <p>
              <b>What the score means.</b> 100% is a perfect copy and 0% is no better than plain grey. The same settings can score
              differently each time, because every run starts from new random numbers.
            </p>
            <p>
              <b>About shortcuts.</b> They were invented to help very deep networks. This one is small enough to learn without them, so
              don&apos;t expect them to improve the cat.
            </p>
          </div>
        </details>
      </section>

      <details className="fold">
        <summary>
          <h2>The real experiments were this, but bigger</h2>
        </summary>
        <div className="took">
          <p>
            Your network practised on one picture. Here is what the four papers used. GPUs and TPUs are chips that do huge numbers of sums
            at once.
          </p>
          <table>
            <thead>
              <tr>
                <th scope="col">Experiment</th>
                <th scope="col">Learned from</th>
                <th scope="col">Ran on</th>
                <th scope="col">Took</th>
                <th scope="col">Repeated</th>
              </tr>
            </thead>
            <tbody>
              <tr className="you">
                <th scope="row">
                  Your cat
                  <small>
                    {last ? (
                      <>
                        <b>Measured</b> on your device
                      </>
                    ) : (
                      <>
                        <b>No data</b> until you teach it
                      </>
                    )}
                  </small>
                </th>
                <td data-name="Learned from">1 picture</td>
                <td data-name="Ran on">This device</td>
                <td data-name="Took">{last ? `${(last.ms / 1000).toFixed(1)} seconds` : "Not run yet"}</td>
                <td data-name="Repeated">
                  {tries.length ? `${tries.filter((t) => settings(t.plan) === settings(last!.plan)).length} so far` : "Not run yet"}
                </td>
              </tr>
              {REPORTED.map((r) => (
                <tr key={r.id}>
                  <th scope="row">
                    <a href={`#${r.id}`}>{r.name}</a>
                    <small>
                      <b>From the paper</b> {r.source}
                    </small>
                  </th>
                  <td data-name="Learned from">{r.data}</td>
                  <td data-name="Ran on">{r.machine}</td>
                  <td data-name="Took">{r.time}</td>
                  <td data-name="Repeated">{r.repeats}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tag">“Not reported” means we didn&apos;t find it in the paper. Repeating a run shows whether a result was luck.</p>
        </div>
      </details>
    </>
  );
}
