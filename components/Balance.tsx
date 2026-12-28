"use client";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { limits } from "../lib/benches";
import { Balancer, PLAYERS, type Round, STEPS, TICK } from "../lib/ppo";
import { Choose, NoScene, Strip, Trial } from "./Bench";
import { useDevice } from "./PlayParts";

const CartScene = dynamic(() => import("./BenchScenes").then((m) => m.CartScene), { ssr: false });
const LIMIT = {
  key: "limit",
  name: "Limit on each lesson",
  hint: "When a change stops earning credit",
  options: [
    [0, "None"],
    [0.1, "0.1"],
    [0.2, "0.2"],
    [0.3, "0.3"],
  ] as [number, string][],
};
const MANY = 40,
  TOP = 10;
/** Our own agent, 12 runs for each limit, 40 rounds. Measured by research/validation/toy/ppo_seeds.mjs. */
export const TWELVE: Record<string, number> = { 0: 342, 0.1: 449, 0.2: 468, 0.3: 394 };
const seconds = (steps: number) => (steps * TICK).toFixed(1);
type Try = { limit: number; lasted: number[] };
const line = (v: number[]) =>
  v.map((s, i) => `${i ? "L" : "M"}${(i / (MANY - 1)) * 100} ${40 - (Math.min(TOP, s * TICK) / TOP) * 38}`).join("");

