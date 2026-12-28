"use client";
import { useEffect, useState } from "react";
import { DEEPER_PAPERS, type Way, walked } from "../lib/path";
import { Bar, Foot } from "./Bar";

const COUNT = ["", "one", "two", "three", "four", "five", "six", "seven", "eight"];
export default function Path({ way, years }: { way: Way; years: number[] }) {
  const [done, setDone] = useState<string[]>([]),
    [said, setSaid] = useState<Record<string, number>>({}),
    steps = way.steps,
    n = steps.length;
  useEffect(() => {
    const look = () => setDone(walked());
    look();
    addEventListener("pageshow", look);
    return () => removeEventListener("pageshow", look);
  }, []);
  const mine = steps.filter((s) => done.includes(s.slug)).length,
    next = steps.findIndex((s) => !done.includes(s.slug));
  return (
    <div className="way">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Bar here="/path" />
      <main id="main">
        <div className="way-top">
          <p className="tag">
            <a href="/path">All paths</a>
          </p>
          <h1>{way.title}</h1>
          <p className="lead">{way.lead}</p>
          <p className="tag">
            <a href={`/progress?path=${way.slug}`}>Make this path a plan</a>
          </p>
          <nav aria-label={`The ${COUNT[n]} papers`}>
            <ol style={{ "--n": n } as React.CSSProperties}>
              {steps.map((s) => (
                <li key={s.slug} data-done={done.includes(s.slug) || undefined}>
                  <a href={`#${s.slug}`}>
                    <i aria-hidden="true" />
                    {s.name}
                    {done.includes(s.slug) && <span className="sr">, walked</span>}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          {mine > 0 && (
            <p className="tag" aria-live="polite">
              {next < 0 ? (
                `You have walked all ${COUNT[n]}.`
              ) : (
                <>
                  {mine} of {n} walked. <a href={`#${steps[next].slug}`}>Go on with {steps[next].name}</a>
                </>
              )}
            </p>
          )}
        </div>
        <ol className="way-steps">
          {steps.map((s, i) => {
            const pick = said[s.slug],
              open = pick !== undefined;
            return (
              <li key={s.slug} id={s.slug}>
                <a className="way-shot" href={`/play/${s.slug}?path=${way.slug}`} tabIndex={-1} aria-hidden="true">
                  <img src={`/cards/${s.slug}.webp`} alt="" width={640} height={400} loading={i ? "lazy" : undefined} />
                </a>
                <div className="way-text">
                  <p className="way-name">
                    {s.name}, {years[i]}
                  </p>
                  <h2>{s.asks}</h2>
                  <p>{s.idea}</p>
                  <div className="way-guess" aria-live="polite">
                    <p>
                      <b>{s.guess.say}</b>
                    </p>
                    {open ? (
                      <p>
                        {pick === s.guess.right ? "You guessed right. " : "Surprise. "}
                        {s.guess.then}
                      </p>
                    ) : (
                      <div className="chips">
                        {s.guess.options.map((o, k) => (
                          <button key={o} onClick={() => setSaid({ ...said, [s.slug]: k })}>
                            {o}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="go">
                    <a className={i === Math.max(0, next) ? "button" : "button quiet"} href={`/play/${s.slug}?path=${way.slug}`}>
                      {done.includes(s.slug) ? "Walk inside again" : "Walk inside"}
                    </a>
                    {s.also && <a href={s.also.href}>{s.also.name}</a>}
                    {DEEPER_PAPERS.includes(s.slug) && <a href={`/deeper/${s.slug}`}>Equation and code</a>}
                  </div>
                  {s.left && (
                    <p className="way-left">
                      <b>{way.bridge ?? "Still missing:"}</b> {s.left}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
        <div className="way-end">
          {way.slug === "chatgpt" ? (
            <>
              <h2>And ChatGPT?</h2>
              <p>
                OpenAI calls it <a href="https://openai.com/index/chatgpt/">a sibling of InstructGPT</a>, trained in much the same way. It
                has no paper of its own, so this path stops at the ones anyone can read. BERT and LoRA are not parts of ChatGPT as far as
                anyone outside knows. They are here because they explain two ideas: learning from plain text, and teaching a large model
                something new.
              </p>
            </>
          ) : (
            way.end && (
              <>
                <h2>{way.end.title}</h2>
                <p>
                  {way.end.text}
                  {way.end.also && (
                    <>
                      {" "}
                      <a href={way.end.also.href}>{way.end.also.name}</a>
                    </>
                  )}
                </p>
              </>
            )
          )}
          <p className="tag">
            The order is ours, by idea and not always by date. Every score is one result from a paper, and{" "}
            <a href="/about#sure">small gaps can be chance</a>. Which papers you walked is kept only in your browser.
          </p>
        </div>
      </main>
      <Foot path={`/path/${way.slug}`} />
    </div>
  );
}
