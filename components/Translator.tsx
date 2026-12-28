"use client";
import { type KeyboardEvent, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import start from "../data/translator-start.json";
import type { Level } from "../lib/levels";
import { type Answer, EXAMPLES, VERSION } from "../lib/translator";
import type { Ask, Tell } from "../lib/translator.worker";
import { Bar, Foot, Levels } from "./Bar";

const KINDS = [
  {
    name: "Read the English",
    say: "English words look at each other.",
    gone: "It never worked out how the English words belong together. It knows some of the words, but muddles what happened.",
  },
  {
    name: "Check the English",
    say: "Each German word looks across at the English.",
    gone: "It can't see your sentence at all, so it writes something that has nothing to do with it. Type a new sentence: it hardly cares.",
  },
  {
    name: "Look back",
    say: "Each German word looks at the German so far.",
    gone: "It can't see what it has already written, so it keeps saying it again.",
  },
];
/** What the German means, for the examples. Written by us. */
const MEANS: Record<string, string> = {
  "Das Tier hat die Straße nicht überschritten, weil es zu müde war.": "The animal didn't cross the street because it was too tired.",
  'Die "Kreuzung" war auch die "Kreuzung".': "The “crossing” was also the “crossing”.",
  "Ich saß am Ufer des Flusses.": "I sat on the bank of the river.",
  "Ich saß von der Bank von der fluss.": "I sat from the bench (or money bank) from the river. It picked the wrong kind of bank.",
  "Die Katze trank die Milch, weil sie hungrig war.": "The cat drank the milk because it was hungry.",
  "Die Katze hat sie gespuckt, weil sie hungrig war.": "The cat spat it because it was hungry.",
  "Gestern kaufte ich ein neues Auto, aber es ist schon kaputt.": "Yesterday I bought a new car, but it is already broken.",
  "Ich habe gestern einen neuen Auto gekauft, aber er ist schon gebrochen.":
    "Yesterday I bought a new car, but it is already broken. The meaning survives, but the car has the wrong gender.",
};
const meaning = (g: string) =>
  MEANS[g] ??
  (g.startsWith("Die Veröffentlichungen sind in der Regel")
    ? "The publications are as a rule, as a rule, as a rule… near the borders."
    : g.startsWith("Das Tier nicht über die Straße nicht")
      ? "The animal not across the street not across the street not across the street…"
      : g.startsWith("Ich saß am Ufer am Ufer")
        ? "I sat on the bank on the bank of the river-bank on the bank…"
        : g.startsWith("Die Katze trank die Katze")
          ? "The cat drank the cat drank the cat drank…"
          : g.startsWith("Ich habe ich gestern habe ich")
            ? "I have I yesterday have I yesterday have I…"
            : undefined);
const range = (k: number) => Array.from({ length: 48 }, (_, i) => k * 48 + i),
  place = (h: number) => `layer ${Math.floor((h % 48) / 8) + 1}, head ${(h % 8) + 1}`;

/** One head: the darker a dot, the more its row's word looks at its column's word. */
const Tile = memo(function Tile({
  h,
  look,
  off,
  tab,
  onTap,
  onOver,
}: {
  h: number;
  look: number[][];
  off: boolean;
  tab: boolean;
  onTap: (h: number) => void;
  onOver: (h: number) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      w = look[0].length,
      n = look.length;
    c.width = w;
    c.height = n;
    const g = c.getContext("2d")!,
      d = g.createImageData(w, n);
    look.forEach((r, i) => r.forEach((v, j) => d.data.set([27, 26, 24, Math.min(255, v * 2.9)], (i * w + j) * 4)));
    g.putImageData(d, 0, 0);
  }, [look]);
  return (
    <button
      data-h={h}
      tabIndex={tab ? 0 : -1}
      aria-pressed={!off}
      aria-label={`${KINDS[Math.floor(h / 48)].name}, ${place(h)}`}
      onClick={() => onTap(h)}
      onPointerEnter={(e) => e.pointerType === "mouse" && onOver(h)}
      onFocus={() => onOver(h)}
    >
      <canvas ref={ref} />
    </button>
  );
});

