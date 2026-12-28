"use client";
import { useEffect, useState } from "react";
import {
  type Plan,
  again,
  agains,
  backs,
  calendar,
  day,
  days,
  due,
  forget,
  plan,
  save as unsave,
  saved,
  setPlan,
  walked,
} from "../lib/path";

type Paper = { slug: string; name: string; asks?: string };
const date = (at: Date, long?: boolean) =>
  at.toLocaleDateString("en-GB", long ? { day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short" });
type Way = { slug: string; name: string; steps: Paper[] };
const WEEKS = 12;
/** A dashboard of what one visitor has walked and explained back, read from their own browser. Nothing here comes from the server or goes to it. */
export default function Mine({ papers, ways }: { papers: Paper[]; ways: Way[] }) {
  const [done, setDone] = useState<string[]>(),
    [best, setBest] = useState<Record<string, [number, number]>>({}),
    [on, setOn] = useState<Record<string, number>>({}),
    [undo, setUndo] = useState<() => void>();
  const [made, setMade] = useState<Plan>(),
    [pace, setPace] = useState(2),
    [asked, setAsked] = useState<string | null>(null);
  const [log, setLog] = useState<Record<string, [string, number]>>({});
  const [kept, setKept] = useState<string[]>([]);
  const look = () => {
    setDone(walked());
    setKept(saved());
    setBest(backs());
    setOn(days());
    setMade(plan());
    setLog(agains());
  };
  useEffect(() => {
    setAsked(new URLSearchParams(location.search).get("path"));
    look();
    addEventListener("pageshow", look);
    return () => removeEventListener("pageshow", look);
  }, []);
  // Drawn only in the browser, where the lists are.
  if (!done) return null;
  // A paper explained back was walked to its end, whatever the other list says.
  const later = kept.flatMap((s) => papers.filter((p) => p.slug === s));
  const mine = papers.filter((p) => done.includes(p.slug) || best[p.slug]),
    tried = mine.filter((p) => best[p.slug]);
  const got = tried.reduce((n, p) => n + best[p.slug][0], 0),
    of = tried.reduce((n, p) => n + best[p.slug][1], 0);
  const paths = ways
    .map((w) => ({ w, n: w.steps.filter((s) => done.includes(s.slug)).length, next: w.steps.find((s) => !done.includes(s.slug)) }))
    .filter((x) => x.n);
  const open = paths.find((x) => x.next),
    finished = paths.filter((x) => !x.next).length;
  // One paper sits on several paths, so a few walks start many of them. Only the ones furthest along are listed.
  const far = [...paths].sort((a, b) => b.n / b.w.steps.length - a.n / a.w.steps.length).slice(0, 5);
  const start = [
    { ok: mine.length > 0, text: "Walk a paper to its last step", href: "/path" },
    {
      ok: tried.length > 0,
      text: "Explain a paper back in your own words",
      href: `/play/${mine[0]?.slug ?? "attention-is-all-you-need"}#again=true`,
    },
    { ok: finished > 0, text: "Finish a path", href: open ? `/play/${open.next!.slug}` : "/path" },
  ];
  // Twelve weeks, a square a day, Monday at the top. Days still to come are left empty.
  const now = new Date(),
    first = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) - 7 * (WEEKS - 1)),
    today = day(now);
  const grid = Array.from({ length: WEEKS * 7 }, (_, i) => day(new Date(first.getFullYear(), first.getMonth(), first.getDate() + i)));
  // The plan: the one they set, or else one offered for the path they came from, the path they are on, or the first with a paper left.
  const way =
    ways.find((w) => w.slug === (made?.path ?? asked)) ??
    open?.w ??
    ways.find((w) => w.steps.some((s) => !done.includes(s.slug))) ??
    ways[0];
  const todo = made ? way.steps.filter((s) => made.todo.includes(s.slug)) : way.steps.filter((s) => !done.includes(s.slug)),
    dates = due(todo.length, made?.pace ?? pace, made?.from ?? today);
  const rows = todo.map((p, i) => ({ ...p, on: dates[i], ok: done.includes(p.slug) })),
    next = rows.find((r) => !r.ok),
    late = rows.some((r) => !r.ok && day(r.on) < today);
  const begin = (each: number) => {
    const p = { path: way.slug, pace: each, from: today, todo: way.steps.filter((s) => !done.includes(s.slug)).map((s) => s.slug) };
    setPlan(p);
    setMade(p);
  };
  const drop = () => {
    setPlan();
    setMade(undefined);
  };
  const save = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          calendar(
            rows.filter((r) => !r.ok).map((r) => ({ slug: r.slug, name: r.name, asks: r.asks ?? "", on: r.on })),
            location.origin,
            way.slug,
          ),
        ],
        { type: "text/calendar" },
      ),
    );
    a.download = "paper-playground-plan.ics";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  // Papers explained back, soonest first, and the ones whose day has come.
  const turns = papers.flatMap((p) => (log[p.slug] ? [{ ...p, on: again(log[p.slug]) }] : [])).sort((a, b) => +a.on - +b.on),
    ready = turns.filter((t) => day(t.on) <= today);
  const planTile = (
    <section className="tile" aria-labelledby="mine-plan">
      <h2 className="tag" id="mine-plan">
        Your plan
      </h2>
      <p className="mine-head">{way.name}</p>
      {made ? (
        next ? (
          <>
            {!late && (
              <p>
                <span>Finish by</span> <b data-keep>{date(rows[rows.length - 1].on, true)}</b>
              </p>
            )}
            <ul className="mine-start mine-plan">
              {rows.map((r) => (
                <li key={r.slug} data-ok={r.ok}>
                  <a href={`/play/${r.slug}?path=${way.slug}`} lang="en">
                    {r.name}
                  </a>
                  {r.ok && <span className="sr"> (done)</span>}
                  <span className="tag" data-keep>
                    {date(r.on)}
                  </span>
                </li>
              ))}
            </ul>
            {late && (
              <p>
                Some dates have passed.{" "}
                <button className="link" onClick={() => begin(made.pace)}>
                  Start the dates again from today
                </button>
              </p>
            )}
            <a className="button" href={`/play/${next.slug}?path=${way.slug}`}>
              Carry on
            </a>
            <p className="mine-more">
              <button className="link" onClick={save}>
                Add to my calendar
              </button>
              <button className="link" onClick={drop}>
                Change the plan
              </button>
            </p>
          </>
        ) : (
          <>
            <p>Plan finished. You walked every paper on it.</p>
            <button className="button" onClick={drop}>
              Make another plan
            </button>
          </>
        )
      ) : todo.length ? (
        <>
          <p>Choose how many papers a week. Each paper gets a date, and you can put the dates in your calendar.</p>
          <fieldset className="mine-pace">
            <legend>Papers a week</legend>
            {[1, 2, 3].map((n) => (
              <label key={n}>
                <input type="radio" name="pace" checked={pace === n} onChange={() => setPace(n)} />
                <span data-keep>{n}</span>
              </label>
            ))}
          </fieldset>
          <p>
            <span>Finish by</span> <b data-keep>{date(dates[dates.length - 1], true)}</b>
          </p>
          <button className="button" onClick={() => begin(pace)}>
            Start the plan
          </button>
          <a href="/path">Plan another path</a>
        </>
      ) : (
        <>
          <p>You walked every paper on this path.</p>
          <a className="button" href="/path">
            Plan another path
          </a>
        </>
      )}
    </section>
  );
  return (
    <>
      {undo && (
        <p role="status">
          Your progress was cleared.{" "}
          <button
            className="link"
            onClick={() => {
              undo();
              setUndo(undefined);
              look();
            }}
          >
            Undo
          </button>
        </p>
      )}
      <div className="mine-grid">
        <div>
          {/* Someone who came to plan a path sees the plan first. */}
          {(made || asked) && planTile}
          {!(made && next) && (
            <section className="tile" aria-labelledby="mine-now">
              <h2 className="tag" id="mine-now">
                Where you are
              </h2>
              {open ? (
                <>
                  <p className="mine-head">{open.w.name}</p>
                  <p>
                    <span>Next</span>: <span lang="en">{open.next!.name}</span>
                  </p>
                </>
              ) : mine.length ? (
                <>
                  <p className="mine-head">You finished every path you started</p>
                  <p>There are more, and each starts with a guess.</p>
                </>
              ) : (
                <>
                  <p className="mine-head">No paper walked yet</p>
                  <p>Walk a paper to its last step and it is counted here.</p>
                </>
              )}
              <a className="button" href={open ? `/play/${open.next!.slug}` : "/path"}>
                {open ? "Carry on" : mine.length ? "Choose another path" : "Choose a path"}
              </a>
            </section>
          )}
          <section className="tile" aria-labelledby="mine-saved">
            <h2 className="tag" id="mine-saved">
              Saved for later
            </h2>
            {later.length ? (
              <ul className="mine-list">
                {later.map((p) => (
                  <li key={p.slug}>
                    <a href={`/play/${p.slug}`}>
                      <b lang="en">{p.name}</b>
                      <span>{done.includes(p.slug) || best[p.slug] ? "Walked" : "Not walked yet"}</span>
                    </a>
                    <button
                      className="link"
                      onClick={() => {
                        unsave(p.slug);
                        look();
                      }}
                    >
                      Remove
                      <span className="sr" lang="en" data-keep>
                        {" "}
                        {p.name}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Press Save at the top of any paper and it waits for you here.</p>
            )}
          </section>
          {!made && !asked && planTile}
          {mine.length > 0 && (
            <section className="tile" aria-labelledby="mine-again">
              <h2 className="tag" id="mine-again">
                Say it again
              </h2>
              {ready.length ? (
                <>
                  <p>Ready to explain again from memory. The wait gets longer each time.</p>
                  <ul className="mine-list">
                    {ready.map((p) => (
                      <li key={p.slug}>
                        <a href={`/play/${p.slug}#again=true`}>
                          <b lang="en">{p.name}</b>
                          <span>Explain it again</span>
                        </a>
                        {best[p.slug] && (
                          <span className="tag" data-keep>
                            {best[p.slug][0]} / {best[p.slug][1]}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              ) : turns.length ? (
                <p>
                  <span>Nothing to say again today. Next:</span>{" "}
                  <a href={`/play/${turns[0].slug}#again=true`} lang="en">
                    {turns[0].name}
                  </a>
                  , <b data-keep>{date(turns[0].on)}</b>
                </p>
              ) : (
                <p>Explain a paper back and it comes up here again: after 1 day, then 3, 7, 14 and 30.</p>
              )}
            </section>
          )}
          {start.some((s) => !s.ok) && (
            <section className="tile" aria-labelledby="mine-start">
              <h2 className="tag" id="mine-start">
                Getting started{" "}
                <span data-keep>
                  {start.filter((s) => s.ok).length} / {start.length}
                </span>
              </h2>
              <ul className="mine-start">
                {start.map((s) => (
                  <li key={s.text} data-ok={s.ok}>
                    {s.ok ? (
                      <>
                        <span>{s.text}</span>
                        <span className="sr"> (done)</span>
                      </>
                    ) : (
                      <a href={s.href}>{s.text}</a>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="tile" aria-labelledby="mine-papers">
            <h2 className="tag" id="mine-papers">
              Papers you walked
            </h2>
            {mine.length ? (
              <ul className="mine-list">
                {mine.map((p) => (
                  <li key={p.slug}>
                    <a href={`/play/${p.slug}`}>
                      <b lang="en">{p.name}</b>
                      <span>{best[p.slug] ? "Explained back" : "Not explained back yet"}</span>
                    </a>
                    {best[p.slug] && (
                      <span className="tag" data-keep>
                        {best[p.slug][0]} / {best[p.slug][1]}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p>Papers you walk to the last step show up here.</p>
            )}
          </section>
        </div>
        <div>
          <section className="tile" aria-labelledby="mine-sum">
            <h2 className="tag" id="mine-sum">
              So far
            </h2>
            <dl className="mine-sum">
              <div>
                <dd data-keep>
                  {mine.length} / {papers.length}
                </dd>
                <dt>Papers walked</dt>
              </div>
              <div>
                <dd data-keep>
                  {got} / {of}
                </dd>
                <dt>Steps explained back</dt>
              </div>
              <div>
                <dd data-keep>
                  {finished} / {ways.length}
                </dd>
                <dt>Paths finished</dt>
              </div>
            </dl>
          </section>
          <section className="tile" aria-labelledby="mine-paths">
            <h2 className="tag" id="mine-paths">
              Your paths
            </h2>
            {far.length ? (
              <ul className="mine-paths">
                {far.map(({ w, n }) => (
                  <li key={w.slug}>
                    <a href={`/path/${w.slug}`}>{w.name}</a>
                    <span className="tag" data-keep>
                      {n} / {w.steps.length}
                    </span>
                    <i style={{ "--share": n / w.steps.length } as React.CSSProperties} />
                  </li>
                ))}
              </ul>
            ) : (
              <p>Paths you start show up here.</p>
            )}
            <a href="/path">All paths</a>
          </section>
          <section className="tile" aria-labelledby="mine-days">
            <h2 className="tag" id="mine-days">
              Activity
            </h2>
            <p>
              Days you studied here: <b data-keep>{grid.filter((d) => on[d]).length}</b>
            </p>
            <div className="mine-days" aria-hidden>
              {grid.map((d) => (
                <span key={d} data-n={d > today ? "" : Math.min(on[d] ?? 0, 2)} />
              ))}
            </div>
            <p className="tag">The last twelve weeks, a square a day. Days are counted from 26 December 2026.</p>
          </section>
        </div>
      </div>
      {(mine.length > 0 || later.length > 0 || Object.keys(on).length > 0 || made) && (
        <p className="tag">
          <button
            className="link"
            onClick={() => {
              const back = forget();
              setUndo(() => back);
              look();
            }}
          >
            Clear my progress
          </button>
        </p>
      )}
    </>
  );
}
