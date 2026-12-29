"use client";
import dynamic from "next/dynamic";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react";
import attention from "../data/attention.json";
import { NODES, noise, reached, signal, STEPS } from "../lib/layouts";
import { base, compare, type Config, find, findResnet, nearest, resnet, results } from "../lib/results";
import { GUESSES } from "../lib/guesses";
import { Equation, symbols } from "./Equation";
import { PATHS, walked } from "../lib/path";
import { warm } from "../lib/pdf";
import { type Tongue, chosen as theirs, html } from "../lib/tongue";
import { Bar } from "./Bar";
import Flood from "./Flood";
import { hand } from "./Voice";
import Lab from "./Lab";
import type { Place } from "./Field";
import { Quiet } from "./Quiet";

// Asked for as soon as this file runs. Waiting for the page to start first left half of it empty for three to five seconds.
const load = () => import("./Field"),
  Field = dynamic(load, { ssr: false }),
  FlatField = dynamic(() => load().then((m) => m.FlatField), { ssr: false });
if (typeof window !== "undefined") load().catch(() => {});

const PAPERS = [
  {
    id: "resnet",
    field: "Computer vision",
    title: "Deep Residual Learning for Image Recognition",
    by: "He et al., 2015",
    url: "https://arxiv.org/abs/1512.03385",
  },
  {
    id: "transformer",
    field: "Language and translation",
    title: "Attention Is All You Need",
    by: "Vaswani et al., 2017",
    url: "https://arxiv.org/abs/1706.03762",
  },
  {
    id: "graph",
    field: "Networks and graphs",
    title: "Semi-Supervised Classification with Graph Convolutional Networks",
    by: "Kipf and Welling, 2016",
    url: "https://arxiv.org/abs/1609.02907",
  },
  {
    id: "diffusion",
    field: "Image generation",
    title: "Denoising Diffusion Probabilistic Models",
    by: "Ho, Jain and Abbeel, 2020",
    url: "https://arxiv.org/abs/2006.11239",
  },
] as const;
type Id = (typeof PAPERS)[number]["id"];
type Section = "top" | Id | "lab" | "flood" | "rest";

/** How each paper leads to the next. */
const BRIDGES: Record<Id, [next: string, text: string]> = {
  resnet: ["#transformer", "The next model wraps this same kind of shortcut around every step of every layer."],
  transformer: ["#graph", "Here, every word listens to every other word. In the next model, a node listens only to its neighbours."],
  graph: ["#diffusion", "The last paper brings two earlier ideas together: its network uses both shortcuts and attention."],
  diffusion: ["#lab", "So far, the results were the authors'. Now produce your own."],
};

/** The opening list: what each paper is about in plain words, and the figure its page turns into. */
/** The question on the front page. Written in Devanagari with the English words left as they are, which is how the site tells that the answer should be in Hindi. */
const SAMPLE = "इस paper में attention का मतलब क्या है?",
  SAMPLE_PAPER = "1706.03762";
/** The same question as a student would ask it in each language the site can be shown in, so the first row is in the visitor's own. Written by hand, in the mix with English that students use. */
const SAMPLES: Partial<Record<Tongue, string>> = {
  "bn-IN": "এই paper-এ attention মানে কী?",
  "gu-IN": "આ paper માં attention નો અર્થ શું છે?",
  "kn-IN": "ಈ paper ನಲ್ಲಿ attention ಅಂದರೆ ಏನು?",
  "ml-IN": "ഈ paper-ൽ attention എന്നാൽ എന്താണ്?",
  "mr-IN": "या paper मध्ये attention चा अर्थ काय आहे?",
  "od-IN": "ଏହି paper ରେ attention ର ଅର୍ଥ କ'ଣ?",
  "pa-IN": "ਇਸ paper ਵਿੱਚ attention ਦਾ ਕੀ ਮਤਲਬ ਹੈ?",
  "ta-IN": "இந்த paper-ல் attention என்றால் என்ன?",
  "te-IN": "ఈ paper లో attention అంటే ఏమిటి?",
};
/**
 * One question asked out loud on the live site, and everything that came back, word for word: which of Sarvam's models did what, and how long it took.
 * The voice asking is Bulbul's. The English beside the Hindi is ours. The paper says 3.5 days on page 1 and 12 hours, for its base model, on page 7.
 */
const PROOF: { model: string; does: string; took: string; hindi?: string; paper?: string; english?: string }[] = [
  {
    model: "Dictate",
    does: "hears your question",
    took: "0.6 s",
    hindi: "यार इस मॉडल को ट्रेन करने में कितना टाइम लगा था?",
    english: "Hey, how long did it take to train this model?",
  },
  {
    model: "Sarvam 105B",
    does: "finds the paper's sentences",
    took: "0.3 s",
    paper: "…our model establishes a new single-model state-of-the-art BLEU score of 41.8 after training for 3.5 days on eight GPUs…",
  },
  { model: "Prism", does: "checks they really say it", took: "0.1 s" },
  { model: "Mayura", does: "puts one into your language", took: "1.1 s" },
  {
    model: "Bulbul",
    does: "reads the answer aloud",
    took: "0.2 s",
    hindi: "इस model को train करने में 3.5 days का time लगा था English to French के लिए और base model को 12 hours में train किया गया था।",
    english: "Training took 3.5 days for English to French, and the base model was trained in 12 hours.",
  },
];