/** A small agent that learns to balance a pole while you watch, one round of PPO at a time. */
export default function Balance() {
  const d = useDevice(),
    [limit, setLimit] = useState(0.2),
    [phase, setPhase] = useState<"" | "play" | "learn">(""),
    [auto, setAuto] = useState(false),
    [last, setLast] = useState<Round>(),
    [tries, setTries] = useState<Try[]>([{ limit: 0.2, lasted: [] }]);
  const agent = useRef<Balancer>(null),
    film = useRef<Float32Array>(undefined),
    clock = useRef(0),
    going = useRef(false),
    seed = useRef(1),
    life = useRef(0);
  const now = tries.at(-1)!,
    rounds = now.lasted.length,
    before = tries.at(-2),
    full = rounds >= MANY;
  useEffect(
    () => () => {
      life.current++;
    },
    [],
  );

  const restart = (l: number) => {
    life.current++;
    going.current = false;
    agent.current = null;
    film.current = undefined;
    clock.current = 0;
    setAuto(false);
    setPhase("");
    setLast(undefined);
    setLimit(l);
    setTries((t) => [...(t.at(-1)!.lasted.length ? t : t.slice(0, -1)), { limit: l, lasted: [] }].slice(-2));
  };
  /** Works out one round between frames, then plays back what the players did in it. */
  const practise = async (keep: boolean) => {
    const mine = ++life.current,
      alive = () => mine === life.current,
      frame = () => new Promise<number>((done) => requestAnimationFrame(done));
    going.current = keep;
    setAuto(keep);
    agent.current ??= new Balancer(limit || undefined, seed.current++);
    do {
      setPhase(keep ? "learn" : "");
      const work = agent.current.slices();
      let done: Round | undefined;
      while (!done) {
        const until = performance.now() + 9;
        do {
          const s = work.next();
          if (s.done) done = s.value;
        } while (!done && performance.now() < until);
        await frame();
        if (!alive()) return;
      }
      film.current = done.film;
      clock.current = 0;
      setPhase("play");
      if (d?.still) clock.current = STEPS - 1;
      else
        for (let t = await frame(); clock.current < STEPS - 1;) {
          const n = await frame();
          if (!alive()) return;
          clock.current += (Math.min(n - t, 50) / 1000 / TICK) * (going.current ? 5 : 1.6);
          t = n;
        }
      if (!going.current && !d?.still) {
        setPhase("learn");
        await new Promise((ok) => setTimeout(ok, 900));
        if (!alive()) return;
      }
      const r = done;
      setLast(r);
      setTries((all) => [...all.slice(0, -1), { ...all.at(-1)!, lasted: [...all.at(-1)!.lasted, r.lasted] }]);
    } while (going.current && agent.current.rounds < MANY);
    going.current = false;
    setAuto(false);
    setPhase("");
  };
  const best = rounds ? now.lasted.at(-1)! : 0,
    name = (l: number) => (l ? `a limit of ${l}` : "no limit");
  const say = !rounds
    ? "Eight beginners must each keep a pole standing. They can only push the cart left or right, and nobody tells them how. For now, they guess."
    : full && !limit
      ? `That is learning with no limit. In our 12 test runs it averaged ${seconds(TWELVE[0])} seconds, against ${seconds(TWELVE[0.2])} with a limit of 0.2. Averaged over the paper's robots, it did worse than moving at random, mostly because of one of them.`
      : full
        ? `They learned this from nothing but trying. In our 12 test runs with ${name(limit)}, the average was ${seconds(TWELVE[limit])} seconds. Each run differs, so one run proves little.`
        : rounds < 4
          ? `They made 1,024 pushes, checked which ones went better than expected, and made those more likely. ${limit ? "The limit stops rewarding a push that has gone far enough." : "Nothing limits how far one batch can push them."}`
          : !limit
            ? "With no limit, one batch can turn a small preference into a near certainty. Watch the line: gains can get lost again."
            : "Same loop, again and again: play, check, adjust a little. The line shows how long the poles stay up.";
  const see = `Eight carts on rails, each balancing a pole. ${rounds ? `After ${rounds} rounds, poles stay up ${seconds(best)} seconds on average.` : "Nobody has practised yet."}`;
  const jump = last ? (last.moved > 1000 ? "over 1,000 times" : `${last.moved.toFixed(1)} times`) : "";
  return (
    <>
      <Trial
        scene={
          d &&
          (d.gl ? (
            <CartScene film={film} clock={clock} size={[-4, -0.6, 5, 4, 2.7, -5]} side={0.55} tilt={0.42} still={d.still} label={see} />
          ) : (
            <NoScene see={see} />
          ))
        }
      >
        <p className="say">{say}</p>
        <div className="learning">
          <p className={rounds ? "big" : "big none"}>
            {rounds ? seconds(best) : "No practice yet"}
            {!!rounds && <small>seconds a pole stays up, out of {TOP}</small>}
          </p>
          <svg
            viewBox="0 0 100 40"
            preserveAspectRatio="none"
            role="img"
            aria-label={rounds ? `Seconds by round: ${now.lasted.map(seconds).join(", ")}` : "Nothing learned yet"}
          >
            <path className="base" d="M0 40H100M0 2H100" />
            {!!before?.lasted.length && <path className="old" d={line(before.lasted)} />}
            <path d={line(now.lasted)} />
          </svg>
          <p className="legend">
            <span>
              <i className="key-now" />
              This try, {name(now.limit)}
            </span>
            {!!before?.lasted.length && (
              <span>
                <i className="key-old" />
                Last try, {name(before.limit)}
              </span>
            )}
          </p>
        </div>
        <ol className="round" aria-label="One round">
          <li data-on={phase === "play" || undefined}>
            <b>Play</b>
            <span>
              {PLAYERS} players, {STEPS} pushes each
            </span>
          </li>
          <li data-on={phase === "learn" || undefined}>
            <b>Check</b>
            <span>Which pushes went better than expected?</span>
          </li>
          <li data-on={phase === "learn" || undefined}>
            <b>Adjust</b>
            <span>
              {last
                ? `Largest change to one choice: ${jump}${limit ? `. The limit ignored ${Math.round(last.cut * 100)}%` : ""}`
                : "Make the good ones more likely"}
            </span>
          </li>
        </ol>
        <div className="go">
          {full ? (
            <button className="button" onClick={() => restart(limit ? 0 : 0.2)}>
              {limit ? "Try again with no limit" : "Try again with a limit"}
            </button>
          ) : (
            <button
              className="button"
              disabled={!!phase && !auto}
              onClick={() => (auto ? ((going.current = false), setAuto(false)) : practise(rounds > 0))}
            >
              {auto ? "Pause" : rounds ? "Keep practising" : "Practise once"}
            </button>
          )}
          <span>
            Round {rounds} of {MANY}
          </span>
        </div>
        <Choose c={LIMIT} value={limit} set={restart} />
        <p className="tag">
          <b>Our own small agent,</b> learning in your browser with the paper&apos;s method. The paper&apos;s results are below.
        </p>
      </Trial>
      <Strip chart={limits!} at={{ limit }} onPick={(p) => restart(p.limit)} />
    </>
  );
}
