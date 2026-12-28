import Balance from "../../../components/Balance";
import { Bar, Foot, Levels } from "../../../components/Bar";
import Bench from "../../../components/Bench";
import Runs from "../../../components/Runs";
import Worked from "../../../components/Worked";
import { levels } from "../../../lib/levels";
import { STUDIES } from "../../../lib/studies";
import { WORKED } from "../../../lib/worked";

type Props = { params: Promise<{ paper: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => STUDIES.map(({ slug }) => ({ paper: slug }));
const find = async ({ params }: Props) => {
  const { paper } = await params;
  return STUDIES.find((s) => s.slug === paper)!;
};
export const generateMetadata = async (p: Props) => {
  const s = await find(p);
  return { title: `${s.plain} | Paper Playground`, description: s.claim, alternates: { canonical: `/papers/${s.slug}` } };
};

const Where = ({ at }: { at: string }) => (at ? <small className="at">{at}</small> : null);
const Claims = ({ of }: { of: [string, string][] }) => (
  <ul className="claims">
    {of.map(([text, at]) => (
      <li key={text}>
        {text} <Where at={at} />
      </li>
    ))}
  </ul>
);

export default async function Page(props: Props) {
  const s = await find(props),
    next = STUDIES[(STUDIES.indexOf(s) + 1) % STUDIES.length];
  return (
    <div className="study">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar here="/papers" />
      <main id="main">
        <header className="study-head">
          <h1>{s.plain}</h1>
          <p className="by">
            <a href={s.url}>{s.title}</a>, {s.authors}, {s.year}
          </p>
        </header>
        {s.slug === "react" ? <Runs /> : s.slug === "proximal-policy-optimization" ? <Balance /> : <Bench slug={s.slug} />}

        <details className="more">
          <summary>
            Read more<span>the idea, the maths and what to believe</span>
          </summary>
          <section className="tale" id="idea">
            <div>
              <h2>The problem</h2>
              {s.stuck.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <div>
              <h2>The idea</h2>
              {s.idea.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </section>
          <section className="sums" id="maths">
            <h2>The maths, one symbol at a time</h2>
            <div>
              <div className="formula" tabIndex={0} role="group" aria-label="The main equation">
                <math display="block">{s.equation}</math>
              </div>
              <p className="reads">{s.reads}</p>
              <dl className="terms">
                {s.symbols.map(([sym, text]) => (
                  <div key={sym}>
                    <dt>{sym}</dt>
                    <dd>{text}</dd>
                  </div>
                ))}
              </dl>
              <Where at={s.equationAt} />
            </div>
            {WORKED[s.slug] && <Worked slug={s.slug} />}
          </section>
          <section className="trust" id="results">
            <h2>What to believe</h2>
            <div>
              <h3>What they found</h3>
              <Claims of={s.found} />
            </div>
            <div>
              <h3>What the authors warn about</h3>
              <Claims of={s.limits} />
            </div>
            <div>
              <h3>What a careful reader would notice</h3>
              <Claims of={s.careful} />
            </div>
          </section>
          <section className="made" id="made">
            <h2>How it was made</h2>
            <dl className="facts">
              {s.made.map(([name, value, at]) => (
                <div key={name}>
                  <dt>{name}</dt>
                  <dd>
                    {value} <Where at={at} />
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="asked" id="check">
            <h2>Could you explain it to a friend?</h2>
            <div className="asks">
              {s.ask.map(([q, a]) => (
                <details key={q}>
                  <summary>{q}</summary>
                  <p>{a}</p>
                </details>
              ))}
            </div>
          </section>
          <section className="onward" id="read">
            <div>
              <h2>Read the paper in this order</h2>
              <ol className="route">
                {s.route.map(([where, why]) => (
                  <li key={where}>
                    <b>{where}</b>
                    <p>{why}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div>
              <h2>What came before and after</h2>
              <ol className="family">
                {[...s.before, { title: s.title, by: `${s.authors}, ${s.year}`, why: "", url: undefined }, ...s.after].map((l) => (
                  <li key={l.title} data-on={!l.url || undefined}>
                    <b>{l.url ? <a href={l.url}>{l.title}</a> : "This paper"}</b>
                    <span>{l.by}</span>
                    {l.why && <p>{l.why}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </section>
        </details>
        <footer className="study-foot">
          <div className="ways">
            <a className="button" href={`/papers/${next.slug}`}>
              Next: {next.plain}
            </a>
          </div>
          <Levels of={levels(s.cite ?? s.slug)} here={`/papers/${s.slug}`} />
          <p className="at">
            Explained by us in our own words, and not yet checked by a reviewer.
            {s.cite && (
              <>
                {" "}
                To cite the paper, use its <a href={`https://arxiv.org/bibtex/${s.cite}`}>arXiv entry</a>.
              </>
            )}
          </p>
        </footer>
      </main>
      <Foot path={`/papers/${s.slug}`} />
    </div>
  );
}