/** Everything the site does, in one screen. The first screen shows four papers and never said what else is here. */
/** A phone held upright. The same words open the phone rules at the end of globals.css. */
const PHONE = "(max-width: 760px) and (max-aspect-ratio: 105/100)";
const CAN = [
  ["Walk inside a model", "Follow one input through the network in 3D, a step at a time.", "/inside/diffusion"],
  ["Change a part", "Switch a part off and the paper's own result moves. What was never measured says so.", "#transformer"],
  [
    "Ask it out loud",
    "Ask in Hindi, Tamil, Bengali or seven more languages. It answers with the paper's own sentences.",
    "/play/attention-is-all-you-need",
  ],
  [
    "Explain it back",
    "Say it in your own words and see which of the paper's points you covered.",
    "/play/attention-is-all-you-need#again=true",
  ],
  ["Bring your own paper", "Search for any paper or upload a PDF, then ask it and explain it back the same way.", "/your-paper"],
  ["See how papers connect", "758 papers on a globe, with short paths to follow through them.", "/papers"],
];
/** Three papers from 2025: the plain title, the name it goes by, and its walk. */
const NEW = [
  ["An AI that learns to reason by trying", "DeepSeek-R1, 2025", "/play/deepseek-r1"],
  ["An AI that rewrites its own code", "Darwin Gödel Machine, 2025", "/play/darwin-godel-machine"],
  ["Thinking again with the same layers", "Looped transformer, 2025", "/play/looped-transformer"],
];
const DOORS = [
  { name: "How AI recognises a photo", paper: "Deep Residual Learning, 2015", walk: "/inside/residual-network", figure: "resnet/34/on" },
  {
    name: "How AI knows what “it” means",
    paper: "Attention Is All You Need, 2017",
    walk: "/inside/transformer",
    figure: "transformer/6/8",
  },
  { name: "How AI learns from friends", paper: "Graph Convolutional Networks, 2016", walk: "/inside/graph", figure: "graph/3" },
  { name: "How AI draws from pure noise", paper: "Denoising Diffusion, 2020", walk: "/inside/diffusion", figure: "cat" },
];
/** Auto mode only visits settings the paper reports. */
const LAYER_RUN = results
  .filter((r) => r.config.heads === base.heads)
  .map((r) => r.config)
  .sort((a, b) => a.layers - b.layers);
const HEAD_RUN = results
  .filter((r) => r.config.layers === base.layers)
  .map((r) => r.config)
  .sort((a, b) => a.heads - b.heads);
const TRANSFORMER_RUN = [...LAYER_RUN, ...HEAD_RUN];
const RESNET_RUN = resnet.results.map((r) => r.config).filter((c) => c.depth < 50);

const say = (c: Config) => `${c.layers} layers, ${c.heads} ${c.heads === 1 ? "head" : "heads"}`;

