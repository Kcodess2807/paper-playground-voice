import type { Metadata } from "next";
import { Bar, Foot } from "../../components/Bar";
import { MAIL, MAKER, day, LABELS, REPO, report } from "../../lib/site";
import checked from "../../data/checked.json";

export const metadata: Metadata = {
  title: "How this site works | Paper Playground",
  description: "Where every number comes from, how sure it is, what stays on your device, and how to tell us when we are wrong.",
  alternates: { canonical: "/about" },
};
export default function Page() {
  return (
    <div className="way deeper about">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar here="/about" />
      <main id="main">
        <div className="way-top">
          <h1>How this site works</h1>
          <p className="lead">What you can trust here, what you can&apos;t trust yet, and how to tell us when we are wrong.</p>
        </div>
        <section id="who">
          <h2>Who built this</h2>
          <div>
            <p>
              Paper Playground is designed and built by Arush Karnatak. It started from one wish: to open a paper and see its model work,
              instead of reading about it.
            </p>
            <p>
              <span>Portfolio:</span>{" "}
              <a href={MAKER} data-keep>
                arushk.tech
              </a>
            </p>
            <p>
              <span>Questions, ideas or feedback:</span>{" "}
              <a href={`mailto:${MAIL}`} data-keep>
                {MAIL}
              </a>
            </p>
          </div>
        </section>
        <section id="labels">
          <h2>Where every number comes from</h2>
          <div>
            <p>
              A figure you can change is only useful if you can trust what it tells you. Every value carries one of six labels, and a
              missing result stays missing.
            </p>
            <dl className="named">
              {LABELS.map(([term, text]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
            <p>
              Results from a paper come with the table or figure they stand in, and a page number. Quotes are the paper&apos;s own words.
              Everything else is written by us.
            </p>
          </div>
        </section>
        <section id="sure">
          <h2>How sure is a number?</h2>
          <div>
            <p>
              Many papers give one result for each setting: the model was trained once and scored once. Train the same model again and the
              score moves a little, because training starts from random numbers.
            </p>
            <p>
              So a small gap between two settings may be chance. We show the numbers as the papers give them. When two results are close,
              read them as about the same, not as a winner and a loser.
            </p>
            <p>
              A gap is worth believing when it is large, when it shows up on more than one test, or when the paper says how much its scores
              vary between runs.
            </p>
            <p className="tag">
              Under the results of every playground we say what its paper states about this: how many runs each number rests on, or that it
              does not say. Most papers do not say.
            </p>
          </div>
        </section>
        <section id="checked">
          <h2>Who has checked this</h2>
          <div>
            <p>
              <span>
                Nobody outside yet. A program compares every quote and every number with the paper&apos;s own PDF, on the page we say it
                stands on, and fails if one does not match.
              </span>{" "}
              <span>{`It last passed on all ${checked.papers} papers:`}</span> <time dateTime={checked.on}>{day(checked.on)}</time>.{" "}
              <span>Each paper&apos;s first screen gives its own counts under “How this page was checked”.</span>
            </p>
            <p>The check covers what we quote, not what we explain. The explanations are our own words, and no reviewer has read them.</p>
            <p>
              That is why every page says “not yet checked by a reviewer”. It will stay there until someone who knows the paper has signed
              it off.
            </p>
          </div>
        </section>
        <section id="measured">
          <h2>What we have measured</h2>
          <div>
            <p>
              Before we rely on a part of the site we try it on a small set of examples. We wrote the sets ourselves and they are small, so
              read these as a first look, not as proof.
            </p>
            <dl className="named">
              <div>
                <dt>Quotes and numbers</dt>
                <dd>
                  {checked.papers} of {checked.papers} papers passed the program&apos;s check on {day(checked.on)}.
                </dd>
              </div>
              <div>
                <dt>Marking what you explain back</dt>
                <dd>
                  14 typed explanations of one paper, with the right marks written down by hand first: 112 marks in all. Sarvam 105B on its
                  own got 102 right in one run and 96 in the next, and left one, then two, of the 14 without an answer. Sarvam Prism first,
                  with Sarvam 105B for the steps Prism was unsure of, got 108 and 111. Tried on 26 December 2026.
                </dd>
              </div>
              <div>
                <dt>Hearing a paper&apos;s own names</dt>
                <dd>
                  8 spoken questions holding 14 names such as “IndicBERT” and “chrF++”, said by Bulbul&apos;s voice and not by people.
                  Saaras wrote 2 of the names the paper&apos;s way, and 6 when given the names the paper uses. Dictate, given the same
                  names, wrote 11. Tried on 26 December 2026.
                </dd>
              </div>
              <div>
                <dt>Finding the right page by voice</dt>
                <dd>26 typed commands, each sent three times: 73 of 78 opened the right page. Tried on 25 December 2026.</dd>
              </div>
            </dl>
            <p>
              What nobody has measured yet: whether people learn more here than from reading the paper, and whether a teacher would give the
              same marks. <a href={`${REPO}/blob/master/SARVAM.md`}>Every trial, with its limits</a>
            </p>
          </div>
        </section>
        <section id="device">
          <h2>What stays on your device</h2>
          <div>
            <p>
              A PDF you upload is read in your browser, and the file is never sent to us. The small models, and the translator you can
              break, run on your device too.
            </p>
            <p>
              Asking and talking are the exception. What you say or type, and the text of the paper you are asking about, including one you
              uploaded, go through our server to Sarvam, whose models hear, answer and speak. Our server keeps none of it.
            </p>
            <p>
              A search goes through our server to arXiv, which finds the papers. We count how often each page is opened, how often a
              question is asked, an explanation is marked or a paper of your own is opened, how often a walk is started or finished and
              which paper is walked or saved, and when an answer fails or a browser refuses the microphone. We never count what was said or
              written. Vercel and PostHog do the counting, and PostHog&apos;s servers are in the United States. To tell one visitor from
              another, PostHog keeps a random number in your browser. It sets no cookie. What you search for, and the settings in a link you
              share, are cut off before any count is made.
            </p>
            <p>Which papers you have walked or saved is kept in your own browser, and nowhere else.</p>
            <p>
              Asking is free and needs no account. So that it stays free for everyone, one visitor gets 120 requests a day, about sixty
              questions with their spoken answers. They come back at 5:30 in the morning, India time.
            </p>
          </div>
        </section>
        <section id="corrections">
          <h2>Corrections</h2>
          <div>
            <p>When a reader shows us a mistake and we fix it, the fix is listed here with its date and its page.</p>
            <p className="tag">Nothing is listed yet.</p>
          </div>
        </section>
        <section id="next">
          <h2>What comes next</h2>
          <div>
            <p>In this order. It is a plan, not a promise: when something is done it moves to the list below.</p>
            <ol>
              <li>Someone who knows the paper reads one page, and their name and the date go on it.</li>
              <li>Speakers of the ten languages read the site in their own, starting with two or three.</li>
              <li>A way to report a mistake without an account.</li>
              <li>Paste a paper&apos;s arXiv link and land on what we have for it.</li>
              <li>Ten learners try one paper while we watch where they get stuck.</li>
            </ol>
          </div>
        </section>
        <section id="changes">
          <h2>What changed</h2>
          <div>
            <dl className="named">
              <div>
                <dt>28 December 2026</dt>
                <dd>
                  Save a paper for later. Explain any paper back from its own tab, and see your result at once. Say “next step” inside a
                  model to move on.
                </dd>
              </div>
              <div>
                <dt>27 December 2026</dt>
                <dd>
                  A spoken answer starts sooner. After a question in Hindi the voice began 3.3 to 3.6 seconds after the button was let go,
                  and now begins in 1.6 to 1.9. What you said is shown while your explanation is marked, and the map of papers opens without
                  freezing.
                </dd>
              </div>
              <div>
                <dt>27 December 2026</dt>
                <dd>
                  An explanation can run for a minute. It stopped at 20 seconds before, which was too short for a model with eight steps.
                </dd>
              </div>
              <div>
                <dt>26 December 2026</dt>
                <dd>
                  Explain a paper back at the end of its walk, and see which steps you covered. A progress page and a dated plan, kept in
                  your own browser. Links to the authors&apos; own code. A path through four papers on India&apos;s languages. Dictate hears
                  a question with the paper&apos;s own names. Sarvam Prism and Sarvam 105B mark an explanation together. Every paper says
                  how it was checked.
                </dd>
              </div>
              <div>
                <dt>25 December 2026</dt>
                <dd>
                  Ask a paper out loud and hear the answer from its own sentences, in ten Indian languages. The site&apos;s own text in
                  those ten languages. A walk that reads itself aloud. Talk to the site from any page. Paths grew from 3 to 22. Twelve more
                  papers to walk.
                </dd>
              </div>
            </dl>
          </div>
        </section>
        <section id="report">
          <h2>Tell us when we are wrong</h2>
          <div>
            <p>
              Every page has a link at the bottom, “Report a problem with this page”. It opens a short form, and you need an account to send
              it. Say what is wrong and, if you can, where the paper says otherwise.
            </p>
            <div className="go">
              <a className="button" href={report("/about")}>
                Report a problem
              </a>
            </div>
          </div>
        </section>
      </main>
      <Foot path="/about" />
    </div>
  );
}