type Box = { x: number; y: number; w: number; h: number };
export default function Translator({ more }: { /** Everything else we have for this paper. */ more: Level[] }) {
  const [text, setText] = useState(EXAMPLES[0]),
    [off, setOff] = useState<ReadonlySet<number>>(new Set()),
    [now, setNow] = useState(start as unknown as Answer),
    [state, setState] = useState<"rest" | "loading" | "ready" | "failed">("rest"),
    [got, setGot] = useState(0),
    [busy, setBusy] = useState(false),
    [over, setOver] = useState(-1),
    [word, setWord] = useState<[0 | 1, number] | null>(null),
    [guess, setGuess] = useState(""),
    [tab, setTab] = useState([0, 48, 96]);
  const worker = useRef<Worker>(null),
    wants = useRef<Ask>(null),
    working = useRef(false),
    awake = useRef(false),
    usual = useRef(new Map([[EXAMPLES[0], (start as unknown as Answer).german]]));
  const send = useCallback(() => {
    if (!worker.current || !awake.current || working.current || !wants.current) return;
    working.current = true;
    worker.current.postMessage(wants.current);
    wants.current = null;
  }, []);
  // The examples were recorded, so the first taps are answered while the model is still on its way.
  const recorded = useRef<{ whole: Record<string, Answer>; single: Pick<Answer, "german" | "to">[] }>(null);
  useEffect(() => {
    fetch(`/live/examples.json?v=${VERSION}`)
      .then((r) => r.json())
      .then((r) => {
        recorded.current = r;
        for (const e of EXAMPLES) usual.current.set(e, r.whole[`${e}/`].german);
      })
      .catch(() => {});
  }, []);
  const load = useCallback(() => {
    if (!worker.current) {
      setState("loading");
      const w = (worker.current = new Worker(new URL("../lib/translator.worker.ts", import.meta.url), { type: "module" }));
      w.onmessage = ({ data }: MessageEvent<Tell>) => {
        if ("loaded" in data) {
          setGot(data.loaded);
          if (data.loaded === 1) {
            awake.current = true;
            setState("ready");
            send();
          }
          return;
        }
        working.current = false;
        if ("failed" in data) {
          awake.current = false;
          setState("failed");
          setBusy(false);
          w.terminate();
          worker.current = null;
          return;
        }
        if (data.usual) usual.current.set(data.answer.text, data.usual);
        setNow(data.answer);
        setWord(null);
        if (wants.current) send();
        else setBusy(false);
      };
      w.onerror = () => {
        working.current = awake.current = false;
        setState("failed");
        setBusy(false);
        worker.current = null;
      };
    }
  }, [send]);
  /** Asks for a translation. The model is fetched the first time it is needed, and only the newest question counts. */
  const run = useCallback(
    (t: string, gone: ReadonlySet<number>) => {
      if (!t.trim()) return;
      load();
      const off = [...gone].sort((a, b) => a - b),
        r = recorded.current,
        all = r?.whole[`${t}/${off}`],
        one = t === EXAMPLES[0] && off.length === 1 ? r?.single[off[0]] : undefined;
      if (!awake.current && (all || one)) {
        setNow(all ?? { ...r!.whole[`${t}/`], ...one! });
        setWord(null);
        setBusy(false);
        if (all) {
          wants.current = null;
          return;
        }
      } else setBusy(true);
      // After a single head, where the others look is filled in once the model is there.
      wants.current = { text: t, off, usual: !usual.current.has(t) };
      send();
    },
    [send, load],
  );
  const early = () => {
    if (!(navigator as { connection?: { saveData?: boolean } }).connection?.saveData) load();
  };
  useEffect(() => () => worker.current?.terminate(), []);
  const typing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const write = (t: string, wait = 0) => {
    setText(t);
    clearTimeout(typing.current);
    typing.current = setTimeout(() => run(t, off), wait);
  };
  const change = useCallback(
    (gone: ReadonlySet<number>) => {
      clearTimeout(typing.current);
      setOff(gone);
      run(text, gone);
    },
    [run, text],
  );
  const tap = useCallback(
    (h: number) => {
      const n = new Set(off);
      if (!n.delete(h)) n.add(h);
      setOver(h);
      change(n);
    },
    [off, change],
  );
  const group = (k: number) => {
    const all = range(k),
      gone = all.every((h) => off.has(h)),
      n = new Set(off);
    all.forEach((h) => (gone ? n.delete(h) : n.add(h)));
    setOver(-1);
    change(n);
  };
  const arrows = (e: KeyboardEvent, k: number) => {
    const h = +((e.target as HTMLElement).dataset.h ?? -1),
      to = h + ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: 8, ArrowUp: -8 }[e.key] ?? 0);
    if (h < 0 || to === h || Math.floor(to / 48) !== k || to < 0) return;
    e.preventDefault();
    setTab(tab.map((t, i) => (i === k ? to : t)));
    (e.currentTarget.querySelector(`[data-h="${to}"]`) as HTMLElement).focus();
  };

  // Where every word stands, so the lines can find them. Words stand in rows on a wide screen, and in two columns on a phone.
  const field = useRef<HTMLDivElement>(null),
    [boxes, setBoxes] = useState<{ a: Box[]; b: Box[]; w: number; h: number; tall: boolean }>();
  useLayoutEffect(() => {
    const el = field.current!,
      measure = () => {
        const o = el.getBoundingClientRect(),
          of = (s: string) =>
            [...el.querySelectorAll(`${s} [data-w]`)].map((e) => {
              const r = e.getBoundingClientRect();
              return { x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height };
            });
        setBoxes({
          a: of(".en"),
          b: of(".de"),
          w: o.width,
          h: o.height,
          tall: getComputedStyle(el).getPropertyValue("--tall").trim() === "1",
        });
      };
    measure();
    const r = new ResizeObserver(measure);
    r.observe(el);
    document.fonts.ready.then(measure);
    return () => r.disconnect();
  }, [now]);
  const kind = over < 0 ? -1 : Math.floor(over / 48);
  /** With no head chosen, the mean of all that are still on. */
  const mean = useMemo(
    () =>
      KINDS.map((_, k) => {
        const on = range(k).filter((h) => !off.has(h));
        return on.length
          ? now.look[k * 48].map((r, i) => r.map((_, j) => on.reduce((s, h) => s + now.look[h][i][j], 0) / on.length))
          : undefined;
      }),
    [now, off],
  );
  const lines = useMemo(() => {
    if (!boxes || boxes.a.length !== now.from.length || boxes.b.length !== now.to.length + 1) return [];
    const { a, b, tall } = boxes,
      out: { d: string; v: number; faint: boolean }[] = [];
    const mid = (r: Box) => (tall ? r.y + r.h / 2 : r.x + r.w / 2),
      low = (r: Box) => (tall ? r.x : r.y),
      high = (r: Box) => (tall ? r.x + r.w : r.y + r.h),
      at = (along: number, across: number) =>
        tall ? `${across.toFixed(1)} ${along.toFixed(1)}` : `${along.toFixed(1)} ${across.toFixed(1)}`;
    const bow = (r: Box, q: Box, side: 1 | -1) => {
      const p = mid(r),
        s = mid(q),
        e = (z: Box) => (side < 0 ? low(z) - 5 : high(z) + 5),
        far = side * Math.min(tall ? 46 : 96, 14 + Math.abs(p - s) * (tall ? 0.22 : 0.3));
      return r === q
        ? `M${at(p - 5, e(r))}C${at(p - 9, e(r) + side * 17)} ${at(p + 9, e(r) + side * 17)} ${at(p + 5, e(r))}`
        : `M${at(p, e(r))}C${at(p, e(r) + far * 1.3)} ${at(s, e(q) + far * 1.3)} ${at(s, e(q))}`;
    };
    KINDS.forEach((_, k) => {
      if (kind >= 0 && k !== kind) return;
      const look = kind >= 0 ? now.look[over] : mean[k];
      look?.forEach((r, i) =>
        r.forEach((v, j) => {
          if (v < (word ? 4 : kind >= 0 ? 10 : 13)) return;
          if (word && !(k === 0 ? word[0] === 0 && word[1] === i : word[0] === 1 && word[1] === i)) return;
          const d =
            k === 0
              ? bow(a[i], a[j], -1)
              : k === 2
                ? bow(b[i + 1], b[j], 1)
                : (() => {
                    const p = mid(b[i + 1]),
                      q = mid(a[j]),
                      s = low(b[i + 1]) - 5,
                      e = high(a[j]) + 5,
                      m = (s + e) / 2;
                    return `M${at(p, s)}C${at(p, m)} ${at(q, m)} ${at(q, e)}`;
                  })();
          out.push({ d, v, faint: kind < 0 && !word && (k === 2 ? j === 0 : j === a.length - 1) });
        }),
      );
    });
    return out.sort((x, y) => x.v - y.v);
  }, [boxes, now, mean, over, kind, word]);

  const before = usual.current.get(now.text),
    changed = !!before && before !== now.german,
    same = new Set(before?.split(/[\s.,!?]+/)),
    fresh = now.to.map((p) => changed && /\p{L}/u.test(p.text) && p.text !== "end" && !same.has(p.text)),
    few = fresh.filter(Boolean).length <= 4,
    full = KINDS.findIndex((_, k) => range(k).every((h) => off.has(h))),
    only = full >= 0 && off.size === 48,
    chosen = word?.[0] === 1 ? now.to[word[1]] : undefined,
    means = meaning(now.german);
  const Word = ({ p, side, i, fresh }: { p: { text: string; sure?: number }; side: 0 | 1; i: number; fresh?: boolean }) => (
    <button
      data-w
      data-end={p.text === "end" || undefined}
      data-new={fresh || undefined}
      aria-pressed={word?.[0] === side && word[1] === i}
      onClick={() => setWord(word?.[0] === side && word[1] === i ? null : [side, i])}
    >
      {p.text}
      {p.sure !== undefined && p.text !== "end" && <i style={{ transform: `scaleX(${p.sure / 100})` }} />}
    </button>
  );
  return (
    <div className="tl">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar />
      <main id="main">
        <div className="tl-top">
          <h1>Break a real translator</h1>
          <div className="tl-ask">
            <label>
              Type something in English
              <input
                name="english"
                autoComplete="off"
                value={text}
                maxLength={160}
                onFocus={early}
                onChange={(e) => write(e.target.value, 600)}
              />
            </label>
            <div className="chips" role="group" aria-label="Examples">
              {["It was too tired", "River bank", "Hungry cat", "Broken car"].map((n, i) => (
                <button key={n} aria-pressed={text === EXAMPLES[i]} onClick={() => write(EXAMPLES[i])}>
                  {n}
                </button>
              ))}
            </div>
          </div>
        </div>
        <section className="tl-field" ref={field} aria-label="The translation" aria-busy={busy}>
          <svg aria-hidden="true" width={boxes?.w ?? 0} height={boxes?.h ?? 0}>
            {lines.map((l, i) => (
              <path
                key={i}
                d={l.d}
                strokeWidth={l.faint ? 0.7 : 0.7 + l.v * 0.045}
                opacity={l.faint ? 0.13 : Math.min(1, 0.25 + l.v / 100)}
              />
            ))}
          </svg>
          <div className="en" lang="en">
            {now.from.map((p, i) => (
              <Word key={i} p={p} side={0} i={i} />
            ))}
          </div>
          <div className="de" lang="de">
            <span data-w data-end>
              start
            </span>
            {now.to.map((p, i) => (
              <Word key={i} p={p} side={1} i={i} fresh={few && fresh[i]} />
            ))}
          </div>
        </section>
        <div className="tl-say" aria-live="polite" data-stick={off.size > 0 || state === "loading" || undefined}>
          {off.size > 0 && (
            <p className="tl-now" lang="de">
              {now.german}
            </p>
          )}
          {state === "loading" && busy ? (
            <>
              <p>
                <b>Loading the translator, {Math.round(got * 42)} of 42 MB.</b> It will run on your device, and your words stay there.
              </p>
            </>
          ) : state === "failed" ? (
            <p>
              <b>The translator didn&apos;t load.</b> Check your connection, or try a newer browser.{" "}
              <button className="link" onClick={() => run(text, off)}>
                Try again
              </button>
            </p>
          ) : chosen && chosen.text !== "end" ? (
            <p>
              <b>
                “{chosen.text}”: {chosen.sure}% sure.
              </b>{" "}
              {chosen.others.some(([, v]) => v > 0)
                ? `It also thought of ${chosen.others
                    .filter(([w, v]) => v > 0 && w)
                    .map(([w, v]) => `“${w}” (${v}%)`)
                    .join(", ")}.`
                : chosen.others.length
                  ? "Nothing else came close."
                  : "It built this word from smaller pieces."}
            </p>
          ) : !off.size ? (
            guess ? (
              <p>
                <b>{guess === "Usually nothing" ? "You guessed right." : "Surprise: usually nothing."}</b> We tried every head on 12
                sentences. Only 1 time in 35 did the translation change at all. Now see how many you can switch off before it breaks.
              </p>
            ) : (
              <>
                <p>
                  <b>This translator has 144 heads.</b> Each one decides which words to look at. Switch one off, and what happens?
                </p>
                <div className="chips">
                  {["Nonsense comes out", "A word changes", "Usually nothing"].map((g) => (
                    <button
                      key={g}
                      onClick={() => {
                        setGuess(g);
                        early();
                      }}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </>
            )
          ) : (
            <>
              <p>
                <b>
                  {off.size} of 144 off.{" "}
                  {busy ? "Translating…" : changed ? (only ? KINDS[full].gone : "The translation changed.") : "Nothing changed."}
                </b>
                {!busy && changed && !means && (
                  <>
                    {" "}
                    It was: <span lang="de">{before}</span>
                  </>
                )}
              </p>
              <button className="link" onClick={() => change(new Set())}>
                Switch all back on
              </button>
            </>
          )}
          {state === "loading" && (
            <div className="tl-load">
              {!busy && <p>Loading the translator for your own sentences, {Math.round(got * 42)} of 42 MB. The examples already work.</p>}
              <div className="tl-bar">
                <i style={{ transform: `scaleX(${got})` }} />
              </div>
            </div>
          )}
          {!busy && means && <p className="tl-means">In English: {means}</p>}
        </div>
        <section className="tl-heads" aria-label="The 144 heads" onPointerLeave={() => setOver(-1)}>
          {KINDS.map((k, n) => {
            const gone = range(n).every((h) => off.has(h));
            return (
              <div key={k.name} data-lit={kind === n || undefined}>
                <header>
                  <h2>{k.name}</h2>
                  <p>{k.say}</p>
                  <button className="button quiet" onClick={() => group(n)} aria-label={`${k.name}: switch all 48 ${gone ? "on" : "off"}`}>
                    {gone ? "All on" : "All off"}
                  </button>
                </header>
                <div className="tl-grid" role="group" aria-label={`${k.name}: 6 layers of 8 heads`} onKeyDown={(e) => arrows(e, n)}>
                  {range(n).map((h) => (
                    <Tile key={h} h={h} look={now.look[h]} off={off.has(h)} tab={tab[n] === h} onTap={tap} onOver={setOver} />
                  ))}
                </div>
              </div>
            );
          })}
        </section>
        <p className="tl-key">
          Each square is one head, and each row of squares is one layer. A dark dot means one word looks hard at another. Tap a square to
          switch it off. {state === "rest" && "Your first tap starts loading the translator: 42 MB, once."}
        </p>
        <details className="tl-from">
          <summary>What is this, exactly?</summary>
          <p>
            A real translator with the design from <a href="https://arxiv.org/abs/1706.03762">Attention Is All You Need</a>: 6 layers that
            read, 6 that write, 8 heads each. It isn&apos;t the paper&apos;s own model. It is{" "}
            <a href="https://huggingface.co/Helsinki-NLP/opus-mt-en-de">opus-mt-en-de</a> by the University of Helsinki (CC BY 4.0), which
            we shrank from 298 to 42 MB. That changes its wording now and then.
          </p>
          <p>
            “Switched off” means that what the head found is replaced by zeros. Researchers saw the same thing in 2019:{" "}
            <a href="https://arxiv.org/abs/1905.10650">many heads can be removed without much harm</a>. Where a head looks is not proof of
            why the model chose a word.
          </p>
          <p>
            The lines join whole words, though the model works with smaller pieces. “Start” and “end” are marks it uses itself, and many
            heads look there most of the time, so those lines are drawn thin. Our explanations are not yet checked by a reviewer.
          </p>
        </details>
        <Levels of={more} here="/try/translator" />
      </main>
      <Foot path="/try/translator" />
    </div>
  );
}
