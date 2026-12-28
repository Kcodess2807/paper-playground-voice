import type { Metadata } from "next";
import { Bar, Foot } from "../../components/Bar";
import Walked from "../../components/Walked";
import { GROUPS, PATHS, type Way } from "../../lib/path";

const COUNT = ["", "One paper", "Two papers", "Three papers", "Four papers", "Five papers", "Six papers"];
const PAPERS = new Set(PATHS.flatMap((p) => p.steps.map((s) => s.slug))).size;
export const metadata: Metadata = {
  title: "Paths through the papers | Paper Playground",
  description: `${PATHS.length} short routes through ${PAPERS} papers, each paper with a guess before you walk inside.`,
  alternates: { canonical: "/path" },
};
const strip = (p: Way) => (
  <span className="filmstrip">
    {p.steps.map((s) => (
      <img key={s.slug} src={`/cards/${s.slug}.webp`} alt="" width={640} height={400} loading="lazy" />
    ))}
  </span>
);
// The names of the papers are marked as English, so they stay as they are when the page is shown in another language.
const names = (p: Way) => (
  <>
    {COUNT[p.steps.length]}: <span lang="en">{p.steps.map((s) => s.name).join(", ")}.</span>
  </>
);
export default function Page() {
  const [first, ...rest] = PATHS;
  return (
    <div className="way way-index">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar here="/path" />
      <main id="main">
        <div className="way-top">
          <h1>Paths through the papers</h1>
          <p className="lead">
            <span>{`${PATHS.length} short routes through ${PAPERS} papers. On each one, every paper answers what the one before left open, and each starts with a guess.`}</span>{" "}
            <a href="/progress">See your progress</a>
          </p>
          <nav className="way-jump" aria-label="Kinds of path">
            {GROUPS.map((g) => (
              <a key={g.id} href={`#${g.id}`}>
                {g.name}
                <span>{rest.filter((p) => p.group === g.id).length}</span>
              </a>
            ))}
          </nav>
        </div>
        <div className="way-first">
          <a href={`/path/${first.slug}`}>
            {strip(first)}
            <span className="way-first-text">
              <span className="tag">New here? Start with this one</span>
              <b>{first.title}</b>
              <span>{first.lead}</span>
              <span>{names(first)}</span>
              <i>Start the path</i>
            </span>
          </a>
          <Walked of={first.steps.map((s) => s.slug)} />
        </div>
        {GROUPS.map((g) => (
          <section key={g.id} id={g.id} className="way-group" aria-labelledby={`${g.id}-title`}>
            <div>
              <h2 id={`${g.id}-title`}>{g.name}</h2>
              <p>{g.say}</p>
            </div>
            <ul className="ways-list">
              {rest
                .filter((p) => p.group === g.id)
                .map((p) => (
                  <li key={p.slug}>
                    <a href={`/path/${p.slug}`}>
                      {strip(p)}
                      <b>{p.title.replace(/, in \w+ papers$/, "")}</b>
                      <span>{names(p)}</span>
                    </a>
                    <Walked of={p.steps.map((s) => s.slug)} />
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </main>
      <Foot path="/path" />
    </div>
  );
}
