import { boast } from "../lib/share";
import { expect, test } from "vitest";
import { back } from "../lib/back";
import { mark } from "../lib/mark";
import { stops } from "../lib/play";
import { PLAYS } from "../lib/plays";

const play = PLAYS.find((p) => p.slug === "attention-is-all-you-need")!,
  steps = stops(play, play.start),
  n = steps.length;
const ai = (reply: string, put = async (t: string) => `हिंदी में: ${t}`) => ({
  listen: async () => ({ text: "शब्द एक दूसरे को देखते हैं", language: "hi-IN" as string | null }),
  think: async (m: { content: string }[], careful?: boolean) => {
    asked.push(m[1].content, String(careful));
    return reply;
  },
  put,
  english: async () => "The words look at each other.",
});
const asked: string[] = [];

test("an explanation said back is marked step by step, and the reply is written from the count alone", async () => {
  // Spoken in Hindi: two steps right, and the reply is in Hindi with its numbers intact.
  const some = await back(new Blob(["sound"]), play.slug, steps, ai("1 yes\n2 no\n3. yes\n4 no"));
  expect(some.got).toEqual([0, 2]);
  expect(some.of).toBe(n);
  expect(some.language).toBe("hi-IN");
  expect(some.reply).toContain(`2 of ${n}`);
  expect(some.say).toMatch(/^\/api\/say\?/);
  // What was said in Hindi is put into English before it is marked, and the model is asked to reason.
  expect(asked[0]).toMatch(/What they said: The words look at each other\.$/);
  expect(asked[1]).toBe("true");
  expect(some.heard).toBe("शब्द एक दूसरे को देखते हैं");
  // A number that is no step, a repeat, a zero and a no are dropped, so the count is never more than what was walked.
  expect(
    (await back(new Blob(["sound"]), play.slug, steps, ai(`3 yes\n99 yes\n0 yes\n3 yes\n1: Yes\n2 no, not yes\n${n + 1} yes`))).got,
  ).toEqual([0, 2]);
  // A translation that changes a number is not used: the reply is said in English.
  const wrong = await back(
    new Blob(["sound"]),
    play.slug,
    steps,
    ai("1 yes\n3 yes", async () => `आपने ${n} में से 3 चरण बताए`),
  );
  expect(wrong.language).toBe("en-IN");
  expect(wrong.reply).toMatch(/^You covered 2 of/);
  // Typed words are not sent to be heard, and English is not sent to be translated.
  const deaf = {
    listen: async () => {
      throw new Error("typed words were sent to be heard");
    },
    think: async () => "1 no\n2 no",
    put: async () => {
      throw new Error("English was sent to be translated");
    },
    english: async () => {
      throw new Error("English was sent to be translated");
    },
  };
  const none = await back("It is a kind of database.", play.slug, steps, deaf);
  expect(none.got).toEqual([]);
  expect(none.reply).toMatch(/did not match any/);
  expect(
    (await back("all of it", play.slug, steps, { ...deaf, think: async () => steps.map((_, i) => `${i + 1} yes`).join("\n") })).reply,
  ).toMatch(/^You covered all/);
  // If Mayura fails, the explanation is marked as it was said.
  expect(
    (
      await back(new Blob(["sound"]), play.slug, steps, {
        ...ai("2 yes"),
        english: async () => {
          throw new Error("down");
        },
      })
    ).got,
  ).toEqual([1]);
  // Steps this paper does not have are not checked, and a paper we do not have is refused.
  expect((await back("x", play.slug, [steps[0], "not-a-step"], { ...deaf, think: async () => "1 yes\n2 yes" })).of).toBe(1);
  await expect(back("x", "no-such-paper", steps, deaf)).rejects.toThrow("No such paper.");
  await expect(back("   ", play.slug, steps, deaf)).rejects.toThrow("No question was heard.");
});

