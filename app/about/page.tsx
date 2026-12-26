import type { Metadata } from "next";
import { Bar, Foot } from "../../components/Bar";
import { LABELS, report } from "../../lib/site";

export const metadata: Metadata = { title: "How this site works | Paper Playground", description: "Where every number comes from, how sure it is, what stays on your device, and how to tell us when we are wrong.", alternates: { canonical: "/about" } };
export default function Page() {
  return (
    <div className="way deeper about">
      <a className="skip" href="#main">Skip to content</a>
      <Bar here="/about" />
      <main id="main">
        <div className="way-top"><h1>How this site works</h1><p className="lead">What you can trust here, what you can&apos;t trust yet, and how to tell us when we are wrong.</p></div>
        <section id="who"><h2>Who built this</h2>
          <div>
            <p>Paper Playground is designed and built by Arush Karnatak. It started from one wish: to open a paper and see its model work, instead of reading about it.</p>
          </div>
        </section>
        <section id="labels"><h2>Where every number comes from</h2>
          <div>
            <p>A figure you can change is only useful if you can trust what it tells you. Every value carries one of six labels, and a missing result stays missing.</p>
            <dl className="named">{LABELS.map(([term, text]) => <div key={term}><dt>{term}</dt><dd>{text}</dd></div>)}</dl>
            <p>Results from a paper come with the table or figure they stand in, and a page number. Quotes are the paper&apos;s own words. Everything else is written by us.</p>
          </div>
        </section>
        <section id="sure"><h2>How sure is a number?</h2>
          <div>
            <p>Many papers give one result for each setting: the model was trained once and scored once. Train the same model again and the score moves a little, because training starts from random numbers.</p>
            <p>So a small gap between two settings may be chance. We show the numbers as the papers give them. When two results are close, read them as about the same, not as a winner and a loser.</p>
            <p>A gap is worth believing when it is large, when it shows up on more than one test, or when the paper says how much its scores vary between runs.</p>
            <p className="tag">Under the results of every playground we say what its paper states about this: how many runs each number rests on, or that it does not say. Most papers do not say.</p>
          </div>
        </section>
        <section id="checked"><h2>Who has checked this</h2>
          <div>
            <p>Nobody outside yet. We compare every number with its paper, and our own checks fail if a result does not say where in the paper it stands. The explanations are a different matter: they are our own words, and no reviewer has read them.</p>
            <p>That is why every page says “not yet checked by a reviewer”. It will stay there until someone who knows the paper has signed it off.</p>
          </div>
        </section>
        <section id="device"><h2>What stays on your device</h2>
          <div>
            <p>A PDF you upload is read in your browser, and the file is never sent to us. The small models, and the translator you can break, run on your device too.</p>
            <p>Asking and talking are the exception. What you say or type, and the text of the paper you are asking about, including one you uploaded, go through our server to Sarvam, whose models hear, answer and speak. Our server keeps none of it.</p>
            <p>A search goes through our server to arXiv, which finds the papers. We count how often each page is opened. What you search for, and the settings in a link you share, are cut off before that count is made.</p>
            <p>Which papers you have walked is kept in your own browser, and nowhere else.</p>
          </div>
        </section>
        <section id="corrections"><h2>Corrections</h2>
          <div>
            <p>When a reader shows us a mistake and we fix it, the fix is listed here with its date and its page.</p>
            <p className="tag">Nothing is listed yet.</p>
          </div>
        </section>
        <section id="report"><h2>Tell us when we are wrong</h2>
          <div>
            <p>Every page has a link at the bottom, “Report a problem with this page”. It opens a short form, and you need an account to send it. Say what is wrong and, if you can, where the paper says otherwise.</p>
            <div className="go"><a className="button" href={report("/about")}>Report a problem</a></div>
          </div>
        </section>
      </main>
      <Foot path="/about" />
    </div>
  );
}
