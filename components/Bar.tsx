import type { Level } from "../lib/levels";
import { MAIL, MAKER, report, REQUEST } from "../lib/site";
import { Menu, Pick } from "./Tongue";

const LINKS = [
  ["/papers", "Papers"],
  ["/path", "Paths"],
  ["/progress", "Progress"],
  ["/about", "About"],
];
/** The same way around the site, on every page that is read and not walked. */
export const Bar = ({ here }: { here?: string }) => (
  <header className="bar site">
    <a className="wordmark" href="/">
      Paper Playground
    </a>
    <nav aria-label="Main">
      {LINKS.map(([href, name]) => (
        <a key={href} href={href} aria-current={here === href ? "page" : undefined}>
          {name}
        </a>
      ))}
      <Menu />
      <a className="button" href="/your-paper" aria-current={here === "/your-paper" ? "page" : undefined}>
        Your paper
      </a>
    </nav>
  </header>
);

/** Where to turn when something looks wrong. */
export const Foot = ({ path }: { path: string }) => (
  <footer className="foot">
    <nav aria-label="About this site">
      <a href="/about">How this site works</a>
      <a href="/path">Paths</a>
      <a href="/glossary">Words to know</a>
      <a href="/progress">Your progress</a>
      <a href="/about#device">Privacy</a>
      <a href="/about#corrections">Corrections</a>
      <a href={report(path)}>Report a problem with this page</a>
      <a href={REQUEST}>Ask for a paper</a>
    </nav>
    {/* Each sentence is its own piece, so each can be put into another language whole. */}
    <p>
      {/* One piece, name and all: on its own, "Built by" came out in Marathi with the name on the wrong side of the verb. */}
      <a href={MAKER}>Built by Arush Karnatak</a>. <a href={`mailto:${MAIL}`}>Get in touch</a>.{" "}
      <span>Explained in our own words, and not yet checked by a reviewer. Not affiliated with the papers&apos; authors.</span>
    </p>
    <p>It hears, answers and speaks with Sarvam&apos;s models. Made for the Sarvam Year-End Hackathon, December 2026.</p>
    <Pick />
  </footer>
);

/** Everything we have for one paper, in the order we would take it. */
export const Levels = ({ of, here, title = "More on this paper" }: { of: Level[]; here?: string; title?: string }) =>
  of.length < 2 ? null : (
    <nav className="levels" aria-label={title}>
      <h2>{title}</h2>
      <ol>
        {of.map((l) => (
          <li key={l.href} data-here={l.href === here || undefined}>
            {l.href === here ? <b aria-current="page">{l.name}</b> : <a href={l.href}>{l.name}</a>}
            <span>{l.say}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