test("Prism marks the steps it is sure of, and Sarvam 105B is asked only when it is unsure", async () => {
  const parts = [
    { name: "A", say: "a" },
    { name: "B", say: "b" },
    { name: "C", say: "c" },
  ];
  const odds =
    (...p: number[]) =>
    async () =>
      Object.fromEntries(p.map((v, i) => [`s${i + 1}`, v]));
  const down = async () => {
    throw new Error("down");
  };
  // Sure of all three: 105B is not asked.
  expect(
    await mark("T", parts, "x", {
      decide: odds(0.9, 0.1, 0.8),
      think: async () => {
        throw new Error("105B was asked");
      },
    }),
  ).toEqual([0, 2]);
  // Unsure of the second: 105B's word counts there, and only there.
  expect(await mark("T", parts, "x", { decide: odds(0.9, 0.5, 0.1), think: async () => "1 no\n2 yes\n3 yes" })).toEqual([0, 1]);
  // 105B gives no answer: Prism's better guess stands. A step Prism gave no number for is left out.
  expect(await mark("T", parts, "x", { decide: odds(0.9, 0.6, 0.4), think: down })).toEqual([0, 1]);
  expect(await mark("T", parts, "x", { decide: odds(0.9, 0.6), think: down })).toEqual([0, 1]);
  // One of the two answers never comes: the other counts. Both come and differ: a step either one finds is covered.
  const two =
    (...r: string[]) =>
    async () => {
      const next = r.shift()!;
      if (!next) throw new Error("no text");
      return next;
    };
  expect(await mark("T", parts, "x", { decide: odds(0.9, 0.6, 0.4), think: two("", "2 no\n3 yes") })).toEqual([0, 2]);
  expect(await mark("T", parts, "x", { decide: odds(0.9, 0.4, 0.4), think: two("2 yes\n3 no", "2 no\n3 no") })).toEqual([0, 1]);
  // Prism is down: every step is 105B's, as before. Both down: no mark is made up.
  // A long walk is shared out: each answer marks its own half, and where one never comes, Prism's guess stands for that half only.
  const eight = Array.from({ length: 8 }, (_, i) => ({ name: `N${i}`, say: "Something happens." })),
    unsure = odds(0.6, 0.6, 0.6, 0.6, 0.6, 0.4, 0.4, 0.4);
  expect(await mark("T", eight, "x", { decide: unsure, think: two("1 yes\n2 no\n3 yes\n4 no\n8 yes", "") })).toEqual([0, 2, 4]);
  expect(await mark("T", parts, "x", { decide: down, think: async () => "1 no\n2 yes\n3 yes" })).toEqual([1, 2]);
  await expect(mark("T", parts, "x", { decide: down, think: down })).rejects.toThrow("down");
});

test("the marks Prism is sure of are handed over before Sarvam 105B is asked about the rest", async () => {
  const told: unknown[] = [],
    decide = async (_: string, q: Record<string, unknown>) =>
      Object.fromEntries(Object.keys(q).map((id, i) => [id, [0.95, 0.5, 0.02][i] ?? 0.01])),
    think = async () => {
      told.push("asked");
      return "1 no\n2 yes\n3 yes";
    };
  expect(await mark("A paper", play.parts.slice(0, 3), "words", { decide, think }, false, (sure, open) => told.push([sure, open]))).toEqual(
    [0, 1],
  );
  expect(told[0]).toEqual([[0], [1]]);
  expect(told[1]).toBe("asked");
  // Nothing is handed over early when there is nothing left to wait for, or nothing is sure yet.
  const quiet: unknown[] = [],
    all = (n: number) => async (_: string, q: Record<string, unknown>) => Object.fromEntries(Object.keys(q).map((id) => [id, n]));
  for (const n of [0.99, 0.5])
    await mark("A paper", play.parts.slice(0, 3), "words", { decide: all(n), think }, false, (...a) => quiet.push(a));
  expect(quiet).toEqual([]);
});

test("a long explanation comes in pieces, which are joined in the order they were said", async () => {
  const said: string[] = [],
    pieces = ["First the words become numbers.", "", "Then every word looks at the others."].map((t) => new Blob([t]));
  const hear = {
    ...ai("1 yes"),
    listen: async (clip: Blob) => {
      const text = await clip.text();
      if (text.startsWith("Then")) await new Promise((r) => setTimeout(r, 5));
      said.push(text);
      return { text, language: "en-IN" as string | null };
    },
  };
  // The piece with no words in it is left out, and a piece that is heard later still keeps its place.
  expect((await back([pieces[2], pieces[1], pieces[0]], play.slug, steps, hear)).heard).toBe(
    "Then every word looks at the others. First the words become numbers.",
  );
  expect(said.at(-1)).toMatch(/^Then/);
  // When no piece could be heard, the reason is passed on.
  await expect(
    back(pieces.slice(0, 2), play.slug, steps, {
      ...hear,
      listen: async () => {
        throw new Error("Sarvam answered 402");
      },
    }),
  ).rejects.toThrow("402");
});

test("what was heard is handed over before the marking is done, and only when it was spoken", async () => {
  let done = (_: string) => {};
  const answer = new Promise<string>((r) => (done = r));
  const slow = { ...ai("1 yes"), decide: undefined, think: () => answer },
    early: string[] = [];
  const whole = back(new Blob(["x"]), play.slug, steps, slow, (heard, language) => early.push(heard, language));
  await new Promise((r) => setTimeout(r, 5));
  // The marking has not come back yet, and the learner can already be shown their words.
  expect(early).toEqual(["शब्द एक दूसरे को देखते हैं", "hi-IN"]);
  done("1 yes");
  expect((await whole).heard).toBe(early[0]);
  // A typed explanation is already on the learner's screen.
  let times = 0;
  await back("words look at each other", play.slug, steps, ai("1 yes"), () => times++);
  expect(times).toBe(0);
});

test("a shared score fits in a post, and leads back to the same paper", () => {
  const to = new URL(boast("A title with & and # in it, ".repeat(12), "resnet", 6, 8, "https://x.test")),
    text = to.searchParams.get("text")!;
  expect(to.searchParams.get("url")).toBe("https://x.test/explain/resnet");
  expect(text).toContain("6 of its 8 steps");
  expect(text).toContain("& and #");
  // X counts any link as 23 characters.
  expect(text.length + 23).toBeLessThanOrEqual(280);
});
