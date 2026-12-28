"use client";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Models } from "./Talk";
import { Sound } from "./Sound";
import { count } from "../lib/count";
import { eachLine } from "../lib/lines";
import { boast } from "../lib/share";
import { BACKS as KEY, backs as kept, said as again, studied } from "../lib/path";
import { Heard, NO_MIC, useTalk, Keyed } from "./Talk";

const failed = (why: string | number) => count("answer_failed", { where: "back", why: String(why) });
/** Seconds to explain a whole model in. A question gets 20; eight steps need more. */
const MINUTE = 60;

type Got = { heard: string; got: number[]; of: number; reply: string; language: string; say: string };

/**
 * At the end of a walk, the learner says the model back in their own words and sees which steps they covered. Without a try, it is the list of steps to check oneself against.
 * For a paper the learner brought there are no steps of ours. Then `own` is its title, and each step is a point of the paper with the paper's own sentences.
 */
export function Back({
  paper,
  title,
  steps,
  onVisit,
  own,
}: {
  paper: string;
  /** Its title, for sharing a score. A paper the learner brought has none here: what they read is their own business. */ title?: string;
  steps: { id: string; name: string; say: string; quotes?: { page: number; text: string }[] }[];
  onVisit?: (id: string) => void;
  own?: string;
}) {
  const [busy, setBusy] = useState(false),
    [got, setGot] = useState<Got>(),
    [problem, setProblem] = useState(""),
    [typed, setTyped] = useState(""),
    [best, setBest] = useState<[number, number]>(),
    [silent, setSilent] = useState(false),
    [early, setEarly] = useState<{ heard: string; language: string }>(),
    [soon, setSoon] = useState<{ sure: number[]; open: number[] }>();
  // How long this try waited for each of Sarvam's models, as this browser saw it: to be heard, to be marked, and for the voice to start.
  const [voiced, setVoiced] = useState(false),
    [took, setTook] = useState<{ heard?: number; marked?: number; spoke?: number }>({}),
    since = useRef(0),
    lap = () => {
      const now = performance.now(),
        s = (now - since.current) / 1000;
      since.current = now;
      return s;
    };
  const shown = useRef<HTMLParagraphElement>(null);
  useEffect(() => setBest(own ? undefined : kept()[paper]), [paper, own]);
  // The result is on the page only once the marking is over, so both are waited for.
  useEffect(() => {
    if (got && !busy && !problem)
      shown.current?.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
  }, [got, busy]);
  const send = async (said: Blob | string, more: Blob[] = []) => {
    setProblem("");
    setSilent(false);
    setBusy(true);
    setEarly(undefined);
    setSoon(undefined);
    setTook({});
    setVoiced(typeof said !== "string");
    since.current = performance.now();
    const form = new FormData();
    if (own) {
      form.set("title", own);
      form.set("points", JSON.stringify(steps.map((s) => ({ name: s.name, say: s.say.slice(0, 1200) }))));
    } else {
      form.set("paper", paper);
      form.set("steps", JSON.stringify(steps.map((s) => s.id)));
    }
    if (typeof said === "string") form.set("text", said);
    else [said, ...more].forEach((clip) => form.append("audio", clip));
    try {
      const r = await fetch("/api/back", { method: "POST", body: form });
      if (!r.ok) failed(r.status);
      if (!r.ok) setProblem((await r.json()).problem ?? "Something went wrong. Try again.");
      // What was heard comes first and is shown while the marking goes on. Then the marks, or what went wrong.
      else
        await eachLine<Got & { problem?: string; sure?: number[]; open?: number[] }>(r, (a) => {
          if (a.problem) {
            failed("answer");
            return setProblem(a.problem);
          }
          if (a.sure) return setSoon({ sure: a.sure, open: a.open ?? [] });
          if (!a.got) {
            setTook({ heard: lap() });
            return setEarly(a);
          }
          setTook((t) => ({ ...t, marked: lap() }));
          setGot(a);
          setTyped("");
          studied();
          count("explained_back", { language: a.language, covered: a.got.length, of: a.of, own: !!own });
          // A paper the learner brought has no page of ours to keep a best try for.
          if (own) return;
          again(paper);
          // Only a better try replaces the one remembered.
          const all = kept(),
            was = all[paper];
          if (!was || a.got.length >= was[0]) {
            try {
              localStorage.setItem(KEY, JSON.stringify({ ...all, [paper]: [a.got.length, a.of] }));
            } catch {
              /* A browser may keep nothing. */
            }
            setBest([a.got.length, a.of]);
          }
        });
    } catch {
      failed("network");
      setProblem("We could not reach the server. Check your connection and try again.");
    }
    setBusy(false);
  };
  const talk = useTalk(
    send,
    !busy,
    (p) => setProblem(p === NO_MIC ? `${p} Type it instead.` : p),
    "/api/back",
    /* Beside a paper of the learner's own there is a question panel too, and Space is that one's. */ !own,
    MINUTE,
  );
  // Browsers know Odia as "or".
  const html = (code?: string) => code?.slice(0, 2).replace("od", "or") ?? "en",
    lang = html(got?.language);
  return (
    <details className="says recall back" open>
      <summary>Explain it in your own words</summary>
      <p>
        {own
          ? "Hold the button and say what this paper is about, as you would tell a friend. English, Hindi, Tamil or eight more Indian languages. You have one minute."
          : "Hold the button and say what this model does. English, Hindi, Tamil or eight more Indian languages. You have one minute."}
      </p>
      <button className="button" disabled={busy} {...talk.hold}>
        {talk.listening ? "Let go to send" : "Hold and explain"}
      </button>
      {!own && <Keyed />}
      {talk.listening && <Heard mic={talk.mic} of={MINUTE} />}
      <details>
        <summary>Type it instead</summary>
        <form
          className="find"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (typed.trim() && !busy) send(typed);
          }}
        >
          <input
            type="text"
            required
            value={typed}
            maxLength={1500}
            aria-label={own ? "Your explanation of this paper" : "Your explanation of this model"}
            autoComplete="off"
            enterKeyHint="send"
            onChange={(e) => setTyped(e.target.value)}
          />
          <button className="button quiet" disabled={busy}>
            Check
          </button>
        </form>
      </details>
      <p role="status">
        {talk.listening
          ? "Listening. Let go to send."
          : busy
            ? own
              ? "Checking what you said against each point…"
              : "Checking what you said against each step…"
            : problem}
      </p>
      {(busy || got) && (
        <Models
          of={[
            voiced && ["Dictate", "hears your explanation", took.heard === undefined ? "now" : "done", took.heard],
            (early?.language ?? got?.language ?? "en-IN") !== "en-IN" && [
              "Sarvam Translate",
              "puts it into English for marking",
              took.marked !== undefined || soon ? "done" : voiced && took.heard === undefined ? "next" : "now",
            ],
            [
              "Sarvam Prism",
              own ? "checks it against each point" : "checks it against each step",
              took.marked !== undefined || soon ? "done" : voiced && took.heard === undefined ? "next" : "now",
            ],
            [
              "Sarvam 105B",
              "looks again where Prism is unsure",
              took.marked !== undefined ? "done" : voiced && took.heard === undefined ? "next" : "now",
              took.marked,
            ],
            [
              "Bulbul",
              "reads the result aloud",
              took.spoke !== undefined ? "done" : took.marked !== undefined ? "now" : "next",
              took.spoke,
            ],
          ]}
        />
      )}
      {busy && early && (
        <>
          <p className="label">You said</p>
          <p lang={html(early.language)}>{early.heard}</p>
        </>
      )}
      {got && !busy && (
        <>
          <p className="label" ref={shown}>
            You said
          </p>
          <p lang={lang}>{got.heard}</p>
          <p className="told" lang={lang}>
            {got.reply}
          </p>
          <Sound
            key={got.say}
            src={got.say}
            controls
            autoPlay
            aria-label="The result, read aloud"
            onError={() => setSilent(true)}
            onPlaying={() => setTook((t) => (t.spoke === undefined ? { ...t, spoke: lap() } : t))}
          />
          {silent && <p>The voice did not arrive. The result is written above.</p>}
          {title && got.got.length > 0 && (
            <>
              <p>
                <a
                  className="button quiet"
                  href={boast(title, paper, got.got.length, got.of, location.origin)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Post my score on X
                </a>
              </p>
              <p className="tag">You can edit it first. Only your score is in it, not what you said.</p>
            </>
          )}
        </>
      )}
      {!got && best && (
        <p>
          Your best on this paper so far:{" "}
          <b data-keep>
            {best[0]} / {best[1]}
          </b>
          . <a href="/progress">See all your progress</a>
        </p>
      )}
      <p className="label">
        {own
          ? got || (busy && soon)
            ? "Point by point"
            : "Or check yourself: say each point, then open it"
          : got || (busy && soon)
            ? "Step by step"
            : "Or check yourself: say each step, then open it"}
      </p>
      {steps.map((s, i) => {
        const now = busy && soon,
          hit = now ? soon.sure.includes(i) : got?.got.includes(i),
          open = now && soon.open.includes(i);
        return (
          <details key={s.id} name="recall" data-hit={(got || now) && !open ? hit : undefined}>
            <summary>
              <span>{s.name}</span>
              {(got || now) && <b>{open ? "Checking…" : hit ? "Covered" : "Left out"}</b>}
            </summary>
            {s.quotes ? (
              s.quotes.map((q) => (
                <blockquote key={q.text}>
                  {q.text}
                  <cite>Page {q.page}</cite>
                </blockquote>
              ))
            ) : (
              <p>{s.say}</p>
            )}
            {got && !busy && !hit && onVisit && (
              <button className="link" onClick={() => onVisit(s.id)}>
                Go to this step
              </button>
            )}
          </details>
        );
      })}
      <p className="aside">
        {own
          ? "Explaining sends what you say to Sarvam. Sarvam Prism, a model that only answers yes or no, checks it against the paper's own sentences for each point. Sarvam 105B chose those sentences and Prism checked them. Where Prism is unsure, Sarvam 105B, a language model, takes a second look. No person checks it, and it can miss a point you made."
          : "Explaining sends what you say to Sarvam. Sarvam Prism, a model that only answers yes or no, checks it against our explanation of each step. Where Prism is unsure, Sarvam 105B, a language model, takes a second look. No person checks it, and it can miss a point you made."}
      </p>
    </details>
  );
}
