import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Bar, Foot, Levels } from "../../../components/Bar";
import Copy from "../../../components/Copy";
import { levels } from "../../../lib/levels";
import { DEEPER_PAPERS, onPath } from "../../../lib/path";
import { PLAYS } from "../../../lib/plays";

type Deeper = {
  equation: string;
  say: string;
  origin: string;
  symbols: [string, string][];
  shows: string;
  prints: string;
  later: { say: string; title: string; arxiv: string; year: number; quote: string; page: number }[];
};
type Props = { params: Promise<{ paper: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => DEEPER_PAPERS.map((paper) => ({ paper }));
const find = async ({ params }: Props) => {
  const { paper } = await params,
    file = (name: string) => readFileSync(join(process.cwd(), "papers", paper, name), "utf8");
  const on = onPath(paper)!;
  return {
    on,
    step: on.path.steps[on.i],
    play: PLAYS.find((p) => p.slug === paper)!,
    code: file("deeper.py").trimEnd(),
    deep: JSON.parse(file("deeper.json")) as Deeper,
  };
};
export const generateMetadata = async (p: Props) => {
  const { step } = await find(p);
  return {
    title: `${step.name}, in more depth | Paper Playground`,
    description: `The equation behind ${step.name}, a short program that runs, and what later papers found.`,
    alternates: { canonical: `/deeper/${step.slug}` },
    openGraph: { images: [`/cards/${step.slug}.webp`] },
  };
};

export default async function Page(props: Props) {
  const { on, step, play, code, deep } = await find(props),
    next = on.path.steps[on.i + 1],
    back = `/path/${on.path.slug}`;
  return (
    <div className="way deeper">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar here="/path" />
      <main id="main">
        <div className="way-top">
          <h1>{step.name}, in more depth</h1>
          <p className="lead">For when you have walked through it and want to see the maths and the code.</p>
        </div>
        <section>
          <h2>The equation</h2>
          <div>
            {/* Our own markup, from papers/<slug>/deeper.json. */}
            <div
              className="sum"
              tabIndex={0}
              role="group"
              aria-label="Equation"
              dangerouslySetInnerHTML={{ __html: `<math display="block">${deep.equation}</math>` }}
            />
            <p>{deep.say}</p>
            <dl>
              {deep.symbols.map(([s, means]) => {
                const [head, low] = s.split("_");
                return (
                  <div key={s}>
                    <dt>
                      {head}
                      {low && <sub>{low}</sub>}
                    </dt>
                    <dd>{means}</dd>
                  </div>
                );
              })}
            </dl>
            <p className="tag">{deep.origin}</p>
          </div>
        </section>
        <section>
          <h2>The idea in code</h2>
          <div>
            <pre tabIndex={0} aria-label="Python program">
              <code>{code}</code>
            </pre>
            <Copy text={code} />
            <p>
              <b>It prints</b>
            </p>
            <pre className="prints" tabIndex={0} aria-label="What the program prints">
              <code>{deep.prints}</code>
            </pre>
            <p>{deep.shows}</p>
            <p className="tag">Our own small program, not the paper&apos;s code. It needs only Python and NumPy.</p>
          </div>
        </section>
        <section>
          <h2>What others found</h2>
          <div>
            {deep.later.map((l) => (
              <div className="later-on" key={l.arxiv}>
                <p>{l.say}</p>
                <blockquote>“{l.quote}”</blockquote>
                <p className="tag">
                  <a href={`https://arxiv.org/abs/${l.arxiv}`}>{l.title}</a>, {l.year}, page {l.page}
                </p>
              </div>
            ))}
          </div>
        </section>
        <div className="way-end">
          <div className="go">
            <a className="button" href={next ? `/play/${next.slug}` : back}>
              {next ? `Next: ${next.name}` : "Back to the path"}
            </a>
            {next && <a href={back}>{on.path.short}</a>}
          </div>
          <Levels of={levels(play.arxiv ?? play.slug)} here={`/deeper/${play.slug}`} />
        </div>
      </main>
      <Foot path={`/deeper/${play.slug}`} />
    </div>
  );
}
