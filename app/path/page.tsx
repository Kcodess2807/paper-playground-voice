import type { Metadata } from "next";
import { Bar, Foot } from "../../components/Bar";
import Walked from "../../components/Walked";
import { PATHS } from "../../lib/path";

export const metadata: Metadata = { title: "Paths through the papers | Paper Playground", description: "A few papers in an order that makes sense, each with a guess before you walk inside.", alternates: { canonical: "/path" } };
export default function Page() {
  return (
    <div className="way">
      <a className="skip" href="#main">Skip to content</a>
      <Bar here="/path" />
      <main id="main">
        <div className="way-top"><h1>Paths through the papers</h1><p className="lead">A few papers in an order that makes sense. Each one answers what the one before left open, and each starts with a guess.</p></div>
        <ul className="ways-list">{PATHS.map((p) => (
          <li key={p.slug}>
            <a href={`/path/${p.slug}`}><span className="filmstrip">{p.steps.map((s) => <img key={s.slug} src={`/cards/${s.slug}.webp`} alt="" width={640} height={400} loading="lazy" />)}</span><b>{p.title}</b><span>{p.steps.map((s) => s.name).join(", then ")}.</span></a>
            <Walked of={p.steps.map((s) => s.slug)} />
          </li>))}</ul>
      </main>
      <Foot path="/path" />
    </div>
  );
}
