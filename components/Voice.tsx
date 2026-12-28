"use client";
import { useRouter } from "next/navigation";
import { Sound } from "./Sound";
import { eachLine } from "../lib/lines";
import { useRef, useState, type FormEvent } from "react";
import type { Act } from "../lib/go";
import { choose, html, type Tongue } from "../lib/tongue";
import { Heard, useTalk } from "./Talk";

/** What the open page lets a voice do. A paper's page fills this in while it is open. */
export const open: { state?: () => { pick: Record<string, number>; at: string }; act?: (a: Act) => void } = {};
/** Words written elsewhere on the page, handed to the site as if they were typed here. The front page's first box uses it. */
export const hand: { send?: (said: string) => void } = {};

/**
 * Talk to the site from any page: open a paper or a path, go through a walk, change the model, switch language.
 * Every button still works without it. What was heard is always shown, so nobody wonders whether they were understood.
 */
export function Voice() {
  const router = useRouter(),
    [busy, setBusy] = useState(false),
    [problem, setProblem] = useState(""),
    [got, setGot] = useState<{ heard: string; reply: string; language: string; say?: string }>(),
    [silent, setSilent] = useState(false),
    [tour, setTour] = useState<string[]>([]),
    [typed, setTyped] = useState(""),
    turn = useRef(0);
  const send = async (said: Blob | string) => {
    setBusy(true);
    setGot(undefined);
    setProblem("");
    setSilent(false);
    setTour([]);
    const mine = ++turn.current;
    const form = new FormData();
    form.set(typeof said === "string" ? "text" : "audio", said);
    form.set("here", JSON.stringify({ page: location.pathname, ...open.state?.() }));
    try {
      const r = await fetch("/api/go", { method: "POST", body: form });
      if (!r.ok) setProblem((await r.json()).problem ?? "Something went wrong. Try again.");
      else {
        // The answer comes as one line, or as two: what to do, then the reply once it is in the speaker's language. The page acts on the first.
        let acted = false;
        const take = (a: { heard: string; reply?: string; language: string; say?: string; act: Act }) => {
          if (mine !== turn.current) return;
          const act = a.act;
          // A question is answered in the paper's own panel, which shows what was heard. This one stays out of its way.
          setGot(act.ask ? undefined : { ...a, reply: a.reply ?? "" });
          setBusy(false);
          if (acted) return;
          acted = true;
          setTour(act.tour ?? []);
          setTyped(a.heard ?? "");
          if (act.go) router.push(act.go);
          else if (act.tongue) choose(act.tongue as Tongue);
          else open.act?.(act);
        };
        await eachLine(r, take);
      }
    } catch {
      setProblem("We could not reach the server. Check your connection and try again.");
    }
    if (mine === turn.current) setBusy(false);
  };
  hand.send = send;
  const talk = useTalk(send, !busy, setProblem, "/api/go"),
    lang = got && html(got.language);
  // A guided tour: when a step has been heard to its end, the page moves to the next one and that is read. Pausing the sound pauses the tour, and Close ends it.
  const ahead = () => {
    const [id] = tour;
    if (!id || !got?.say) return;
    const link = new URL(got.say, location.href);
    link.searchParams.set("part", id);
    fetch(link.pathname + link.search)
      .then((r) => r.blob())
      .catch(() => {});
  };
  const onward = () => {
    const [id, ...rest] = tour;
    if (!id || !got?.say) return;
    const link = new URL(got.say, location.href);
    link.searchParams.set("part", id);
    open.act?.({ at: id });
    setTour(rest);
    setGot({ ...got, say: link.pathname + link.search });
  };

  // What was heard can be put right by hand and sent again, and a command can be typed by someone who cannot or would rather not speak.
  const Type = (ask: string) => (
    <details>
      <summary>{ask}</summary>
      <form
        className="find"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          if (typed.trim()) send(typed.trim());
        }}
      >
        <input
          type="text"
          value={typed}
          maxLength={300}
          aria-label="What you want the site to do"
          autoComplete="off"
          enterKeyHint="send"
          onChange={(e) => setTyped(e.target.value)}
        />
        <button className="button">Send</button>
      </form>
    </details>
  );

  return (
    <aside className="voice" aria-label="Talk to the site">
      {/* Always on the page, because a screen reader often misses a status that arrives together with its words. */}
      <div className="voice-said" role="status">
        {(talk.listening || busy || problem || got) && (
          <>
            {talk.listening ? (
              <>
                <p>Listening. Let go to send.</p>
                <Heard mic={talk.mic} />
                <p className="aside">Your voice goes to Sarvam, whose models hear, choose and speak.</p>
              </>
            ) : busy ? (
              <p>Working out what you said…</p>
            ) : problem ? (
              <>
                <p>{problem}</p>
                <p className="aside">You can say: open the Transformer paper, show the paths, next step, or switch to Hindi.</p>
                {Type("Type it instead")}
              </>
            ) : (
              got && (
                <>
                  <p className="label">You said</p>
                  <p lang={lang}>{got.heard}</p>
                  {got.reply && (
                    <p lang={lang}>
                      <b>{got.reply}</b>
                    </p>
                  )}
                  {/* The reply is spoken. If the browser will not start it, or Bulbul drops it, the written reply above is enough to go on. */}
                  {got.say && !silent && (
                    <Sound
                      key={got.say}
                      src={got.say}
                      autoPlay
                      controls
                      aria-label="The reply, read aloud"
                      onError={() => setSilent(true)}
                      onPlay={ahead}
                      onEnded={onward}
                    />
                  )}
                  {tour.length > 0 && <p className="aside">Reading every step aloud. Close to stop.</p>}
                  {Type("Not what you said? Correct it")}
                </>
              )
            )}
            {!talk.listening && !busy && (
              <button
                className="link"
                onClick={() => {
                  setGot(undefined);
                  setProblem("");
                  setTour([]);
                }}
              >
                Close
              </button>
            )}
          </>
        )}
      </div>
      <button className="button" disabled={busy} aria-label={talk.listening ? undefined : "Talk to the site"} {...talk.hold}>
        {talk.listening ? (
          "Let go to send"
        ) : (
          <>
            {/* A phone has room for one word: in Malayalam the whole label is three quarters of the screen. */}
            <span className="wide">Talk to the site</span>
            <span className="narrow">Talk</span>
          </>
        )}
      </button>
    </aside>
  );
}
