import { Bar, Foot } from "../../components/Bar";
import Globe, { type Playable } from "../../components/Globe";
import Rack, { type Tile } from "../../components/Rack";
import map from "../../data/map.json";
import { PATHS } from "../../lib/path";
import { PLAYS } from "../../lib/plays";
import { STUDIES } from "../../lib/studies";

export const metadata = {
  title: "How papers connect | Paper Playground",
  description: "A globe of AI and systems papers. See which refers to which, then step inside them in 3D.",
};
const DOES: Record<string, string> = {
  "deep-residual-learning": "Take the shortcuts out of a deep network, and see how many more photos it gets wrong.",
  "attention-is-all-you-need": "Change the heads and layers of a translator, and see its score.",
  "graph-networks": "Choose which parts of a molecule talk to each other, across 864 trained designs.",
  react: "Follow five real runs of an AI that searches Wikipedia, and guess which one gets stuck.",
  "proximal-policy-optimization": "Watch eight beginners learn to balance a pole, with and without the paper's safety limit.",
};
const playable: Playable = Object.fromEntries([
  ...STUDIES.map((s) => [/arxiv\.org\/abs\/([\d.]+)/.exec(s.url)?.[1] ?? s.slug, { href: `/papers/${s.slug}`, name: s.plain }]),
  ...PLAYS.map((p) => [p.arxiv ?? p.slug, { href: `/play/${p.slug}`, name: p.plain, about: p.hook, card: `/cards/${p.slug}.webp` }]),
]);
/** Each playground with its topic on the globe, and how many papers there refer to it. */
const spots = map.papers as unknown as { id: string; topic: number }[],
  fans = (i: number) => (map.links as unknown as [number, number][]).filter((l) => l[1] === i).length;
const tiles: Tile[] = PLAYS.map((p) => {
  const i = spots.findIndex((q) => q.id === (p.arxiv ?? p.slug));
  return {
    id: p.slug,
    href: `/play/${p.slug}`,
    name: p.plain,
    note: `${p.title.length > 62 ? p.title.split(":")[0] : p.title}, ${p.year}`,
    img: `/cards/${p.slug}.webp`,
    group: i < 0 ? "Other" : map.topics[spots[i].topic].name,
    fans: i < 0 ? 0 : fans(i),
  };
})
  .sort((a, b) => b.fans - a.fans)
  .map(({ fans: _, ...t }) => t);
export default function Page() {
  return (
    <div className="atlas-page">
      <a className="skip" href="#playgrounds">
        Skip to the playgrounds
      </a>
      <Bar here="/papers" />
      <main id="main">
        <Globe playable={playable} />
        <section className="gallery" id="playgrounds" aria-labelledby="shelf-title">
          <h2 id="shelf-title">Papers you can walk inside</h2>
          <p className="tag">The most referred to come first. Pick a topic, or take a chance.</p>
          <Rack tiles={tiles} first={10} noun="papers" />
        </section>
        <section className="gallery also" aria-labelledby="also-title">
          <h2 id="also-title">More ways in</h2>
          <ul>
            {PATHS.slice(0, 3).map((p) => (
              <li key={p.slug}>
                <a href={`/path/${p.slug}`}>
                  <b>{p.title}</b>
                  <span>
                    <span lang="en">{p.steps.map((x) => x.name).join(", ")}.</span> A guess before each.
                  </span>
                </a>
              </li>
            ))}
            <li>
              <a href="/path">
                <b>All {PATHS.length} paths</b>
                <span>Short routes through the papers, sorted by what they are about.</span>
              </a>
            </li>
            <li>
              <a href="/try/translator">
                <b>Break a real translator</b>
                <span>Type a sentence and switch off its 144 heads. It runs on your device.</span>
              </a>
            </li>
            {STUDIES.map((s) => (
              <li key={s.slug}>
                <a href={`/papers/${s.slug}`}>
                  <b>{s.plain}</b>
                  <span>{DOES[s.slug]}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Foot path="/papers" />
    </div>
  );
}
