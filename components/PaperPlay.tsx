"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { edges, type Vec } from "../lib/layouts";
import { count, walkedTo } from "../lib/count";
import { build, explains, measured, num, type Pick, type Play, sized, stops, whole } from "../lib/play";
import type { Level } from "../lib/levels";
import { mark, save, saved, onPath } from "../lib/path";
import { day, report } from "../lib/site";
import checked from "../data/checked.json";
import { pack, unpack } from "../lib/share";
import { arxivPages, warm } from "../lib/pdf";
import { Hear } from "./Hear";
import { Quiet } from "./Quiet";
import { Ask } from "./Ask";
import { Back } from "./Back";
import { open } from "./Voice";
import { Levels } from "./Bar";
import { Choose } from "./Bench";
import { useDevice, useRoom } from "./PlayParts";
import type { Tag } from "./Tags";

// The 3D engine is half of this page's code, and nothing that is read needs it. It is asked for as soon as this file runs, and the words no longer wait for it.
const load = () => import("./PaperScene"),
  Scene = dynamic(load, { ssr: false });
if (typeof window !== "undefined") load().catch(() => {});
/** Recorded pictures of a part, side by side in one image. */
const ACROSS = 6;

type Mode = "start" | "walk" | "change" | "ask" | "back";
/** The three pieces of a paper's story, in order. The same words on every paper, so they can be translated. */
const STORY = ["The problem", "The idea", "What happened"];
const GUESSES = ["Higher", "Lower", "The same"];
export default function PaperPlay({ play, more }: { play: Play; /** Everything else we have for this paper. */ more: Level[] }) {
  const card = useRef<HTMLElement>(null),
    room = useRoom(card),
    device = useDevice(),
    [drawn, setDrawn] = useState(false);
  const [mode, setMode] = useState<Mode>("start"),
    [pick, setPick] = useState<Pick>(play.start),
    [at, setAt] = useState(""),
    [near, setNear] = useState(0),
    [copied, setCopied] = useState(""),
    [guessed, setGuessed] = useState<Record<string, string>>({}),
    [sent, setSent] = useState(false);
  const scene = useMemo(() => build(play, pick), [play, pick]),
    trip = stops(play, pick),
    here = trip.indexOf(explains(play, at || trip[0])),
    part = (mode === "walk" || mode === "ask") && at ? whole(play, at) : undefined;
  // Asking needs the paper's own text, which comes from arXiv to this device the first time the tab is opened.
  const paper = useMemo(() => () => arxivPages(play.arxiv!), [play.arxiv]);
  // The paper is fetched once the page has settled, so the first question does not wait for arXiv: asked at once on fast Wi-Fi it waited 2.5 s on 27 December 2026.
  // It is a file of about 2 MB, so a phone that asks to save data, or is on a slow connection, fetches it only when the question panel is opened.
  useEffect(() => (play.arxiv ? warm(play.arxiv, 4000) : undefined), [play.arxiv]);
  // A link can carry a design and a place. Only what this paper offers is let in.
  useEffect(() => {
    const all = unpack(location.hash),
      set = Object.fromEntries(
        play.knobs.flatMap((k) => (k.options.some(([v]) => v === all[k.key]) ? [[k.key, all[k.key] as number]] : [])),
      );
    if (Object.keys(set).length) {
      setPick({ ...play.start, ...set });
      setMode("change");
      setSent(true);
    }
    if (play.parts.some((p) => p.id === all.at)) {
      setAt(all.at as string);
      setMode("walk");
    }
    // Straight to the first step, for the front page's button on a phone.
    if (all.walk === true) {
      setAt(stops(play, play.start)[0]);
      setMode("walk");
    }
    if (all.ask === true && play.arxiv) setMode("ask");
    // A link can also carry a question, which is asked on arrival: the front page has one to try.
    if (typeof all.ask === "string" && all.ask.trim() && play.arxiv) {
      setMode("ask");
      setAsked({ q: all.ask.slice(0, 300) });
    }
    // Straight to explaining the paper back. /explain/<paper> leads here.
    if (all.again === true) setMode("back");
  }, [play]);

  // Part of the path for beginners: walking to the end ticks it off, and leads on to the next paper.
  // A paper can be on several paths. The one the visitor came by is in the address.
  const [by, setBy] = useState<string | null>(null);
  useEffect(() => setBy(new URLSearchParams(location.search).get("path")), []);
  const [keep, setKeep] = useState(false);
  useEffect(() => setKeep(saved().includes(play.slug)), [play.slug]);
  const on = onPath(play.slug, by),
    last = on && on.i === on.path.steps.length - 1,
    deeper = <Levels of={more} here={`/play/${play.slug}`} />;
  const onward = (
    <>
      {on && (
        <p className="onward">
          <a href={last ? `/path/${on.path.slug}` : `/play/${on.path.steps[on.i + 1].slug}?path=${on.path.slug}`}>
            {last ? "Back to the path" : `Next: ${on.path.steps[on.i + 1].asks}`}
          </a>
          <span>
            <a href={`/path/${on.path.slug}`}>{on.path.short}</a>, {on.i + 1} of {on.path.steps.length}
          </span>
        </p>
      )}
      {deeper}
    </>
  );
  useEffect(() => {
    if (mode !== "walk") return;
    walkedTo(play.slug, here, trip.length);
    if (here === trip.length - 1) mark(play.slug);
  }, [mode, here, trip.length, play.slug]);
  const visit = (id: string, copy = 0) => {
    setAt(id);
    setShown(0);
    setOver(-1);
    setNear(copy);
    setMode("walk");
  };
  /** The first screen's buttons go away when they are pressed, so the keyboard carries on from the new heading. */
  const read = () => setTimeout(() => card.current?.querySelector("h1")?.focus({ preventScroll: true }));
  const change = (p: Pick) => {
    setPick(p);
    setMode("change");
    setAt("");
  };
  // Someone talking to the site can go through the walk, set the model and ask the paper. A result they asked for by voice is shown at once, with no guessing first.
  const [asked, setAsked] = useState<{ q: string }>();
  useEffect(() => {
    open.state = () => ({ pick, at: mode === "walk" ? at : "" });
    open.act = (a) => {
      if (a.at) visit(a.at);
      else if (a.pick) {
        change(a.pick);
        setSent(true);
      } else if (a.mode) {
        setMode("change");
        setAt("");
      } else if (a.ask && play.arxiv) {
        setMode("ask");
        setAsked({ q: a.ask });
      }
    };
    return () => {
      open.state = open.act = undefined;
    };
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (mode !== "walk" || e.altKey || e.ctrlKey || e.metaKey || (e.target as HTMLElement).closest?.("input, select, textarea, audio"))
        return;
      const to = trip[here + ({ ArrowRight: 1, ArrowLeft: -1 }[e.key] ?? 0)];
      if (to && to !== trip[here]) {
        e.preventDefault();
        visit(to);
      }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  const share = async () => {
    const now = pack(mode === "walk" ? { ...pick, at } : mode === "back" ? { again: true } : pick);
    history.replaceState(null, "", `${location.pathname}#${now}`);
    // Phones have a proper way to send a link to a friend.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        await navigator.share({ title: play.plain, url: location.href });
        return;
      } catch {
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied("Link copied");
    } catch {
      setCopied("Copy it from the address bar");
    }
    setTimeout(() => setCopied(""), 2600);
  };

  // What the camera looks at: one part and the one that feeds it, or everything. What was walked past is gone, so nothing stands in front.
  const tags = useRef<HTMLDivElement>(null),
    original = play.knobs.every((k) => pick[k.key] === play.start[k.key]),
    [shown, setShown] = useState(0),
    [over, setOver] = useState(-1),
    pin = useMemo<Vec>(() => [0, 0, 0], []);
  const mine = part ? scene.spots.flatMap((s, i) => (s.id === at ? [i] : [])) : [],
    bridge = part?.looks === "bridge",
    now3 = mine.length && !bridge ? mine[Math.min(near, mine.length - 1)] : -1;
  const row = (id: string, copy: number) => (original ? (play.seen?.rows.indexOf(`${id}@${copy}`) ?? -1) : -1);
  const view = useMemo(() => {
    const { spots, layout, faces, owners } = scene,
      floor = Math.min(...spots.map((s) => s.at[1] - s.size[1] / 2)),
      all = edges(layout);
    const cut = (b: readonly number[]) => {
      const to = [0, 1, 2].map((i) => (b[i] + b[i + 3]) / 2) as Vec;
      return { to, size: b.map((v, i) => v - to[i % 3]) as [number, number, number, number, number, number] };
    };
    const lit = (i: number) => (bridge ? explains(play, spots[i].id) === explains(play, at) : i === now3);
    if (now3 < 0)
      return {
        ...cut(all),
        layout: !part
          ? layout
          : {
              blocks: layout.blocks.map((b) => ({ ...b, shade: b.shade * 0.5 })),
              rods: layout.rods.map((r, i) => ({ ...r, shade: lit(owners.rods[i]) ? 1 : r.shade * 0.3 })),
            },
        spots: spots.map((s, i) => ({ ...s, i, on: true })),
        faces: faces.map((f) => ({ ...f, on: true, dim: !!part })),
        floor,
      };
    const me = spots[now3],
      from = me.before === undefined ? undefined : spots[me.before],
      left = me.at[0] - me.size[0] / 2,
      space = from ? 1.15 * Math.max(from.size[2], me.size[2]) + 0.3 : 0;
    const move: Vec = from
      ? [
          left - space - from.size[0] / 2 - from.at[0],
          from.at[1] - from.size[1] / 2 === floor && me.at[1] - me.size[1] / 2 === floor ? 0 : me.at[1] - from.at[1],
          me.at[2] - from.at[2],
        ]
      : [0, 0, 0];
    const kept = (i: number) => i === now3 || i === me.before || (spots[i].step > me.step - 1e-6 && spots[i].at[2] < me.at[2] + 1.5),
      moved = (i: number, v: Vec): Vec => (i === me.before ? [v[0] + move[0], v[1] + move[1], v[2] + move[2]] : v);
    const blocks = layout.blocks.map((b, k) => {
      const i = owners.blocks[k],
        [x, y, z] = moved(i, [b.x, b.y, b.z]);
      return {
        ...b,
        x,
        y,
        z,
        ...(!kept(i) && { w: 0.001, h: 0.001, d: 0.001 }),
        shade: i === now3 ? Math.min(1, b.shade + 0.14) : i === me.before ? b.shade : b.shade * 0.5,
      };
    });
    const rods = layout.rods.map((r, k) => {
      const i = owners.rods[k],
        enters = r.phase![0] < me.step - 1e-6;
      if (i === now3)
        return enters
          ? { ...r, from: moved(me.before!, r.from), shade: me.before !== undefined && part?.window && !r.bend ? 0 : r.shade }
          : r;
      if (i === me.before && !(r.phase![0] < spots[i].step - 1e-6)) return { ...r, from: moved(i, r.from), to: moved(i, r.to) };
      return enters || !kept(i)
        ? { ...r, to: [r.from[0] + 0.001, r.from[1], r.from[2]] as Vec, bend: undefined, shade: 0 }
        : { ...r, shade: r.shade * 0.4 };
    });
    const where = spots.map((s, i) => ({ ...s, i, at: moved(i, s.at), on: kept(i) })),
      pair = [where[now3], ...(from ? [where[me.before!]] : [])],
      end = (k: number, sign: number) => pair.map((s) => s.at[k] + (sign * s.size[k]) / 2);
    const fs = faces.map((f) => {
      const i = spots.findIndex((s) => s.id === f.id && s.copy === f.copy),
        [x, y, z] = moved(i, [f.x, f.y, f.z]);
      return {
        ...f,
        x,
        y,
        z,
        on: kept(i) && (!f.near || i === now3) && (!!f.grain || i === now3 || i === me.before),
        dim: i !== now3 && i !== me.before,
      };
    });
    return {
      ...cut([
        Math.min(...end(0, -1)) - 0.2,
        Math.min(...end(1, -1)),
        Math.max(...end(2, 1)),
        Math.max(...end(0, 1)) + 0.9,
        Math.max(...end(1, 1)) + 0.35,
        Math.min(...end(2, -1)),
      ]),
      layout: { blocks, rods },
      spots: where,
      faces: fs,
      floor,
    };
  }, [scene, now3, bridge, part, at, play]);
  const label = (i: number, more?: string): Tag => {
    const s = view.spots[i],
      p = whole(play, s.id);
    return {
      key: `${i}`,
      name: p.name!,
      more: more ?? sized(p, pick),
      at: p.looks === "bridge" ? s.at : [s.at[0], s.at[1] + (p.looks === "words" ? -s.size[1] : s.size[1]) / 2, s.at[2]],
      below: p.looks === "words",
    };
  };
  const names: Tag[] = [];
  if (now3 >= 0) {
    const me = scene.spots[now3],
      next = scene.spots.findIndex((s) => s.before === now3),
      w = part!.window && num(part!.window, pick);
    names.push({ ...label(now3), strong: true });
    if (me.before !== undefined) names.push(label(me.before));
    if (w && me.before !== undefined)
      names.push({
        key: "window",
        name: `${w} × ${w} window`,
        more: part!.looks === "sheets" ? "one layer at a time" : "through every layer",
        at: pin,
        below: true,
      });
    if (next >= 0) names.push(label(next));
    // The story comes first. A model covered in names is a lot to meet at once, so until the walk starts only the part pointed at is named.
  } else if (mode === "start") {
    /* No names yet. */
  } else if (bridge) names.push(...mine.slice(0, 1).map((i) => ({ ...label(i), strong: true })));
  else
    trip.forEach((id) => {
      const i = scene.spots.findIndex((s) => s.id === id);
      names.push(label(i, ""));
    });
  if (over >= 0 && over < view.spots.length && !names.some((n) => n.key === `${over}`)) names.unshift(label(over));
  const pictures = now3 >= 0 && part ? row(at, scene.spots[now3].copy) : -1;

  const main = play.measures[0],
    base = measured(play, play.start)!,
    now = measured(play, pick),
    design = JSON.stringify(pick),
    changed = play.knobs.some((k) => pick[k.key] !== play.start[k.key]);
  const gap = now ? now.values[main.key] - base.values[main.key] : 0,
    truth = GUESSES[gap > 0 ? 0 : gap < 0 ? 1 : 2],
    asking = changed && now && !sent && guessed[design] === undefined;
  const whys = changed && now && !asking ? play.knobs.filter((k) => k.why && pick[k.key] !== play.start[k.key]) : [];
  const spoken = part ? `${part.name}. ${part.say}` : `${play.plain}. A model in ${scene.spots.length} parts.`;
  const source = (
    <>
      Source: <a href={`${play.url ?? `https://arxiv.org/abs/${play.arxiv}`}`}>{play.title}</a>, {play.authors}, {play.year}.{" "}
      <span>Explained by us, and not yet checked by a reviewer.</span>{" "}
      <span>Every quote and number here was matched to the paper&apos;s own PDF by a program.</span>{" "}
      <a href={report(`/play/${play.slug}`)}>Report a problem</a>
    </>
  );
  // What stands behind the page, counted from the page itself. Each label is the same on every paper, so it can be translated; the numbers sit apart.
  const Checked = (
    <details className="checked">
      <summary>How this page was checked</summary>
      <dl>
        <div>
          <dt>Quotes matched to the paper&apos;s PDF</dt>
          <dd>{play.parts.filter((p) => p.quote).length + play.story.length}</dd>
        </div>
        <div>
          <dt>Results matched to their source PDF</dt>
          <dd>{play.results.length}</dd>
        </div>
        <div>
          <dt>Last checked by the program</dt>
          <dd>
            <time dateTime={checked.on}>{day(checked.on)}</time>
          </dd>
        </div>
        <div>
          <dt>Explanations</dt>
          <dd>Written by us</dd>
        </div>
        <div>
          <dt>Read by an outside reviewer</dt>
          <dd>Not yet</dd>
        </div>
      </dl>
      <a href="/about#checked">What the check covers, and what it does not</a>
    </details>
  );
  const Tabs = (
    <div className="modes" role="group" aria-label="What to do">
      <button aria-pressed={mode === "walk"} onClick={() => visit(at || trip[0])}>
        Look inside
      </button>
      <button
        aria-pressed={mode === "change"}
        onClick={() => {
          setMode("change");
          setAt("");
        }}
      >
        Change it
      </button>
      {play.arxiv && (
        <button
          aria-pressed={mode === "ask"}
          onClick={() => {
            if (mode !== "ask") setAt("");
            setMode("ask");
          }}
        >
          Ask it
        </button>
      )}
      <button
        aria-pressed={mode === "back"}
        onClick={() => {
          setMode("back");
          setAt("");
        }}
      >
        Explain it
      </button>
    </div>
  );
  const Explain = (
    <Back
      paper={play.slug}
      title={play.title}
      steps={trip.map((id) => {
        const p = whole(play, id);
        return { id, name: p.name ?? id, say: p.say ?? "" };
      })}
      onVisit={visit}
    />
  );
  return (
    <main className="walk playing toy" id="main">
      {/* The 3D model takes seconds to build on a slow phone. Its picture is in the page from the start and steps aside when the model has drawn. A browser without 3D keeps the picture. */}
      {!drawn && (
        <img
          className="walk-first"
          src={`/cards/${play.slug}.webp`}
          alt=""
          fetchPriority="high"
          style={room && { left: room.x, top: room.y, width: room.w, height: room.h }}
        />
      )}
      {device &&
        (device.gl ? (
          <Quiet>
            <Scene
              {...{ play, pick, scene, view, at, part, now3, row, shown, names, tags, room, pin, spoken, visit, setOver }}
              still={device.still}
              onDrawn={() => setDrawn(true)}
            />
          </Quiet>
        ) : null)}
      <header className="bar">
        <a className="wordmark" href="/">
          Paper Playground
        </a>
        <nav aria-label="Main">
          <button
            className="share"
            onClick={() => {
              const on = save(play.slug);
              setKeep(on);
              if (on) count("paper_saved", { paper: play.slug });
            }}
          >
            {keep ? "Saved" : "Save"}
          </button>
          <button className="share" onClick={share} aria-live="polite">
            {copied || "Share"}
          </button>
          <a className="button" href="/papers">
            All papers
          </a>
        </nav>
      </header>
      <section className="walk-card play-card" data-mode={mode} ref={card}>
        {mode === "start" && (
          <>
            <h1>{play.plain}</h1>
            <dl className="in-short">
              {play.story.map((s, i) => (
                <div key={STORY[i]}>
                  <dt>{STORY[i]}</dt>
                  <dd>{s.say}</dd>
                </div>
              ))}
            </dl>
            {device?.gl === false && (
              <p className="tag">
                This browser can&apos;t show 3D, so you see a picture of the model. You can still read and change everything.
              </p>
            )}
            <div className="go">
              <button
                className="button"
                onClick={() => {
                  visit(trip[0]);
                  read();
                }}
              >
                Show me how it works
              </button>
              {play.arxiv && (
                <button
                  className="link"
                  onClick={() => {
                    setMode("ask");
                    read();
                  }}
                >
                  Ask it a question
                </button>
              )}
            </div>
            <p className="tag">{source}</p>
            <details className="says">
              <summary>The paper&apos;s own words</summary>
              {play.story.map((s) => (
                <blockquote key={s.quote}>
                  {s.quote}
                  <cite>Page {s.page}</cite>
                </blockquote>
              ))}
            </details>
            <details className="says">
              <summary>More on this paper</summary>
              <div className="go">
                <button className="link" onClick={() => setMode("change")}>
                  Change it
                </button>
                {play.use && <a href={play.use}>Use a real one</a>}
              </div>
              {Checked}
              {deeper}
            </details>
          </>
        )}
        {/* In one place for every mode, so that the pressed tab keeps the keyboard. */}
        {mode !== "start" && Tabs}
        {mode === "walk" && part && (
          <>
            <div aria-live="polite" className="stop">
              <h1 tabIndex={-1}>{part.name}</h1>
              <p>{part.say}</p>
            </div>
            {pictures >= 0 && (
              <div className="seen" role="group" aria-label="Recorded pictures of this part">
                {Array.from({ length: ACROSS }, (_, i) => (
                  <button
                    key={i}
                    aria-pressed={shown === i}
                    aria-label={`Picture ${i + 1}`}
                    onClick={() => setShown(i)}
                    style={{
                      backgroundImage: `url(/seen/${play.slug}.webp)`,
                      backgroundPosition: `${(i / (ACROSS - 1)) * 100}% ${(pictures / Math.max(1, play.seen!.rows.length - 1)) * 100}%`,
                      backgroundSize: `${ACROSS * 100}% ${play.seen!.rows.length * 100}%`,
                    }}
                  />
                ))}
                <p>
                  {play.seen!.note ??
                    (part.looks === "heads"
                      ? "Who looks at whom, in six of its heads. Brighter is more. Tap one."
                      : "What it really made of the picture. Tap one.")}
                </p>
              </div>
            )}
            {part.off && pick[part.off[0]] !== part.off[1] && (
              <button className="button quiet" onClick={() => change({ ...pick, [part.off![0]]: part.off![1] })}>
                Take it out
              </button>
            )}
            <div className="go">
              <button className="link" disabled={here < 1} onClick={() => visit(trip[here - 1])}>
                Back
              </button>
              <button className="button" onClick={() => (here < trip.length - 1 ? visit(trip[here + 1]) : (setMode("change"), setAt("")))}>
                {here < trip.length - 1 ? "Next" : "Now change it"}
              </button>
              <span>
                {here + 1} / {trip.length}
              </span>
            </div>
            <Hear
              paper={play.slug}
              part={explains(play, at)}
              next={here < trip.length - 1 ? explains(play, trip[here + 1]) : undefined}
              onward={here < trip.length - 1 ? () => visit(trip[here + 1]) : undefined}
            />
            {here === trip.length - 1 && Explain}
            {here === trip.length - 1 && onward}
            <details className="says" key={at}>
              <summary>What the paper calls it</summary>
              <p>
                <b>{part.term}</b>
              </p>
              {part.quote && (
                <blockquote>
                  {part.quote}
                  <cite>Page {part.page}</cite>
                </blockquote>
              )}
              {pictures >= 0 && (
                <p>
                  {play.seen!.from}
                  {!play.seen!.note && " We picked six pictures that differ from each other."}
                  {play.parts[0].shows === "cat" && " Photo: Chelsea, by Stefan van der Walt (CC0)."}
                </p>
              )}
              {part.window && <p>Small windows are drawn larger than they are, so you can see them.</p>}
            </details>
          </>
        )}
        {mode === "ask" && (
          <>
            <h1 className="sr" tabIndex={-1}>
              {play.plain}
            </h1>
            {/* An answer names the part of the model it is about, and the model turns to show that part. */}
            <Ask
              pages={paper}
              asked={asked}
              starters={[
                "What problem does this paper solve?",
                `Explain this part: ${whole(play, trip[1] ?? trip[0]).term}`,
                "इस पेपर का main idea क्या है?",
              ]}
              parts={trip.map((id) => whole(play, id).term ?? whole(play, id).name ?? id)}
              onPart={(i) => {
                setAt(i === undefined ? "" : trip[i]);
                setNear(0);
                setShown(0);
              }}
            >
              {part && (
                <p className="shows">
                  The model is now showing <b>{part.name}</b>.{" "}
                  <button className="link" onClick={() => visit(at)}>
                    Read about this part
                  </button>
                </p>
              )}
            </Ask>
          </>
        )}
        {mode === "back" && (
          <>
            <h1 className="sr">{play.plain}</h1>
            {Explain}
            {onward}
          </>
        )}
        {mode === "change" && (
          <>
            <h1 className="sr">{play.plain}</h1>
            <div className="try" aria-live="polite">
              {!changed ? (
                <p>This is the paper&apos;s own design. Pick anything below, and guess what it does first.</p>
              ) : asking ? (
                <>
                  <p>{main.name}: higher or lower than the original?</p>
                  <div className="chips">
                    {GUESSES.map((g) => (
                      <button key={g} onClick={() => setGuessed({ ...guessed, [design]: g })}>
                        {g}
                      </button>
                    ))}
                  </div>
                </>
              ) : now ? (
                <>
                  <p>
                    {guessed[design] && <b>{guessed[design] === truth ? "You guessed right. " : "Surprise. "}</b>}
                    {gap
                      ? `${main.name}: ${+Math.abs(gap).toFixed(2)} ${gap > 0 ? "higher" : "lower"} than the original.`
                      : `${main.name}: exactly the same as the original.`}
                  </p>
                  {whys.map((k) => (
                    <p className="why" key={k.key}>
                      <b>{whys.length > 1 ? k.name : "Why"}.</b> {k.why!.say}
                    </p>
                  ))}
                </>
              ) : (
                <p>
                  <b>No answer here.</b> {play.by ? "The study" : "The paper"} gives no result for this version.
                </p>
              )}
            </div>
            {!asking && (
              <dl className="scores">
                {play.measures.map((m) => {
                  const top = Math.max(...play.results.map((r) => r.values[m.key] ?? 0)),
                    was = base.values[m.key],
                    is = now?.values[m.key];
                  return (
                    <div key={m.key}>
                      <dt>
                        {m.name}
                        <small>{m.unit}</small>
                      </dt>
                      <dd>
                        {now && is === undefined ? <span>not given</span> : <b>{is === undefined ? "?" : is.toLocaleString("en-GB")}</b>}
                        {changed && <span>was {was.toLocaleString("en-GB")}</span>}
                      </dd>
                      <dd className="bar" aria-hidden="true">
                        <u style={{ transform: `scaleX(${(is ?? 0) / top})` }} />
                        <s style={{ left: `${(was / top) * 100}%` }} />
                      </dd>
                    </div>
                  );
                })}
              </dl>
            )}
            {whys.length > 0 && (
              <details className="says">
                <summary>In {play.by ? "the study" : "the paper"}&apos;s words</summary>
                {whys.map((k) => (
                  <blockquote key={k.key}>
                    {k.why!.quote}
                    <cite>
                      {whys.length > 1 && `${k.name}. `}Page {k.why!.page}
                    </cite>
                  </blockquote>
                ))}
              </details>
            )}
            <div className="walk-controls">
              {play.knobs.map((k) => (
                <Choose
                  key={k.key}
                  c={{ key: k.key, name: k.name, hint: k.hint ?? "", options: k.options }}
                  value={pick[k.key]}
                  set={(v) => {
                    setPick({ ...pick, [k.key]: v });
                    setSent(false);
                  }}
                />
              ))}
            </div>
            <div className="go">
              {changed && (
                <button className="link" onClick={() => setPick(play.start)}>
                  Undo all
                </button>
              )}
              {play.use && <a href={play.use}>Use a real one</a>}
              {play.live && <a href={`/your-paper#play=%22${play.live}%22`}>Train a small one yourself</a>}
            </div>
            <p className="tag">
              {play.by ? (
                <>
                  {play.by.note} <a href={`https://arxiv.org/abs/${play.by.arxiv}`}>{play.by.title}</a>, {base.where}.
                </>
              ) : (
                <>
                  <b>From the paper.</b> {(now ?? base).where}, page {(now ?? base).page}.
                </>
              )}{" "}
              {play.sure
                ? `${play.sure.say} (page ${play.sure.page})`
                : `${play.by ? "The study" : "The paper"} gives one number per setting and does not say how many runs it rests on, so a small gap may be chance.`}{" "}
              <a href="/about#sure">How sure is a number?</a>
            </p>
            {onward}
          </>
        )}
      </section>
    </main>
  );
}
