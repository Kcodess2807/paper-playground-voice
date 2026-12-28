import type { Metadata } from "next";
import { Bar, Foot } from "../../components/Bar";
import Mine from "../../components/Mine";
import { PATHS } from "../../lib/path";
import { PLAYS } from "../../lib/plays";

export const metadata: Metadata = {
  title: "Your progress | Paper Playground",
  description: "The papers you have walked and explained back, kept in your own browser.",
  alternates: { canonical: "/progress" },
  robots: { index: false },
};
// A paper's short name is the one its path uses. A paper on no path keeps its title.
const SHORT = new Map(PATHS.flatMap((p) => p.steps.map((s) => [s.slug, s.name] as const)));
export default function Page() {
  return (
    <div className="way way-index mine">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar here="/progress" />
      <main id="main">
        <div className="way-top">
          <h1>Your progress</h1>
          <p className="lead">
            What you have walked and explained back. It is kept in this browser only. There is no account, and none of it is sent to us.
          </p>
        </div>
        <Mine
          papers={PLAYS.map((p) => ({ slug: p.slug, name: SHORT.get(p.slug) ?? p.title }))}
          ways={PATHS.map((p) => ({
            slug: p.slug,
            name: p.title.replace(/, in \w+ papers$/, ""),
            steps: p.steps.map((s) => ({ slug: s.slug, name: s.name, asks: s.asks })),
          }))}
        />
      </main>
      <Foot path="/progress" />
    </div>
  );
}
