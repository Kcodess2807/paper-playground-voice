"use client";
import { useEffect, useState } from "react";
import { backs, day, days, forget, walked } from "../lib/path";

type Paper = { slug: string; name: string };
type Way = { slug: string; name: string; steps: Paper[] };
const WEEKS = 12;
/** A dashboard of what one visitor has walked and explained back, read from their own browser. Nothing here comes from the server or goes to it. */
export default function Mine({ papers, ways }: { papers: Paper[]; ways: Way[] }) {
  const [done, setDone] = useState<string[]>(), [best, setBest] = useState<Record<string, [number, number]>>({}), [on, setOn] = useState<Record<string, number>>({}), [undo, setUndo] = useState<() => void>();
  const look = () => { setDone(walked()); setBest(backs()); setOn(days()); };
  useEffect(() => { look(); addEventListener("pageshow", look); return () => removeEventListener("pageshow", look); }, []);
  // Drawn only in the browser, where the lists are.
  if (!done) return null;
  // A paper explained back was walked to its end, whatever the other list says.
  const mine = papers.filter((p) => done.includes(p.slug) || best[p.slug]), tried = mine.filter((p) => best[p.slug]);
  const got = tried.reduce((n, p) => n + best[p.slug][0], 0), of = tried.reduce((n, p) => n + best[p.slug][1], 0);
  const paths = ways.map((w) => ({ w, n: w.steps.filter((s) => done.includes(s.slug)).length, next: w.steps.find((s) => !done.includes(s.slug)) })).filter((x) => x.n);
  const open = paths.find((x) => x.next), finished = paths.filter((x) => !x.next).length;
  // One paper sits on several paths, so a few walks start many of them. Only the ones furthest along are listed.
  const far = [...paths].sort((a, b) => b.n / b.w.steps.length - a.n / a.w.steps.length).slice(0, 5);
  const start = [
    { ok: mine.length > 0, text: "Walk a paper to its last step", href: "/path" },
    { ok: tried.length > 0, text: "Explain a paper back in your own words", href: `/play/${mine[0]?.slug ?? "attention-is-all-you-need"}` },
    { ok: finished > 0, text: "Finish a path", href: open ? `/play/${open.next!.slug}` : "/path" },
  ];
  // Twelve weeks, a square a day, Monday at the top. Days still to come are left empty.
  const now = new Date(), first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - 7 * (WEEKS - 1)), today = day(now);
  const grid = Array.from({ length: WEEKS * 7 }, (_, i) => day(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)));
  return (
    <>
      {undo && <p role="status">Your progress was cleared. <button className="link" onClick={() => { undo(); setUndo(undefined); look(); }}>Undo</button></p>}
      <div className="mine-grid">
        <div>
          <section className="tile" aria-labelledby="mine-now">
            <h2 className="tag" id="mine-now">Where you are</h2>
            {open ? <><p className="mine-head">{open.w.name}</p><p><span>Next</span>: <span lang="en">{open.next!.name}</span></p></>
              : mine.length ? <><p className="mine-head">You finished every path you started</p><p>There are more, and each starts with a guess.</p></>
              : <><p className="mine-head">No paper walked yet</p><p>Walk a paper to its last step and it is counted here.</p></>}
            <a className="button" href={open ? `/play/${open.next!.slug}` : "/path"}>{open ? "Carry on" : mine.length ? "Choose another path" : "Choose a path"}</a>
          </section>
          {start.some((s) => !s.ok) && (
            <section className="tile" aria-labelledby="mine-start">
              <h2 className="tag" id="mine-start">Getting started <span data-keep>{start.filter((s) => s.ok).length} / {start.length}</span></h2>
              <ul className="mine-start">{start.map((s) => <li key={s.text} data-ok={s.ok}>{s.ok ? <><span>{s.text}</span><span className="sr"> (done)</span></> : <a href={s.href}>{s.text}</a>}</li>)}</ul>
            </section>)}
          <section className="tile" aria-labelledby="mine-papers">
            <h2 className="tag" id="mine-papers">Papers you walked</h2>
            {mine.length ? <ul className="mine-list">{mine.map((p) => (
              <li key={p.slug}><a href={`/play/${p.slug}`}><b lang="en">{p.name}</b><span>{best[p.slug] ? "Explained back" : "Not explained back yet"}</span></a>{best[p.slug] && <span className="tag" data-keep>{best[p.slug][0]} / {best[p.slug][1]}</span>}</li>))}</ul>
              : <p>Papers you walk to the last step show up here.</p>}
          </section>
        </div>
        <div>
          <section className="tile" aria-labelledby="mine-sum">
            <h2 className="tag" id="mine-sum">So far</h2>
            <dl className="mine-sum">
              <div><dd data-keep>{mine.length} / {papers.length}</dd><dt>Papers walked</dt></div>
              <div><dd data-keep>{got} / {of}</dd><dt>Steps explained back</dt></div>
              <div><dd data-keep>{finished} / {ways.length}</dd><dt>Paths finished</dt></div>
            </dl>
          </section>
          <section className="tile" aria-labelledby="mine-paths">
            <h2 className="tag" id="mine-paths">Your paths</h2>
            {far.length ? <ul className="mine-paths">{far.map(({ w, n }) => (
              <li key={w.slug}><a href={`/path/${w.slug}`}>{w.name}</a><span className="tag" data-keep>{n} / {w.steps.length}</span><i style={{ "--share": n / w.steps.length } as React.CSSProperties} /></li>))}</ul>
              : <p>Paths you start show up here.</p>}
            <a href="/path">All paths</a>
          </section>
          <section className="tile" aria-labelledby="mine-days">
            <h2 className="tag" id="mine-days">Activity</h2>
            <p>Days you studied here: <b data-keep>{grid.filter((d) => on[d]).length}</b></p>
            <div className="mine-days" aria-hidden>{grid.map((d) => <span key={d} data-n={d > today ? "" : Math.min(on[d] ?? 0, 2)} />)}</div>
            <p className="tag">The last twelve weeks, a square a day. Days are counted from 26 December 2026.</p>
          </section>
        </div>
      </div>
      {(mine.length > 0 || Object.keys(on).length > 0) && <p className="tag"><button className="link" onClick={() => { const back = forget(); setUndo(() => back); look(); }}>Clear my progress</button></p>}
    </>
  );
}
