import type { Metadata } from "next";
import { Bar, Foot } from "../../components/Bar";
import { type Kind, KIND_NAMES } from "../../lib/read-paper";
import { SPECS } from "../../lib/specs";
import { GLOSSARY } from "../../lib/study";

export const metadata: Metadata = {
  title: "Words to know | Paper Playground",
  description: "The words papers use, each in one plain sentence, with a small working model that shows it.",
  alternates: { canonical: "/glossary" },
};
const model = (k: Kind) => `/your-paper#play=%22${k}%22`;
export default function Page() {
  const words = [...GLOSSARY].sort((a, b) => a[0].localeCompare(b[0])),
    letters = [...new Set(words.map(([t]) => t[0].toUpperCase()))];
  return (
    <div className="way deeper about">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar />
      <main id="main">
        <div className="way-top">
          <h1>Words to know</h1>
          <p className="lead">
            The words papers use, each in one plain sentence. Where we have a small working model that shows it, there is a link.
          </p>
          <nav className="letters" aria-label="Jump to a letter">
            {letters.map((l) => (
              <a key={l} href={`#${l}`}>
                {l}
              </a>
            ))}
          </nav>
        </div>
        <section>
          <h2>In papers</h2>
          <div>
            <dl className="named">
              {words.map(([term, , plain, kind], i) => (
                <div
                  key={term}
                  id={words.findIndex(([t]) => t[0].toUpperCase() === term[0].toUpperCase()) === i ? term[0].toUpperCase() : undefined}
                >
                  <dt>{term}</dt>
                  <dd>
                    {plain}
                    {kind && (
                      <>
                        {" "}
                        <a href={model(kind)}>See it work</a>
                      </>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <section>
          <h2>Our plain words, and the papers&apos; words</h2>
          <div>
            <p>On the working models we use everyday words. This is what a paper would call each of them.</p>
            {(Object.keys(SPECS) as Kind[]).map((k) => (
              <details key={k} className="says">
                <summary>{KIND_NAMES[k]}</summary>
                <p>
                  In papers this is {SPECS[k].known}. <a href={model(k)}>Open the model</a>
                </p>
                <table className="runs">
                  <thead>
                    <tr>
                      <th scope="col">On this site</th>
                      <th scope="col">In papers</th>
                    </tr>
                  </thead>
                  <tbody>
                    {SPECS[k].terms.map(([plain, paper]) => (
                      <tr key={plain}>
                        <td>{plain}</td>
                        <td>{paper}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            ))}
          </div>
        </section>
      </main>
      <Foot path="/glossary" />
    </div>
  );
}
