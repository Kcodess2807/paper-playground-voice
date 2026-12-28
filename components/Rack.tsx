"use client";
import { useEffect, useState } from "react";
import { walked } from "../lib/path";

export type Tile = { id: string; href: string; name: string; note: string; img: string; group: string };
/** A catalog that fits on one screen: choose a kind, take a chance, or ask for everything. */
export default function Rack({
  tiles,
  first,
  noun,
  onPick,
}: {
  tiles: Tile[];
  /** How many show before the visitor asks for all. */ first: number;
  /** What the tiles are, in the plural. */ noun: string;
  /** For tiles that open in place. */ onPick?: (id: string) => void;
}) {
  const groups = [...new Set(tiles.map((t) => t.group))],
    [group, setGroup] = useState(""),
    [all, setAll] = useState(false),
    [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    const look = () => setDone(walked());
    look();
    addEventListener("pageshow", look);
    return () => removeEventListener("pageshow", look);
  }, []);
  const mine = tiles.filter((t) => !group || t.group === group),
    shown = all || group ? mine : mine.slice(0, first);
  const go = (t: Tile) => (onPick ? onPick(t.id) : location.assign(t.href));
  // A chance pick prefers what the visitor has not walked yet.
  const lucky = () => {
    const fresh = mine.filter((t) => !done.includes(t.id)),
      pool = fresh.length ? fresh : mine;
    go(pool[Math.floor(Math.random() * pool.length)]);
  };
  return (
    <div className="rack">
      <div className="rack-top">
        <div className="chips" role="group" aria-label={`Which ${noun} to show`}>
          <button aria-pressed={!group} onClick={() => setGroup("")}>
            All <small>{tiles.length}</small>
          </button>
          {groups.map((g) => (
            <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)}>
              {g} <small>{tiles.filter((t) => t.group === g).length}</small>
            </button>
          ))}
        </div>
        <button className="button quiet" onClick={lucky}>
          Surprise me
        </button>
      </div>
      <ul>
        {shown.map((t) => (
          <li key={t.id}>
            <a
              href={t.href}
              onClick={
                onPick &&
                ((e) => {
                  e.preventDefault();
                  onPick(t.id);
                })
              }
            >
              <img src={t.img} alt="" width={640} height={400} loading="lazy" />
              <b>{t.name}</b>
              <span>{t.note}</span>
              {done.includes(t.id) && <em>Walked</em>}
            </a>
          </li>
        ))}
      </ul>
      {!group && tiles.length > first && (
        <button className="button quiet more" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? "Show fewer" : `Show all ${tiles.length} ${noun}`}
        </button>
      )}
    </div>
  );
}
