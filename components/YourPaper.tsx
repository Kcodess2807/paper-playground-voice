"use client";
import dynamic from "next/dynamic";
import { type DragEvent, type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { KNOWN, landmarks, type Listed, rank } from "../lib/arxiv";
import { Ask } from "./Ask";
import { Back } from "./Back";
import { count } from "../lib/count";
import { share } from "../lib/lines";
import { fetchPaper, words } from "../lib/pdf";
import { PLAYS } from "../lib/plays";
import { clean, type Kind, KIND_NAMES, names, type Reading, readPaper } from "../lib/read-paper";
import { unpack } from "../lib/share";
import { cited, type Study, study } from "../lib/study";
import { Bar, Foot } from "./Bar";
import Rack, { type Tile } from "./Rack";

const Play = dynamic(() => import("./Play"), {
  ssr: false,
  loading: () => (
    <main className="walk" id="main">
      <p className="walk-wait">Building the model…</p>
    </main>
  ),
});
const LIVE: Record<Kind, [string, string]> = {
  transformer: ["Transformer", "Letters learn which other letters to look at"],
  convolutional: ["Convolutional network", "Draw a shape and watch every layer react"],
  gan: ["Two rival networks", "A forger learns to fool a judge"],
  agent: ["Agent", "It explores, remembers and plans"],
  diffusion: ["Diffusion model", "Random dots become a shape you draw"],
  unet: ["U-Net", "Draw a loop and it colours only the inside"],
  recurrent: ["Recurrent network", "Carry one letter through a long wait"],
  autoencoder: ["Autoencoder", "Squeeze a drawing into two numbers"],
  graph: ["Graph network", "Guess who sides with whom from friendships"],
  network: ["Plain neural network", "Bend a line around a spiral"],
  experts: ["Mixture of experts", "Send each question to a specialist"],
  words: ["Word map", "Teach it a made-up word"],
  trying: ["Learner by trial and error", "Put up walls between it and its prize"],
  memory: ["Memory network", "Hide half a drawing and it recalls the rest"],
  ring: ["Hash ring", "Stop a server and see which keys must move"],
  leader: ["Leader election", "Stop the leader and watch the others vote"],
  balance: ["Load balancer", "Send visitors to six servers, one of them slow"],
  cache: ["Cache", "A small memory answers most visits"],
  pack: ["Job scheduler", "Fit jobs onto machines, then break one"],
  split: ["Split-up job", "Share one big job between eight workers"],
  search: ["Nearest-note search", "Ask a question and fetch the closest notes"],
  copies: ["Spare copies", "Break machines and see which files survive"],
  order: ["Matrix multiply", "Same sums in a better order, far less waiting"],
  batch: ["Batching server", "Answer requests eight at a time"],
  shrink: ["Shrunk network", "Round its numbers and cut its connections"],
};
/** From the simplest to the ones people build today. */
const SHELVES: [string, Kind[]][] = [
  [
    "AI models",
    [
      "network",
      "convolutional",
      "recurrent",
      "words",
      "transformer",
      "autoencoder",
      "gan",
      "diffusion",
      "trying",
      "agent",
      "memory",
      "search",
      "experts",
      "unet",
      "graph",
    ],
  ],
  ["Backend", ["balance", "cache", "pack", "ring", "leader", "split", "copies"]],
  ["AI inference", ["shrink", "batch", "order"]],
];
const MODELS: Tile[] = SHELVES.flatMap(([group, kinds]) =>
  kinds.map((k) => ({ id: k, href: `/your-paper#play=%22${k}%22`, name: LIVE[k][0], note: LIVE[k][1], img: `/kinds/${k}.webp`, group })),
);
/** Where an opened paper's words are kept while the tab is open, so that a reload, or a phone that drops the tab, does not lose it. */
const KEPT = "own-paper";
/** Five questions that walk through any paper in order. Two about the names this paper uses most are added to them. */
const WALK = [
  "What problem does this paper solve?",
  "What is the main idea?",
  "How does it work?",
  "What is the main result?",
  "What are its limits?",
];
export default function YourPaper() {
  const [reading, setReading] = useState<Reading>(),
    [kind, setKind] = useState<Kind>(),
    [given, setGiven] = useState<Record<string, unknown>>();
  const [busy, setBusy] = useState(""),
    [problem, setProblem] = useState(""),
    [over, setOver] = useState(false),
    [inside, setInside] = useState(false),
    title = useRef<HTMLHeadingElement>(null),
    [wide, setWide] = useState(false);
  /** What we could take out of the paper's own text, the papers on our globe that it refers to, and a link that opens the visitor's own file. */
  const [sheet, setSheet] = useState<Study>(),
    [refs, setRefs] = useState<{ id: string; short: string; year: number }[]>([]),
    [pdf, setPdf] = useState(""),
    [text, setText] = useState<string[]>();
  /** The paper's main points in its own sentences, found when the learner asks to explain it back. */
  const [points, setPoints] = useState<{ name: string; quotes: { page: number; text: string }[] }[]>(),
    [finding, setFinding] = useState(false),
    [unfound, setUnfound] = useState("");
  /** The words of the paper that is open now, so an answer about one that was open before is dropped. */
  const now = useRef(text);
  useEffect(() => {
    now.current = text;
  }, [text]);
  const find = async () => {
    if (!text || finding) return;
    setFinding(true);
    setUnfound("");
    const form = new FormData(),
      other = () => now.current !== text;
    form.set("pages", JSON.stringify(share(text)));
    try {
      const r = await fetch("/api/points", { method: "POST", body: form }),
        a: { points?: typeof points; problem?: string } = await r.json();
      if (other()) return;
      if (a.points) setPoints(a.points);
      else setUnfound(a.problem ?? "Something went wrong. Try again.");
    } catch {
      if (other()) return;
      setUnfound("We could not reach the server. Check your connection and try again.");
    }
    setFinding(false);
  };
  /** A question tapped on the sheet, handed to the panel that asks. */
  const [asked, setAsked] = useState<{ q: string; tapped: true }>();
  // The reference list is left out, or "arXiv" would be the name every paper uses most.
  const starters = useMemo(
    () => [
      ...WALK,
      ...(text
        ? names(clean(text).body, 6)
            .filter((n) => !/arxiv/i.test(n))
            .slice(0, 2)
        : []
      ).map((n) => `What is ${n}?`),
      "इस पेपर का main idea क्या है?",
    ],
    [text],
  );
  const [q, setQ] = useState(""),
    [list, setList] = useState<{ asked: string; found: Listed[]; waiting: boolean }>(),
    [opened, setOpened] = useState<Listed>(),
    latest = useRef(0);
  useEffect(() => {
    if (!reading || inside) return;
    title.current?.focus({ preventScroll: true });
    title.current?.scrollIntoView({ block: innerWidth < 960 ? "start" : "nearest" });
  }, [reading, inside]);

  const search = async (words: string) => {
    const asked = words.trim(),
      turn = ++latest.current;
    if (!asked) return;
    setProblem("");
    setList({ asked, found: landmarks(asked), waiting: true });
    history.replaceState(null, "", `${location.pathname}?q=${encodeURIComponent(asked)}`);
    try {
      const r = await fetch(`/api/search?q=${encodeURIComponent(asked)}`),
        a: { papers?: Listed[]; problem?: string } = await r.json();
      if (turn !== latest.current) return;
      setList({ asked, found: rank(asked, a.papers ?? []), waiting: false });
      if (a.problem) setProblem(a.problem);
    } catch {
      if (turn === latest.current) {
        setList((l) => l && { ...l, waiting: false });
        setProblem("The search did not get through. Check your connection and try again.");
      }
    }
  };
  // A link can carry a finished setup after the "#", or a search after the "?".
  useEffect(() => {
    const read = () => {
      const all = unpack(location.hash),
        k = all.play;
      if (typeof k === "string" && k in LIVE) {
        setGiven(all);
        setReading(undefined);
        setKind(k as Kind);
        setInside(true);
      }
    };
    read();
    const words = new URLSearchParams(location.search).get("q")?.slice(0, 200);
    if (words) {
      setQ(words);
      search(words);
    }
    // The paper that was open before a reload comes back, read again from its kept words.
    else if (!location.hash)
      try {
        const was: { pages: string[]; name: string; opened?: Listed } | null = JSON.parse(sessionStorage.getItem(KEPT) ?? "null");
        if (was) {
          setOpened(was.opened);
          load(was.pages, was.name);
        }
      } catch {
        /* Nothing was kept, or it cannot be read. */
      }
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  /** Everything taken from the paper that was open, so none of it is ever shown under the next one's title. */
  const clear = () => {
    setReading(undefined);
    setSheet(undefined);
    setText(undefined);
    setPoints(undefined);
    setFinding(false);
    setUnfound("");
    setRefs([]);
    setAsked(undefined);
    setPdf((old) => {
      if (old) URL.revokeObjectURL(old);
      return "";
    });
  };
  const show = (r: Reading) => {
    setGiven(undefined);
    setKind(r.kind);
    setReading(r);
  };
  const load = (pages: string[], name: string) => {
    setSheet(study(pages));
    setText(pages);
    show(readPaper(pages, name));
    // The list of papers on the globe is large, so it is fetched only now.
    import("../data/map.json")
      .then((m) =>
        setRefs(cited(pages, (m.default as unknown as { papers: { id: string; short: string; title: string; year: number }[] }).papers)),
      )
      .catch(() => {});
  };
  const ask = (q: string) => {
    setAsked({ q, tapped: true });
    document
      .querySelector(".own .ask")
      ?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };
  const close = () => {
    clear();
    setKind(undefined);
    setOpened(undefined);
    try {
      sessionStorage.removeItem(KEPT);
    } catch {}
  };
  const open = async (file?: File, name?: string, listed?: Listed) => {
    if (!file) return;
    setProblem("");
    clear();
    setBusy("Opening the paper…");
    try {
      const { pages, title } = await words(file, setBusy),
        called = name ?? title ?? file.name.replace(/\.pdf$/i, "");
      setPdf(URL.createObjectURL(file));
      load(pages, called);
      count("own_paper_opened");
      // A reload brings this paper back, not the search it was found by.
      history.replaceState(null, "", location.pathname);
      // ponytail: a browser keeps about five million characters here and a very long paper may not fit. Then it is simply not kept.
      try {
        sessionStorage.setItem(KEPT, JSON.stringify({ pages, name: called, opened: listed }));
      } catch {
        /* It is not kept, and a reload loses it as before. */
      }
    } catch (e) {
      console.info("Could not read the PDF:", e);
      setProblem(
        (e as Error).constructor === Error
          ? (e as Error).message
          : "Something in this PDF stopped us from reading it. Try another copy of the paper.",
      );
    }
    setBusy("");
  };
  const choose = async (l: Listed) => {
    if (busy) return;
    const ready = PLAYS.find((p) => p.arxiv === l.id.replace(/v\d+$/, ""));
    if (ready) {
      location.href = `/play/${ready.slug}`;
      return;
    }
    setOpened(l);
    setProblem("");
    clear();
    setBusy("Getting the paper from arXiv…");
    try {
      await open(await fetchPaper(l.id, setBusy), l.title, l);
    } catch (e) {
      console.info("Could not get the PDF:", e);
      setBusy("");
      // The summary still says what kind of model it is, though not its sizes.
      const r = readPaper([`${l.title}\n${l.about}`], l.title);
      show({ ...r, kind: r.kind ?? l.kind });
      setProblem("arXiv did not send the PDF, so we went by its title and summary only.");
    }
  };
  const own = (file?: File) => {
    if (busy) return;
    setOpened(undefined);
    open(file);
  };
  const drop = {
    onDragOver: (e: DragEvent) => {
      e.preventDefault();
      setOver(true);
    },
    onDragLeave: () => setOver(false),
    onDrop: (e: DragEvent) => {
      e.preventDefault();
      setOver(false);
      own(e.dataTransfer.files[0]);
    },
  };
  const leave = () => {
    setInside(false);
    setGiven(undefined);
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
    if (!reading) setKind(undefined);
  };

  const found = sheet?.ideas ?? [],
    ideas = !reading?.kind
      ? found
      : [
          ...found.filter((i) => i.kind === reading.kind),
          ...(found.some((i) => i.kind === reading.kind)
            ? []
            : [{ kind: reading.kind, times: reading.why?.times ?? 0, page: reading.why?.page ?? 1, quote: reading.why?.quote ?? "" }]),
          ...found.filter((i) => i.kind !== reading.kind),
        ];
  if (inside && kind) return <Play key={JSON.stringify(given ?? kind)} kind={kind} reading={reading} given={given} onLeave={leave} />;
  const papers = list ? list.found : KNOWN.slice(0, 12);
  /** The sheet as a plain text file, made on this device. */
  const save = () => {
    if (!sheet) return;
    const name = opened?.title ?? reading?.title ?? "Paper",
      part = (title: string, lines: string[]) => (lines.length ? [`## ${title}`, ...lines, ""] : []);
    const text = [
      `# ${name}`,
      "",
      "A study sheet made by Paper Playground with fixed rules, not AI. Check each quote against the paper.",
      "",
      ...part("In its own words", sheet.abstract ? [sheet.abstract] : []),
      ...part(
        "Its ideas",
        sheet.ideas.map((i) => `- ${KIND_NAMES[i.kind]}, named ${i.times} times. Page ${i.page}: "${i.quote}"`),
      ),
      ...part(
        "Words to know first",
        sheet.terms.map((t) => `- ${t.term}: ${t.plain}`),
      ),
      ...part(
        "How it is laid out",
        sheet.outline.map((o) => `${o.n}. ${o.name} (page ${o.page})`),
      ),
      ...part(
        "Its figures and tables",
        sheet.figures.map((f) => `- ${f.name}, page ${f.page}: ${f.text}`),
      ),
      ...part(
        "Papers it builds on",
        refs.map((r) => `- ${r.short}, ${r.year}`),
      ),
    ].join("\n");
    const a = document.createElement("a"),
      url = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
    a.href = url;
    a.download = `${
      name
        .replace(/[^\w ]+/g, "")
        .trim()
        .slice(0, 60) || "paper"
    } study sheet.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="own" {...drop}>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar here="/your-paper" />
      <main id="main">
        <section>
          <h1>Bring a paper. Study it, then play with it.</h1>
          <p className="lead">
            Search for any AI or systems paper, or upload your own. We pull out its summary, its sections and its key words, and open a
            small working model of what it describes.
          </p>
          <form
            className="find"
            role="search"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              search(q);
            }}
          >
            <input
              type="search"
              name="q"
              required
              value={q}
              maxLength={200}
              aria-label="Search for a paper"
              placeholder="BERT, graph networks, 1706.03762…"
              autoComplete="off"
              enterKeyHint="search"
              onChange={(e) => setQ(e.target.value)}
            />
            <button className="button">Search</button>
          </form>
          <label className="drop" data-over={over || undefined} data-busy={!!busy || undefined}>
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={!!busy}
              onChange={(e) => {
                own(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <b>{busy && !opened ? busy : "Or upload your own paper (PDF)"}</b>
            <span>{busy && !opened ? "This takes a few seconds." : "It is read on this device"}</span>
          </label>
          <p role="alert" className="problem">
            {problem}
          </p>
          <div className="papers" data-short={!list || undefined}>
            <h2 aria-live="polite">
              {!list
                ? "Well-known papers"
                : list.waiting
                  ? "Searching arXiv…"
                  : !list.found.length && problem
                    ? "The search did not finish"
                    : list.found.length
                      ? `Papers for “${list.asked}”`
                      : `No papers found for “${list.asked}”`}
            </h2>
            {list && !list.waiting && !list.found.length && !problem && <p>Try fewer words, or the exact title.</p>}
            <ul className="plays">
              {(list || wide ? papers : papers.slice(0, 4)).map((l) => (
                <li key={l.id} aria-current={opened?.id === l.id || undefined}>
                  <button disabled={!!busy} onClick={() => choose(l)}>
                    <b>{l.title}</b>
                    <span>
                      {l.authors}, {l.year}
                      {l.kind ? `. ${KIND_NAMES[l.kind]}` : ""}
                    </span>
                    <i>{busy && opened?.id === l.id ? "Opening…" : "Open"}</i>
                  </button>
                </li>
              ))}
            </ul>
            {!list && papers.length > 4 && (
              <button className="link" aria-expanded={wide} onClick={() => setWide(!wide)}>
                {wide ? "Show fewer" : `Show all ${papers.length} well-known papers`}
              </button>
            )}
            {list && !list.waiting && (
              <button
                className="link"
                onClick={() => {
                  latest.current++;
                  setList(undefined);
                  setQ("");
                  setProblem("");
                  history.replaceState(null, "", location.pathname);
                }}
              >
                Clear the search
              </button>
            )}
          </div>
          <p className="aside">
            Searches go through our server to arXiv, which finds the papers. Papers open straight from arXiv on your device. arXiv does not
            run or endorse this site.
          </p>
        </section>
        {!reading && !(busy && opened) && (
          <section>
            <h2>Or start with a model</h2>
            <Rack
              tiles={MODELS}
              first={6}
              noun="models"
              onPick={(k) => {
                setGiven(undefined);
                setKind(k as Kind);
                setInside(true);
              }}
            />
            <p className="aside">
              All {Object.keys(LIVE).length} run on your device while you watch. The networks learn in front of you. The systems, the agent
              and the memory network follow fixed rules.
            </p>
          </section>
        )}
        {busy && opened && (
          <section className="found" aria-live="polite">
            <h2>{opened.title}</h2>
            <p className="lead">{busy}</p>
          </section>
        )}
        {reading && (
          <section className="found digest">
            <h2 ref={title} tabIndex={-1}>
              {opened?.title ?? reading.title}
            </h2>
            <p className="aside">
              {opened && (
                <>
                  {opened.authors}, {opened.year}.{" "}
                </>
              )}
              {sheet
                ? `We read ${sheet.pages === 1 ? "one page" : `${sheet.pages} pages`} on this device with fixed rules, not AI, so check each quote against the paper. `
                : ""}
              {opened ? (
                <a href={`https://arxiv.org/abs/${opened.id}`}>Read it on arXiv</a>
              ) : (
                pdf && (
                  <a href={pdf} target="_blank" rel="noreferrer">
                    Open your PDF
                  </a>
                )
              )}
            </p>
            {sheet?.abstract && (
              <div>
                <h3>In its own words</h3>
                <blockquote>
                  {sheet.abstract}
                  <cite>The paper&apos;s abstract</cite>
                </blockquote>
              </div>
            )}
            {text && <Ask key={pdf || reading.title} pages={text} asked={asked} starters={starters} />}
            {text && (
              <div>
                <h3>Explain it back</h3>
                {points ? (
                  <Back
                    key={pdf || reading.title}
                    paper="own"
                    own={opened?.title ?? reading.title}
                    steps={points.map((p) => ({ id: p.name, name: p.name, say: p.quotes.map((q) => q.text).join(" "), quotes: p.quotes }))}
                  />
                ) : (
                  <>
                    <p>
                      The best test of having read a paper is saying it back. We find the sentences where this paper states its problem, its
                      idea, how it works, its result and its limits. Then you say the paper in your own words, in any of eleven languages,
                      and see which of those you covered.
                    </p>
                    <div className="go">
                      <button className="button quiet" disabled={finding} onClick={find}>
                        {finding ? "Finding its main points…" : "Find its main points"}
                      </button>
                    </div>
                    <p role="alert" className="problem">
                      {unfound}
                    </p>
                  </>
                )}
              </div>
            )}
            <div>
              <h3>{ideas.length ? "Play with its ideas" : "We couldn't tell what kind of model this is"}</h3>
              {ideas.length ? (
                <ul className="plays">
                  {ideas.map((i) => (
                    <li key={i.kind}>
                      <button
                        onClick={() => {
                          setKind(i.kind);
                          setInside(true);
                        }}
                      >
                        <b>{KIND_NAMES[i.kind]}</b>
                        <span>
                          {i.times > 1 ? `Named ${i.times} times` : "Named"}
                          {i.quote
                            ? `, as on page ${i.page}: “${i.quote.length > 150 ? `${i.quote.slice(0, i.quote.lastIndexOf(" ", 150))}…` : i.quote}”`
                            : ""}
                        </span>
                        <i>Open</i>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>It may not be about one of the kinds of model we know. If you know which one fits, pick it here.</p>
              )}
              <label className="pick">
                {ideas.length ? "Or open another kind" : "Kind of model"}
                <select
                  value=""
                  onChange={(e) => {
                    setKind(e.target.value as Kind);
                    setInside(true);
                  }}
                >
                  <option value="" disabled>
                    Choose one
                  </option>
                  {(Object.keys(KIND_NAMES) as Kind[]).map((k) => (
                    <option key={k} value={k}>
                      {KIND_NAMES[k]}
                    </option>
                  ))}
                </select>
              </label>
              <p className="aside">
                Each opens a small copy of that kind of model, running on your device. It is not your paper&apos;s own model, and our rules
                can pick the wrong kind.
              </p>
            </div>
            {!!sheet?.terms.length && (
              <div>
                <h3>Words to know first</h3>
                <dl className="words">
                  {sheet.terms.map((t) => (
                    <div key={t.term}>
                      <dt>
                        {t.term}
                        <small>used {t.times} times</small>
                      </dt>
                      <dd>
                        {t.plain}
                        {t.kind && (
                          <>
                            {" "}
                            <button
                              className="link"
                              onClick={() => {
                                setKind(t.kind);
                                setInside(true);
                              }}
                            >
                              See it work
                            </button>
                          </>
                        )}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {!!sheet?.outline.length && (
              <div>
                <h3>How it is laid out</h3>
                <p className="aside">Tap a section to ask what it says.</p>
                <ol className="outline">
                  {sheet.outline.map((o) => (
                    <li key={o.n}>
                      <span>{o.n}</span>
                      <b>
                        <button className="link" onClick={() => ask(`What does the section "${o.name}" say?`)}>
                          {o.name}
                        </button>
                      </b>
                      <span>page {o.page}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {!!sheet?.figures.length && (
              <div>
                <h3>Its figures and tables</h3>
                <p className="aside">
                  The first sentence under each one we could read. Tap one to ask what it shows. Open the paper to see them.
                </p>
                <ol className="outline figures">
                  {sheet.figures.map((f) => (
                    <li key={f.name}>
                      <span>{f.name}</span>
                      <b>
                        <button className="link" onClick={() => ask(`What does ${f.name} show?`)}>
                          {f.text}
                        </button>
                      </b>
                      <span>page {f.page}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            {!!refs.length && (
              <div>
                <h3>Papers it builds on</h3>
                <p>
                  {refs.length === 1 ? "One paper in its reference list is" : `${refs.length} papers in its reference list are`} on our
                  globe.
                </p>
                <ul className="cites">
                  {refs.map((r) => (
                    <li key={r.id}>
                      <a href={`/papers#${r.id}`}>{r.short}</a> <span>{r.year}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="go">
              {sheet && (
                <button className="button quiet" onClick={save}>
                  Save this sheet
                </button>
              )}
              <button className="link" onClick={close}>
                Try another paper
              </button>
            </div>
          </section>
        )}
      </main>
      <Foot path="/your-paper" />
    </div>
  );
}