/** One setting. Each choice shows the result it leads to, or a dash when there is none. */
function Choices<T extends string | number>({
  name,
  hint,
  values,
  value,
  result,
  onPick,
}: {
  name: string;
  hint: string;
  values: readonly T[];
  value: T;
  result?: (v: T) => string | undefined;
  onPick: (v: T) => void;
}) {
  const group = useId();
  return (
    <fieldset style={{ "--n": values.length, "--at": values.indexOf(value) } as React.CSSProperties}>
      <legend>
        {name}
        <small>{hint}</small>
      </legend>
      <div className="choices">
        {values.map((v) => (
          <label key={v}>
            <input type="radio" name={group} checked={v === value} onChange={() => onPick(v)} />
            <span>
              {v}
              {result && (
                <small>
                  {result(v) ?? (
                    <>
                      <i aria-hidden="true">–</i>
                      <em>no result</em>
                    </>
                  )}
                </small>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** An error rate as 100 photos, with the wrong ones lit. */
const Photos = ({ wrong }: { wrong: number }) => (
  <div className="photos" aria-hidden="true">
    {Array.from({ length: 100 }, (_, i) => (
      <i key={i} data-wrong={i < wrong || undefined} />
    ))}
  </div>
);

const { words: WORDS, looks: LOOKS } = attention,
  IT = WORDS.indexOf("it");
/** The sentence, with each word shaded by how much attention the chosen one gives it. */
const Sentence = ({ word, onPick }: { word: number; onPick: (i: number) => void }) => (
  <div className="sentence">
    {WORDS.map((w, i) => (
      <button
        key={i}
        aria-pressed={i === word}
        aria-label={`${w}, ${LOOKS[word][i].toFixed(0)}%`}
        style={{ "--a": `${Math.sqrt(LOOKS[word][i] / 100) * 50}%` } as React.CSSProperties}
        onClick={() => onPick(i)}
      >
        {w}
        <small>{LOOKS[word][i].toFixed(0)}%</small>
      </button>
    ))}
  </div>
);
const SCORES = results.map((r) => r.bleu),
  LOW = Math.min(...SCORES),
  HIGH = Math.max(...SCORES);
/** Every score the paper reports for these settings on one line, with the current one filled in. */
const Scale = ({ at }: { at?: number }) => (
  <div className="scale" aria-hidden="true">
    <div>
      {[...new Set(SCORES)].map((s) => (
        <i key={s} data-at={s === at || undefined} style={{ left: `${((s - LOW) / (HIGH - LOW)) * 100}%` }} />
      ))}
    </div>
    <p>
      <span>{LOW.toFixed(1)} worst tried</span>
      <span>{HIGH.toFixed(1)} best tried</span>
    </p>
  </div>
);

export default function Story({ children }: { children: ReactNode }) {
  const [section, setSection] = useState<Section>("top"),
    [resume, setResume] = useState<{ href: string; name: string; note: string }>();
  // The language the visitor reads the site in, known only in their browser. The headline and the first row's question follow it.
  const [tongue, setTongue] = useState<Tongue>("en-IN"),
    sample = SAMPLES[tongue] ?? SAMPLE;
  useEffect(() => {
    setTongue(theirs() ?? "en-IN");
    const on = (e: Event) => setTongue((e as CustomEvent<Tongue>).detail);
    addEventListener("tongue", on);
    return () => removeEventListener("tongue", on);
  }, []);
  // The first row asks a paper a question. Its text is fetched ahead, and the row is a Link so a fetch still under way carries on into the paper's page.
  // On a slow laptop on 27 December 2026 the tap took 11.2 s to answer half a second after the page loaded, and 0.8 s once the text was in.
  // A phone waits for the first touch. Fetching and reading the 2 MB file kept a throttled phone's processor busy for 3 to 12 s of its first ten, against about 2.5 s without, and a visitor who leaves at once should not pay for it.
  useEffect(() => {
    // Our own server sleeps when nobody has asked for a while, so it is woken while the visitor reads.
    fetch("/api/ask").catch(() => {});
  }, []);
  /** The live figure is on the screen. Until then a picture of it stands in its place, and large files wait. */
  const [drawn, setDrawn] = useState(false);
  useEffect(() => {
    if (!drawn) return;
    if (matchMedia("(pointer: fine)").matches) return warm(SAMPLE_PAPER, 1000);
    let off = () => {};
    const go = () => {
      off = warm(SAMPLE_PAPER, 0);
    };
    addEventListener("pointerdown", go, { once: true, passive: true });
    return () => {
      removeEventListener("pointerdown", go);
      off();
    };
  }, [drawn]);
  // A visitor who has started a path is taken back to it. Where they have been is kept only in their browser.
  useEffect(() => {
    const done = walked();
    for (const p of PATHS) {
      const n = p.steps.filter((s) => done.includes(s.slug)).length,
        next = p.steps.find((s) => !done.includes(s.slug));
      if (n && next) {
        setResume({ href: `/play/${next.slug}`, name: p.short, note: `${n} of ${p.steps.length} walked. Next is ${next.name}` });
        return;
      }
    }
  }, []);
  const [ready, setReady] = useState(false);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [still, setStill] = useState(false);
  const [auto, setAuto] = useState(true);
  /** The chapter whose settings the reader has taken over. Others keep running. */
  const [held, setHeld] = useState<Section | null>(null);
  const running = auto && held !== section;
  const [guessed, setGuessed] = useState<Partial<Record<Id, string>>>({});
  /** Whether the last guess is still being answered. */
  const [verdict, setVerdict] = useState<Id | null>(null);
  const [chosen, setChosen] = useState<{ paper: Id; symbol: string } | null>(null);
  const [reel, setReel] = useState(0);
  /** The opening figure is still a page, about to turn into the model it describes. */
  const [page, setPage] = useState(true);
  const [step, setStepShown] = useState(STEPS);
  const [depth, setDepth] = useState(18);
  const [shortcuts, setShortcuts] = useState(false);
  const [hops, setHops] = useState(1);
  const [config, setConfig] = useState<Config>(base);
  /** The Transformer chapter opens on the sentence, then moves on to the paper's scores. */
  const [scores, setScores] = useState(false);
  const [word, setWord] = useState(IT);
  const stepNow = useRef(STEPS),
    spin = useRef(0),
    until = useRef(1);
  const [dots, setDots] = useState(32400);
  const field = useRef<HTMLDivElement>(null!);

  const setStep = useCallback((t: number) => {
    stepNow.current = t;
    setStepShown(Math.round(t / 10) * 10);
  }, []);

  useEffect(() => {
    const gl = !!document.createElement("canvas").getContext("webgl2");
    setWebgl(gl);
    if (!gl) setDrawn(true);
    if (innerWidth < 820) setDots(14400);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      setAuto(false);
      setStep(0);
      setDepth(34);
      setShortcuts(true);
      setHops(3);
    }
    setReady(true);
    // Sections are stacked: each one holds still while the next arrives behind it, and takes over at the top of the window.
    // A phone held sideways has no room for that, so there they simply follow each other and change halfway.
    // On a phone held upright they follow each other too, and the figure scrolls with its own section (see the effect below).
    const flowing = matchMedia("(min-aspect-ratio: 105/100) and (max-height: 560px)"),
      phone = matchMedia(PHONE),
      all = [...document.querySelectorAll<HTMLElement>("[data-section]")];
    let watch: IntersectionObserver;
    const follow = () => {
      watch?.disconnect();
      const here = new Set<Element>();
      watch = new IntersectionObserver(
        (entries) => {
          entries.forEach((e) => (e.isIntersecting ? here.add(e.target) : here.delete(e.target)));
          const last = all.findLast((el) => here.has(el));
          if (last) setSection(last.dataset.section as Section);
        },
        { rootMargin: flowing.matches ? "-50% 0px -50% 0px" : phone.matches ? "-75% 0px -25% 0px" : "0px 0px -99% 0px" },
      );
      all.forEach((el) => watch.observe(el));
    };
    follow();
    flowing.addEventListener("change", follow);
    phone.addEventListener("change", follow);
    // Content taller than the window scrolls to its end before it holds still, and then holds for less. The section carries the height for both rules.
    const tall = new ResizeObserver((entries) =>
      entries.forEach(({ target }) =>
        target.closest<HTMLElement>(".scene")?.style.setProperty("--tall", `${(target as HTMLElement).offsetHeight}px`),
      ),
    );
    document.querySelectorAll(".pin").forEach((el) => tall.observe(el));
    return () => {
      watch.disconnect();
      tall.disconnect();
      flowing.removeEventListener("change", follow);
      phone.removeEventListener("change", follow);
    };
  }, [setStep]);

  // On a phone the figure stood still while the words scrolled over it. There it is laid at the top of the section it belongs to, and moves with it.
  useEffect(() => {
    const phone = matchMedia(PHONE),
      pin = document.querySelector(`#${section} .pin`);
    if (!pin) return;
    const put = () => {
      if (!field.current) return; // the watcher can fire once more as the page is left
      field.current.style.top = phone.matches ? `${pin.getBoundingClientRect().top + scrollY}px` : "";
    };
    put();
    // Another language, or an answered question, changes the height of everything above.
    const tall = new ResizeObserver(put);
    tall.observe(document.getElementById("main")!);
    phone.addEventListener("change", put);
    return () => {
      tall.disconnect();
      phone.removeEventListener("change", put);
    };
  }, [section]);

  // The opening reel, and each chapter stepping through its own settings.
  useEffect(() => {
    // At rest, the list shows the model of the paper it points at.
    if (!running) return setPage(false);
    const every = (ms: number, run: () => void) => {
      const t = setInterval(run, ms);
      return () => clearInterval(t);
    };
    if (section === "top") {
      setPage(true);
      if (!drawn) return;
      const open = setTimeout(() => setPage(false), 2300),
        next = setTimeout(() => setReel((r) => (r + 1) % DOORS.length), 7200);
      return () => {
        clearTimeout(open);
        clearTimeout(next);
      };
    }
    if (section === "graph") return every(2600, () => setHops((h) => (h % 4) + 1));
    if (section === "resnet" && guessed.resnet !== undefined)
      return every(4200, () => {
        const i = RESNET_RUN.findIndex((c) => c.depth === depth && c.shortcuts === shortcuts),
          next = RESNET_RUN[(i + 1) % RESNET_RUN.length];
        setDepth(next.depth);
        setShortcuts(next.shortcuts);
      });
    if (section === "transformer" && guessed.transformer === undefined) return;
    if (section === "transformer" && !scores) return every(2200, () => setWord((w) => (w + 1) % WORDS.length));
    if (section === "transformer") {
      let i = TRANSFORMER_RUN.findIndex((c) => c.layers === config.layers && c.heads === config.heads);
      return every(2800, () => setConfig(TRANSFORMER_RUN[(i = (i + 1) % TRANSFORMER_RUN.length)]));
    }
    // Settings are read when a chapter starts; the timers keep their own place after that.
  }, [
    running,
    section,
    section === "resnet" && depth,
    section === "resnet" && shortcuts,
    guessed.resnet,
    guessed.transformer,
    scores,
    section === "top" && reel,
    drawn,
  ]);

  const picture = section === "diffusion" || (section === "top" && !page && DOORS[reel].figure === "cat");
  useEffect(() => {
    if (!picture || !(section === "top" ? auto : running)) return;
    const quick = section === "top",
      started = performance.now(),
      smooth = (p: number) => p * p * (3 - 2 * p);
    let frame = requestAnimationFrame(function tick(now) {
      const t = ((Math.max(0, now - started) / 1000) * (quick ? 1.35 : 1)) % 10.5;
      setStep(t < 1.5 ? STEPS : t < 5 ? STEPS * (1 - smooth((t - 1.5) / 3.5)) : t < 8 ? 0 : STEPS * smooth((t - 8) / 2.5));
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
    // Each section starts its own run.
  }, [picture, section === "top" ? auto : running, setStep, section]);

  /** Any choice by the reader stops this chapter from changing its own settings. */
  const hold = () => {
    setHeld(section);
    setVerdict(null);
  };
  /** Pointing at a paper in the opening list shows its model straight away. */
  const peek = (i: number) => {
    setHeld("top");
    setPage(false);
    setReel(i);
    if (!auto) setStep(0);
  };
  const take =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      hold();
      set(v);
    };

  /** Show the settings the question was about, then the result. */
  const answer = (id: Id, option: string) => {
    hold();
    if (id === "resnet") {
      setDepth(34);
      setShortcuts(false);
    }
    if (id === "transformer") {
      setConfig(base);
      setScores(false);
      setWord(IT);
    }
    if (id === "graph") setHops(2);
    if (id === "diffusion") setStep(STEPS / 2);
    setGuessed((g) => ({ ...g, [id]: option }));
    if (option) setVerdict(id);
    requestAnimationFrame(() => document.querySelector<HTMLElement>(`#${id} .panel`)?.focus({ preventScroll: true }));
  };

  const pick = (paper: Id, symbol: string) => {
    if (chosen?.paper === paper && chosen.symbol === symbol) return setChosen(null);
    hold();
    // Make sure there is something to point at.
    if (symbol === "skip") setShortcuts(true);
    if (paper === "diffusion" && chosen?.paper !== paper && (step < 100 || step > 700)) setStep(300);
    setChosen({ paper, symbol });
  };
  useEffect(() => {
    const close = (e: KeyboardEvent) => e.key === "Escape" && setChosen(null);
    addEventListener("keydown", close);
    return () => removeEventListener("keydown", close);
  }, []);
  const focus =
    chosen && chosen.paper === section
      ? symbols(chosen.paper, { step, heads: config.heads }).find((x) => x.id === chosen.symbol)
      : undefined;

  const figure =
    section === "top"
      ? page
        ? "paper"
        : DOORS[reel].figure
      : section === "diffusion" || section === "lab"
        ? "cat"
        : section === "resnet" && guessed.resnet === undefined && !chosen
          ? "resnet/journey"
          : section === "resnet"
            ? `resnet/${depth}/${shortcuts ? "on" : "off"}`
            : section === "graph"
              ? `graph/${hops}`
              : section === "transformer"
                ? `transformer/${config.layers}/${config.heads}`
                : "flood";
  const place: Place = section === "flood" || section === "rest" ? "wide" : "right";

  const r = findResnet(depth, shortcuts),
    other = findResnet(depth, !shortcuts),
    t = find(config);
  const wrong = Math.round(r.error),
    apart = Math.abs(r.error - other.error).toFixed(2);
  /** Four networks, each one change away from the next, so a beginner can follow a single button all the way round. */
  const tour =
    depth === 18
      ? shortcuts
        ? {
            heading: "A shallow network hardly notices",
            lead: `With 18 layers, shortcuts change almost nothing: ${apart} points, small enough to be chance. They matter once a network gets deep.`,
            next: "Remove the shortcuts",
            go: () => setShortcuts(false),
          }
        : {
            heading: "Start with 18 layers and no shortcuts",
            lead: `Its first guess is wrong on about ${wrong} of every 100 photos. Would more layers help?`,
            next: "Go to 34 layers",
            go: () => setDepth(34),
          }
      : shortcuts
        ? {
            heading: "Shortcuts make the extra layers pay off",
            lead: "Same 34 layers, and only the shortcuts are new. Now each pair can pass its input straight on and only add what is missing, and mistakes drop.",
            next: "Try 18 layers",
            go: () => setDepth(18),
          }
        : {
            heading: "More layers, yet more mistakes",
            lead: "Nearly twice as deep and slightly worse, even on the photos it practised on. The authors' fix was to add shortcuts.",
            next: "Add shortcuts",
            go: () => setShortcuts(true),
          };
  const most = LOOKS[word].indexOf(Math.max(...LOOKS[word])),
    lower = (find(base)!.bleu - (t?.bleu ?? 0)).toFixed(1),
    only = (c: Partial<Config>) => () => {
      setScores(true);
      setConfig({ ...base, ...c });
    };
  const story = !scores
    ? {
        heading: `“${WORDS[word]}” looks at ${most === word ? "itself" : `“${WORDS[most]}”`}`,
        lead: "This is attention, from one of a real translator's 48 heads for English. It shows where the head looks, not what it understands. Tap any word.",
        next: "Remove some layers",
        go: only({ layers: 2 }),
      }
    : config.layers === base.layers && config.heads === base.heads
      ? {
          heading: "The model the authors settled on",
          lead: `6 layers and 8 heads score ${find(base)!.bleu.toFixed(1)}. Take something away and see what it costs.`,
          next: "Cut it to 2 layers",
          go: only({ layers: 2 }),
        }
      : config.layers === 2 && t
        ? {
            heading: "Two layers translate worse",
            lead: `The score drops by ${lower}, the biggest loss of all the depths they tried. So are more layers always better?`,
            next: "Go up to 8 layers",
            go: only({ layers: 8 }),
          }
        : config.layers === 8 && t
          ? {
              heading: "Eight layers scored lower than six",
              lead: `Only by ${lower}, though. The paper gives no margin of error, so that could be chance.`,
              next: "6 layers, but 1 head",
              go: only({ heads: 1 }),
            }
          : config.heads === 1 && t
            ? {
                heading: "One head can't do it all",
                lead: `With a single head the score falls by ${lower}. Eight heads can each look for something different.`,
                next: "Back to the sentence",
                go: () => {
                  setScores(false);
                  setWord(IT);
                },
              }
            : {
                heading: t ? "Another setting they tried" : "The paper didn't try this one",
                lead: t ? `${say(config)}: a score of ${t.bleu.toFixed(1)}.` : "It reports no score for this mix, so we don't show one.",
                next: "Back to the base model",
                go: only({}),
              };
  const chapters: Record<
    Id,
    {
      ask?: { heading: string; lead: string };
      heading: string;
      lead: string;
      equation: string;
      controls: ReactNode;
      /** What goes into the model and what comes out. */ ends?: [string, string];
      next?: { label: string; go: () => void };
      /** The picture that leads the panel. */ show?: ReactNode;
      walk?: string;
      key: string;
      big: ReactNode;
      text: ReactNode;
      tag?: [string, string];
      note: string;
      alt: string;
    }
  > = {
    diffusion: {
      heading: "A picture, recovered from static",
      lead: "Add a little noise a thousand times and any picture turns to static. A diffusion model learns to walk that path backwards.",
      equation: "Equation 4",
      ends: ["Noise goes in", "A picture comes out"],
      walk: "/inside/diffusion",
      controls: (
        <label className="slider" style={{ "--p": step / STEPS } as React.CSSProperties}>
          <span className="name">
            Noise step<small>how much static is mixed in</small>
          </span>
          <input type="range" min={0} max={STEPS} step={10} value={step} onChange={(e) => take(setStep)(+e.target.value)} />
          <span className="ends" aria-hidden="true">
            <small>Clean picture</small>
            <small>Almost pure noise</small>
          </span>
        </label>
      ),
      key: "Drag to add or remove noise.",
      big: (
        <>
          {step.toLocaleString("en-GB")}
          <small>of 1,000 steps</small>
        </>
      ),
      text:
        step === 0
          ? "The clean picture. No noise has been added."
          : `Each pixel keeps ${(signal(step) * 100).toFixed(signal(step) < 0.1 ? 1 : 0)}% of its original value, plus random noise at ${(noise(step) * 100).toFixed(0)}% strength.`,
      tag: ["Calculated", "noise schedule from Section 4"],
      note: "The two percentages are the two factors in Equation 4: the square roots of ᾱ and of 1 − ᾱ. Their squares add up to 1, so the percentages themselves do not add up to 100. ᾱ is every step's share multiplied together, so the loss is not the same at each step. The equation is applied to our own picture, one point per pixel. No trained model is running here.",
      alt: `A picture of a cat made of points, at noise step ${step} of 1,000.`,
    },
    resnet: {
      ask: {
        heading: "Is a deeper network always better?",
        lead: "This network looks at a photo and names what is in it. Next to the cat is what five of its layers really made of it.",
      },
      heading: tour.heading,
      lead: tour.lead,
      ends: ["A photo goes in", "Its name comes out"],
      next: {
        label: tour.next,
        go: () => {
          hold();
          tour.go();
        },
      },
      show: <Photos wrong={wrong} />,
      walk: "/inside/residual-network",
      equation: "Equation 1",
      controls: (
        <>
          <Choices name="Layers deep" hint="sheets the photo goes through" values={[18, 34]} value={depth} onPick={take(setDepth)} />
          <Choices
            name="Shortcuts"
            hint="arcs that skip two sheets"
            values={["Off", "On"]}
            value={shortcuts ? "On" : "Off"}
            onPick={take((v: string) => setShortcuts(v === "On"))}
          />
        </>
      ),
      key: "",
      big: (
        <>
          {wrong}
          <small>photos in 100 named wrong, filled in here</small>
        </>
      ),
      text: `Exactly ${r.error.toFixed(2)}%. That is ${apart} points ${r.error < other.error ? "lower" : "higher"} than ${shortcuts ? "without" : "with"} shortcuts.`,
      tag: [r.label, r.source],
      note: "A photo counts as wrong when the network's first guess is wrong (top-1 error, ImageNet). The dots show the rate, rounded, not particular photos. The first view shows real output from PyTorch's trained ResNet-34 looking at our own cat picture: one detector from five places. After that, the sheets show the network's shape only. Table 2 gives one result per network and no margin of error. Each arc is one shortcut. The first convolution, pooling and final layer are not drawn. The pulse shows direction, not real activity.",
      alt: `A network ${depth} layers deep ${shortcuts ? "with an arc skipping every two layers" : "with no shortcuts"}. Layers get smaller and thicker from input to output.`,
    },
    graph: {
      heading: "Every layer hears one step further",
      lead: "In a graph network, each node learns from its neighbours. Add a layer and it also hears from its neighbours' neighbours.",
      equation: "Equation 2",
      ends: ["Links go in", "Labels come out"],
      walk: "/inside/graph",
      controls: (
        <Choices
          name="Layers"
          hint="how many steps news can travel"
          values={[1, 2, 3, 4]}
          value={hops}
          result={(l) => `${reached(l)} nodes`}
          onPick={take(setHops)}
        />
      ),
      key: "Under each choice: nodes within reach.",
      big: (
        <>
          {reached(hops)}
          <small>nodes within reach</small>
        </>
      ),
      text: `With ${hops} ${hops === 1 ? "layer" : "layers"}, the largest node hears from ${reached(hops)} of ${NODES - 1} others, each counted once.`,
      tag: ["Calculated", "rule from Section 2.2"],
      note: "An example network we made up. Nodes could be people, molecules or documents. The pulse shows direction, not real activity.",
      alt: `A network of ${NODES} nodes. With ${hops} ${hops === 1 ? "layer" : "layers"}, one node is reached by ${reached(hops)} others, shown brighter.`,
    },
    transformer: {
      ask: {
        heading: "How does AI know what “it” means?",
        lead: "This design is behind modern language models, but it began as a translator. To translate a word, it looks at all the others.",
      },
      heading: story.heading,
      lead: story.lead,
      ends: ["English goes in", "German comes out"],
      next: {
        label: story.next,
        go: () => {
          hold();
          story.go();
        },
      },
      show: scores ? <Scale at={t?.bleu} /> : <Sentence word={word} onPick={take(setWord)} />,
      walk: "/inside/transformer",
      equation: "Equation 1",
      controls: scores && (
        <>
          <Choices
            name="Layers"
            hint="how often each stack repeats"
            values={[2, 4, 6, 8]}
            value={config.layers}
            result={(layers) => find({ ...config, layers })?.bleu.toFixed(1)}
            onPick={take((layers: number) => setConfig({ ...config, layers }))}
          />
          <Choices
            name="Attention heads"
            hint="how many ways it compares words"
            values={[1, 4, 8, 16, 32]}
            value={config.heads}
            result={(heads) => find({ ...config, heads })?.bleu.toFixed(1)}
            onPick={take((heads: number) => setConfig({ ...config, heads }))}
          />
        </>
      ),
      key: "Under each choice: its score, or a dash if none.",
      big: !scores ? (
        <>
          {LOOKS[word][most].toFixed(0)}%<small>of its attention</small>
        </>
      ) : t ? (
        <>
          {t.bleu.toFixed(1)}
          <small>translation score</small>
        </>
      ) : (
        <>No data</>
      ),
      text: !scores ? (
        <>
          The translator&apos;s German: <i lang="de">{attention.german}</i>{" "}
          {word === IT && <>“Sie” (she) can only be the cat; a German house is “es”.</>}
        </>
      ) : t ? (
        compare(t)
      ) : (
        <>
          The paper reports no result for this combination. Try{" "}
          {nearest(config).map((n, i) => (
            <span key={say(n.config)}>
              {i > 0 && " or "}
              <button className="link" onClick={() => setConfig(n.config)}>
                {say(n.config)}
              </button>
            </span>
          ))}
          .
        </>
      ),
      tag: !scores ? [attention.label, `layer ${attention.layer}, head ${attention.head}`] : t && [t.label, t.source],
      note: `The sentence was run through opus-mt-en-de by Helsinki-NLP (CC BY 4.0), a later translator with the paper's base shape, not the authors' own model. We picked the head that links “it” to “cat” most strongly; most heads do not. Attention shows where a head looks, not that it understands: in ${attention.tried} sentences like this one, the translator chose the right word for “it” ${attention.right} times. The scores are BLEU, a measure of translation quality; higher is better. Table 3 gives one score per setting and no margin of error. Encoder on the left, decoder on the right. Embeddings, residual connections and the output layer are not drawn. The pulse shows direction, not real activity.`,
      alt: `A Transformer with ${config.layers} encoder and ${config.layers} decoder layers and ${config.heads} attention heads. The encoder feeds every decoder layer.`,
    },
  };

  const drag = {
    onPointerMove: (e: React.PointerEvent) => {
      if (e.buttons === 1) spin.current += e.movementX * 0.006;
    },
  };
  const play = (what: string) => (
    <button
      className="play"
      onClick={() => {
        setAuto(!running);
        setHeld(null);
        setVerdict(null);
        if (!running) setChosen(null);
      }}
    >
      <i data-on={running} aria-hidden="true" />
      {running ? "Pause" : what}
    </button>
  );

  return (
    <div className="page" data-ready={ready}>
      <div className="field" aria-hidden="true" ref={field}>
        {!drawn && section === "top" && (
          <picture>
            <source media="(prefers-reduced-motion: reduce) and (max-aspect-ratio: 105/100)" srcSet="/story/first-photo-tall.webp" />
            <source media="(prefers-reduced-motion: reduce)" srcSet="/story/first-photo-wide.webp" />
            <source media="(max-aspect-ratio: 105/100)" srcSet="/story/first-paper-tall.webp" />
            <img src="/story/first-paper-wide.webp" alt="" fetchPriority="high" />
          </picture>
        )}
        <Quiet>
          {webgl === null ? null : webgl ? (
            <Field
              onDrawn={() => setDrawn(true)}
              figure={figure}
              place={place}
              big={section === "top"}
              focus={focus}
              still={still}
              live={running}
              paused={section === "rest" || section === "lab"}
              step={stepNow}
              spin={spin}
              until={until}
            />
          ) : (
            <FlatField figure={figure} place={place} focus={focus} />
          )}
        </Quiet>
      </div>

      <Bar here="/" />

      <main
        id="main"
        onFocusCapture={(e) => {
          // Someone using the keyboard can reach a section that is still hidden behind this one.
          const to = (e.target as HTMLElement).closest<HTMLElement>(".scene");
          // The plain sections between chapters lie on top of the chapter that follows, until they have scrolled away.
          const lid = to?.previousElementSibling?.matches(".rest") ? to.previousElementSibling : undefined,
            covered = (lid?.getBoundingClientRect().bottom ?? 0) > 1;
          if (to && (covered || to.dataset.section !== section) && e.target.matches(":focus-visible")) {
            to.scrollIntoView({ behavior: "instant" });
            if (lid) scrollBy({ top: Math.max(0, lid.getBoundingClientRect().bottom), behavior: "instant" });
            // A section taller than the window can still have the control below the edge.
            e.target.scrollIntoView({ block: "nearest", behavior: "instant" });
          }
        }}
      >
        <section className="scene" id="top" data-section="top" data-on={section === "top"}>
          <div className="pin hero">
            <div className="grab" {...drag} />
            <div className="hero-copy">
              {/* The headline is one sentence in two lines, which cannot be put into another language half at a time. In another language it is one piece, and breaks where it fits. */}
              {tongue === "en-IN" ? (
                <h1 data-keep>
                  <span>Walk inside</span> <span>a research paper</span>
                </h1>
              ) : (
                <h1 key="whole" className="whole">
                  <span>Walk inside a research paper</span>
                </h1>
              )}
              <p>
                Papers are written for experts. Here you open one in 3D, change its parts, ask it out loud in your language, and explain it
                back.
              </p>
              {/* On a phone the rows that open a walk are below the fold, so the one thing the headline promises gets a button of its own. */}
              <a className="button begin" href="/play/attention-is-all-you-need#walk=true">
                Walk inside one now
              </a>
              {/* A visitor new to research does not know which paper they want. They say what they are after, and the site's assistant takes them there. */}
              <form
                className="want"
                onSubmit={(e) => {
                  e.preventDefault();
                  const said = String(new FormData(e.currentTarget).get("want") ?? "").trim();
                  if (said) hand.send?.(said);
                }}
              >
                <label htmlFor="want">What do you want to learn?</label>
                <div className="find">
                  <input
                    id="want"
                    name="want"
                    type="text"
                    required
                    maxLength={300}
                    placeholder="How does ChatGPT work?"
                    autoComplete="off"
                    enterKeyHint="go"
                  />
                  {/* One short word: "Take me there" was 433px wide in Tamil, wider than a phone. */}
                  <button className="button">Go</button>
                </div>
              </form>
              {/* One question a student might ask, in the mix of Hindi and English they would ask it in. Tapping it asks the paper. */}
              <p className="heard-one">
                <Link
                  lang={html(tongue === "en-IN" ? "hi-IN" : tongue)}
                  href={`/play/attention-is-all-you-need#ask=${encodeURIComponent(JSON.stringify(sample))}`}
                >
                  “{sample}”
                </Link>{" "}
                <span>Tap to hear the paper answer. Ten Indian languages</span>
              </p>
              {/* The names choose what the figure beside them shows. As a table of rows, lines and buttons they were louder than the headline. */}
              <ul className="doors" onPointerLeave={(e) => e.pointerType === "mouse" && setHeld(null)}>
                {resume && (
                  <li className="resume">
                    <a href={resume.href}>
                      <b>{resume.name}</b>
                      <span>{resume.note}</span>
                    </a>
                  </li>
                )}
                {DOORS.map((d, i) => (
                  <li key={d.walk} data-state={i === reel ? (running && drawn ? "run" : "on") : undefined}>
                    <a href={d.walk} onPointerEnter={(e) => e.pointerType === "mouse" && peek(i)} onFocus={() => peek(i)}>
                      <b>{d.name}</b>
                      <span>{d.paper}</span>
                    </a>
                  </li>
                ))}
              </ul>
              {!resume && (
                <p className="ways">
                  <a href="/progress?path=chatgpt#mine-plan">Make AI your 2027 resolution</a>
                  <a href="/path/india">AI for India&apos;s languages</a>
                </p>
              )}
            </div>
            <div className="reel">{play("Play")}</div>
          </div>
        </section>

        {/* It carries no section name: the figure behind stays as it was until the first paper takes over underneath. */}
        <section className="rest tour" id="tour" aria-labelledby="tour-title">
          <h2 id="tour-title">What you can do here</h2>
          <ul>
            {CAN.map(([name, text, href]) => (
              <li key={name}>
                <a href={href}>
                  <b>{name}</b>
                  <span>{text}</span>
                </a>
              </li>
            ))}
          </ul>
          <h2>New in AI</h2>
          <ul className="new">
            {NEW.map(([name, paper, href]) => (
              <li key={href}>
                <a href={href}>
                  <b>{name}</b>
                  <span>{paper}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        <section className="rest proof" id="proof" aria-labelledby="proof-title">
          <div>
            <h2 id="proof-title">Ask in Hindi. Hear the paper answer.</h2>
            <p>
              One real question to the Transformer paper, asked out loud on this site. Five of Sarvam&apos;s models worked on it in turn.
            </p>
            <audio src="/heard/train-time.mp3" controls preload="none" aria-label="The question and the answer, in Hindi" />
            <a className="button" href="/play/attention-is-all-you-need">
              Ask your own question
            </a>
            <p className="aside">
              Recorded on 28 December 2026. The voice asking is a machine&apos;s too. The answer was written by a model; the sentence is the
              paper&apos;s own. Bulbul&apos;s time is until it starts to speak.
            </p>
          </div>
          <ol>
            {PROOF.map((r) => (
              <li key={r.model}>
                <p>
                  <b data-keep>{r.model}</b> <span>{r.does}</span> <small data-keep>{r.took}</small>
                </p>
                {r.hindi && (
                  <p className="said" lang="hi" data-keep>
                    {r.hindi}
                  </p>
                )}
                {r.paper && (
                  <blockquote>
                    <span data-keep>{r.paper}</span> <cite>Page 1</cite>
                  </blockquote>
                )}
                {r.english && <p className="aside">{r.english}</p>}
              </li>
            ))}
          </ol>
        </section>

        {PAPERS.map((p, n) => {
          const c = chapters[p.id],
            on = section === p.id,
            open = guessed[p.id] !== undefined,
            { ask, options, answer: right } = GUESSES[p.id];
          const list = symbols(p.id, { step, heads: config.heads }),
            at = chosen?.paper === p.id ? list.findIndex((x) => x.id === chosen.symbol) : -1,
            shown = list[at];
          const words = open || !c.ask ? c : c.ask;
          const answered = verdict === p.id && (
            <b>{guessed[p.id] === right ? "You got it. " : `It's ${right[0].toLowerCase()}${right.slice(1)}. `}</b>
          );
          const result = (
            <div className="readout" aria-live={running || !open ? "off" : "polite"}>
              {c.show}
              <p className="big">{c.big}</p>
              <div>
                <p>
                  {c.next && answered}
                  {c.text}
                </p>
                {c.tag && (
                  <p className="tag">
                    <b>{c.tag[0]}</b> {c.tag[1]}
                  </p>
                )}
              </div>
            </div>
          );
          const equation = (
            <div className="equation">
              <Equation id={p.id} active={shown?.id} onPick={(symbol) => pick(p.id, symbol)} />
              <span>{c.equation}</span>
              <button onClick={() => (at === list.length - 1 ? setChosen(null) : pick(p.id, list[at + 1].id))}>
                {at < 0 ? "Explain" : at === list.length - 1 ? "Done" : "Next"}
              </button>
            </div>
          );
          return (
            <section
              key={p.id}
              id={p.id}
              className="scene chapter"
              data-keep
              data-section={p.id}
              data-on={on}
              data-guided={!!c.next || undefined}
            >
              <div className="pin stick">
                <div className="grab" role="img" aria-label={c.alt} {...drag} />
                {c.ends && (
                  <div className="in-out">
                    <span>{c.ends[0]}</span>
                    <a className="button" href={c.walk}>
                      Walk inside
                    </a>
                    <span>{c.ends[1]}</span>
                  </div>
                )}
                <div className="text">
                  <header>
                    <p className="label">
                      {p.field}, paper {n + 1} of {PAPERS.length}
                    </p>
                    <h2>{words.heading}</h2>
                  </header>
                  <p className="lead" aria-live="polite" data-symbol={shown?.id}>
                    {shown ? (
                      <>
                        <b>{shown.name}</b> {shown.text}
                      </>
                    ) : (
                      words.lead
                    )}
                  </p>
                  <div className="rig">
                    <div className="guess" data-off={open}>
                      <p>{ask}</p>
                      <div>
                        {options.map((o) => (
                          <button key={o} onClick={() => answer(p.id, o)}>
                            {o}
                          </button>
                        ))}
                      </div>
                      <footer>
                        <button className="link" onClick={() => answer(p.id, "")}>
                          Skip to the results
                        </button>
                        {play("Play")}
                      </footer>
                    </div>
                    <div className="panel" data-off={!open} tabIndex={-1} role="group" aria-label="Settings and result">
                      {!c.next && <div className="controls">{c.controls}</div>}
                      {c.next && (
                        <>
                          {result}
                          {c.controls && <div className="controls">{c.controls}</div>}
                        </>
                      )}
                      <div className="help">
                        {c.next ? (
                          <button className="button" onClick={c.next.go}>
                            {c.next.label}
                          </button>
                        ) : (
                          <p>
                            {answered}
                            {c.key}
                          </p>
                        )}
                        {play("Run it for me")}
                      </div>
                      {!c.next && result}
                    </div>
                  </div>
                  <div className="note">
                    <p>
                      <a href={p.url}>{p.title}</a>, {p.by}. Not yet checked by a reviewer.
                    </p>
                    <details className="eq">
                      <summary>See the equation, explained</summary>
                      {equation}
                    </details>
                    <details>
                      <summary>About this figure</summary>
                      <p>{c.note}</p>
                    </details>
                  </div>
                  <a className="bridge" href={BRIDGES[p.id][0]}>
                    {BRIDGES[p.id][1]}
                  </a>
                </div>
              </div>
            </section>
          );
        })}

        <div id="lab" data-section="lab" className="rest">
          <Lab still={still} />
        </div>

        <div data-section="rest" className="rest">
          {children}
        </div>

        <Flood on={section === "flood"} still={still} dots={dots} until={until} />
      </main>
    </div>
  );
}
