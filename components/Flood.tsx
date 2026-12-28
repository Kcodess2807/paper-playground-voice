"use client";
import { type RefObject, useEffect, useRef, useState } from "react";
import arxiv from "../data/arxiv-monthly.json";
import { PATH } from "../lib/path";
import { TOTAL_PAPERS } from "../lib/formations";
import { PLAYS } from "../lib/plays";

const months = arxiv.months as [string, number][],
  LAST = months.length - 1,
  PEAK = Math.max(...months.map(([, n]) => n));
const sums: number[] = [];
for (const [, n] of months) sums.push((sums.at(-1) ?? 0) + n);
const name = (m: string) => new Date(`${m}-15`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
/** An arXiv number starts with the year and month the paper arrived. */
const MARKS = PATH.map(({ slug, name }) => {
  const id = PLAYS.find((p) => p.slug === slug)!.arxiv!;
  return { slug, name, at: months.findIndex(([m]) => m === `20${id.slice(0, 2)}-${id.slice(2, 4)}`) };
}).sort((a, b) => a.at - b.at);
/** How much of the chart has grown when the page above has moved away. The rest follows the reader's scrolling. */
const OPEN = 0.5;

/** The end of the page: scrolling moves time forward, and every month adds its papers. */
export default function Flood({ on, still, dots, until }: { on: boolean; still: boolean; dots: number; until: RefObject<number> }) {
  const el = useRef<HTMLElement>(null!),
    [at, setAt] = useState(LAST);
  useEffect(() => {
    const move = () => {
      const past = -el.current.getBoundingClientRect().top,
        more = el.current.offsetHeight - 2 * innerHeight;
      const p =
        still || more < 20
          ? 1
          : past < innerHeight
            ? OPEN * Math.max(0, past / innerHeight)
            : OPEN + (1 - OPEN) * Math.min(1, (past - innerHeight) / (more * 0.9));
      until.current = p;
      setAt(Math.round(p * LAST));
    };
    move();
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
    return () => {
      removeEventListener("scroll", move);
      removeEventListener("resize", move);
    };
  }, [still, until]);
  const sum = sums[at];
  return (
    <section ref={el} className="scene flood" id="flood" data-section="flood" data-on={on}>
      <div className="pin stick">
        <div className="flood-copy">
          <p className="label">On arXiv by {name(months[at][0])}</p>
          <h2 aria-label={`${(TOTAL_PAPERS / 1e6).toFixed(2)} million papers`}>
            {sum < 1e6 ? (Math.round(sum / 1000) * 1000).toLocaleString("en-GB") : `${(sum / 1e6).toFixed(2)} million`} papers
          </h2>
          <p>
            Every dot stands for about {Math.round(TOTAL_PAPERS / dots)} papers. Almost all can only be read, not tried. Bring one, and play
            with it.
          </p>
          <div className="ways">
            <a className="button" href="/your-paper">
              Find a paper
            </a>
            <a href="/path/chatgpt">Or start with these six</a>
          </div>
        </div>
        <ul className="marks" aria-label="Six papers you can walk through">
          {MARKS.map((m, k) => (
            <li
              key={m.slug}
              data-here={at >= m.at}
              style={{ left: `${((m.at + 0.5) / months.length) * 100}%`, "--bar": months[m.at][1] / PEAK, "--k": k } as React.CSSProperties}
            >
              <a href={`/play/${m.slug}`}>
                {m.name}
                <small>{months[m.at][0].slice(0, 4)}</small>
              </a>
            </li>
          ))}
        </ul>
        <div className="years" aria-hidden="true">
          {["1995", "2005", "2015", "2025"].map((y) => (
            <span key={y} style={{ left: `${(months.findIndex(([m]) => m === `${y}-01`) / months.length) * 100}%` }}>
              {y}
            </span>
          ))}
        </div>
        <p className="source">
          New papers each month, July 1991 to November 2026. Source: <a href={arxiv.source}>arXiv</a>
        </p>
      </div>
    </section>
  );
}
