import { readFileSync } from "node:fs";
import { expect, test, vi } from "vitest";
import { near, put, step } from "../lib/hear";
import { TONGUES, said, spoken, worded } from "../lib/tongue";
import { LANGUAGES } from "../lib/sarvam";
import { chosen, fit, hinglish, typedIn, lines, mended, prompt, sayRequest, written, native } from "../lib/ask";
import { can, command, picked } from "../lib/go";
import { PATHS } from "../lib/path";
import { measured, stops } from "../lib/play";
import { PLAYS } from "../lib/plays";

test("a paper becomes sentences with their pages, without fragments or references", () => {
  const got = lines([
    "Attention Is All You Need. Ashish Vaswani Google Brain someone@example.com Illia Polosukhin Abstract The dominant sequence transduction models are based on complex recurrent networks. Write to someone@example.com for the code and the trained models. An attention function can be described as mapping a query and a set of key-value pairs to an output. 3.3 Position-wise Networks In addition to attention sub-layers, each of the layers contains a fully connected network. Fig. 2 x = 3.1 + 4.2",
    "We trained on the standard WMT 2014 English-German dataset of about 4.5 million sentence pairs. References [1] Someone wrote a very long reference entry that should never be quoted to a learner.",
  ]);
  expect(got).toEqual([
    { page: 1, text: "The dominant sequence transduction models are based on complex recurrent networks." },
    { page: 1, text: "An attention function can be described as mapping a query and a set of key-value pairs to an output." },
    {
      page: 1,
      text: "3.3 Position-wise Networks In addition to attention sub-layers, each of the layers contains a fully connected network.",
    },
    { page: 2, text: "We trained on the standard WMT 2014 English-German dataset of about 4.5 million sentence pairs." },
  ]);
});

test("a sentence cut by a page break is put back together, and half sentences are never quoted", () => {
  const got = lines([
    "An attention function can be described as mapping a query and a set of key-value pairs to an output. The output is computed as a weighted sum\n3",
    "Scaled Dot-Product Attention Figure 2: Multi-head attention consists of several attention layers running in parallel, as in Vaswani et al. and others before them. of the values, where the weight assigned to each value is computed by a compatibility function. In terms of computational complexity, self-attention layers are faster than recurrent layers when the sequence\n6",
    "length n is smaller than the representation dimensionality d, which is most often the case. We trained the base models for a total of 100,000 steps or 12 hours. This last sentence of the paper stops in the middle of",
  ]).map((l) => `${l.page}: ${l.text}`);
  expect(got).toContain(
    "1: The output is computed as a weighted sum of the values, where the weight assigned to each value is computed by a compatibility function.",
  );
  expect(got).toContain(
    "2: In terms of computational complexity, self-attention layers are faster than recurrent layers when the sequence length n is smaller than the representation dimensionality d, which is most often the case.",
  );
  expect(got).toContain("3: We trained the base models for a total of 100,000 steps or 12 hours.");
  expect(got.filter((l) => /weighted sum 3|sequence 6|^\d: (?:of the values|length n)|in the middle of$|parallel\. of/.test(l))).toEqual(
    [],
  );
  expect(mended(["Whole. And whole again.", "Nothing here was cut."])).toEqual(["Whole. And whole again.", "Nothing here was cut."]);
});

test("the model can only choose sentences that exist, and at most three", () => {
  expect(chosen("SENTENCES: 2, 9, 2, 1, 3.2.2, 3, 4\nANSWER: Attention maps a query to an output.", 5)).toEqual({
    picks: [1, 0, 2],
    said: "Attention maps a query to an output.",
  });
  expect(chosen("SENTENCES: 0\nANSWER: Nothing.", 5).picks).toEqual([]);
  expect(chosen("", 5)).toEqual({ picks: [], said: "" });
  // A reply the model wrote twice is read once, and Hindi is kept whole.
  expect(chosen("**Sentences:** 4\nAnswer: यह पेज 3 पर है।\nSENTENCES: 4\nANSWER: यह पेज 3 पर है।", 5)).toEqual({
    picks: [3],
    said: "यह पेज 3 पर है।",
  });
});

test("with a 3D model on screen, the reply names one of its parts by letter, or none", () => {
  expect(chosen("SENTENCES: 2\nPART: C\nANSWER: Words look at each other.", 5, 8)).toEqual({
    picks: [1],
    part: 2,
    said: "Words look at each other.",
  });
  expect(chosen("SENTENCES: 2\nPART: b. Multi-head self-attention\nANSWER: Yes.", 5, 8).part).toBe(1);
  expect(chosen("SENTENCES: 7, 144\nPART: none\nANSWER: It got 28.4.", 200, 8).part).toBeUndefined();
  expect(chosen("SENTENCES: 2\nANSWER: The paper uses 6 layers.", 5, 8)).toEqual({ picks: [1], said: "The paper uses 6 layers." });
  expect(chosen("SENTENCES: 2\nPART: K\nANSWER: There is no eleventh part.", 5, 8).part).toBeUndefined();
  expect(chosen("SENTENCES: 2\nPART: C\nANSWER: No model is on screen.", 5).part).toBeUndefined();
  const asked = prompt("What is it?", [{ page: 1, text: "One sentence." }], "ta-IN", ["Softmax"]);
  expect(asked[0].content).toContain("PART:");
  expect(asked[0].content).toContain("Tamil");
  expect(asked[1].content).toContain("Parts of the model:\nA. Softmax\nB. None of these parts");
  // The letter after the last part means none.
  expect(chosen("SENTENCES: 1\nPART: B\nANSWER: It is a score.", 5, 1).part).toBeUndefined();
  expect(prompt("What is it?", [], "en-IN")[0].content).not.toContain("PART:");
  // A follow-up carries the question before it, and a first question carries nothing extra.
  const after = prompt("Why?", [{ page: 1, text: "One sentence." }], "en-IN", [], { q: "What is a head?", a: "One way of looking." });
  expect(after[1].content.startsWith("Earlier question: What is a head?\nEarlier answer: One way of looking.\n\nQuestion: Why?")).toBe(
    true,
  );
  expect(after[0].content).toContain("question before this one");
  expect(prompt("Why?", [], "en-IN")[0].content).not.toContain("question before this one");
  expect(prompt("Why?", [], "en-IN")[1].content.startsWith("Question: Why?")).toBe(true);
});

test("a typed question is answered in the language of its letters", () => {
  expect(
    [
      "What is attention?",
      "attention kya hota hai?",
      "attention क्या है?",
      "attention என்றால் என்ன?",
      "attention అంటే ఏమిటి?",
      "attention কী?",
      "attention ਕੀ ਹੈ?",
    ].map(written),
  ).toEqual(["en-IN", "en-IN", "hi-IN", "ta-IN", "te-IN", "bn-IN", "pa-IN"]);
  // In Latin letters, English is answered in English and Hinglish in Hinglish.
  expect(
    [
      "What problem does this paper solve?",
      "How many layers does the encoder have?",
      "attention kya hota hai?",
      "Dropout kitna use kiya?",
    ].map(hinglish),
  ).toEqual([false, false, true, true]);
  expect(prompt("attention kya hota hai?", [], "en-IN")[0].content).toContain("Hinglish");
  expect(prompt("What is attention?", [], "en-IN")[0].content).not.toContain("Hinglish");
});

test("a long paper is cut to what fits, and the prompt numbers sentences from 1", () => {
  const long = Array.from({ length: 2000 }, (_, i) => ({ page: 1 + (i >> 4), text: "x".repeat(300) }));
  expect(fit(long).length).toBe(1333);
  expect(fit(long.slice(0, 10)).length).toBe(10);
  expect(prompt("What is it?", long.slice(0, 2), "hi-IN")[1].content).toContain("\n1. xxx");
});

test("a say link speaks only the text we signed, is the same all day, and stops working after the next day", async () => {
  const { sayLink, sayRequest } = await import("../lib/ask");
  const link = new URL(sayLink("यह पेज 3 पर लिखा है।", "hi-IN", 1000), "http://x").searchParams;
  expect(sayRequest(link, 2000)).toEqual({ text: "यह पेज 3 पर लिखा है।", language: "hi-IN" });
  expect(sayLink("a", "hi-IN", 1000)).toBe(sayLink("a", "hi-IN", 80_000_000));
  expect(sayRequest(link, 2 * 864e5 + 1)).toBeUndefined();
  const changed = new URLSearchParams(link);
  changed.set("text", "Say something else");
  expect(sayRequest(changed, 2000)).toBeUndefined();
});

test("one visitor gets twelve asks a minute", async () => {
  const { refused } = await import("../lib/ask");
  const got = Array.from({ length: 13 }, () => refused(from("1.2.3.4"), 5000));
  expect(got.filter((no) => !no).length).toBe(12);
  expect(got[12]).toMatch(/Wait a minute/);
  expect(refused(from("5.6.7.8"), 5000)).toBeUndefined();
  expect(refused(from("1.2.3.4"), 5000 + 61_000)).toBeUndefined();
});
const from = (ip: string) => new Request("http://x", { headers: { "x-forwarded-for": ip } });

test("one visitor gets 120 asks a day, the site gets its budget, and a budget of 0 pauses asking", async () => {
  const { refused } = await import("../lib/ask"),
    DAY = 864e5;
  // Two minutes apart, so the limit for one minute never comes into it.
  const mine = Array.from({ length: 121 }, (_, i) => refused(from("9.9.9.9"), 3 * DAY + i * 120_000));
  expect(mine.slice(0, 120).every((no) => !no)).toBe(true);
  expect(mine[120]).toMatch(/You have used today's free questions/);
  expect(refused(from("8.8.8.8"), 3 * DAY + 5000)).toBeUndefined();
  expect(refused(from("9.9.9.9"), 4 * DAY)).toBeUndefined();
  try {
    process.env.SARVAM_DAY_BUDGET = "2";
    expect([1, 2, 3].map((n) => refused(from(`7.7.7.${n}`), 5 * DAY))[2]).toMatch(/on this site are used up/);
    for (const off of ["0", "", "soon"]) {
      process.env.SARVAM_DAY_BUDGET = off;
      expect(refused(from("6.6.6.6"), 6 * DAY)).toMatch(/used up/);
    }
  } finally {
    delete process.env.SARVAM_DAY_BUDGET;
  }
});

test("another website cannot spend a visitor's asks", async () => {
  const { refused } = await import("../lib/ask"),
    DAY = 864e5,
    at = 9 * DAY;
  const sent = (headers: Record<string, string>) =>
    new Request("http://x", { headers: { "x-forwarded-for": "4.4.4.4", host: "playground.test", ...headers } });
  // A page elsewhere posting here is turned away, as often as it tries, and it uses up nothing.
  for (let i = 0; i < 200; i++) expect(refused(sent({ "sec-fetch-site": "cross-site" }), at)).toMatch(/own pages/);
  expect(refused(sent({ "sec-fetch-site": "same-site" }), at)).toMatch(/own pages/);
  expect(refused(sent({ origin: "https://elsewhere.test" }), at)).toMatch(/own pages/);
  expect(refused(sent({ origin: "null" }), at)).toMatch(/own pages/);
  expect(refused(sent({ "sec-fetch-site": "same-origin", origin: "https://playground.test" }), at)).toBeUndefined();
  expect(refused(sent({ origin: "https://playground.test" }), at)).toBeUndefined();
  expect(refused(sent({}), at)).toBeUndefined();
});

test("a typed question in Hindi's letters is Marathi only when Sarvam says so, and no other script asks Sarvam", async () => {
  const says = (language: string | null) => async () => ({ language, script: "Deva" });
  expect(await typedIn("attention म्हणजे काय?", says("mr-IN"))).toBe("mr-IN");
  expect(await typedIn("attention क्या होता है?", says("hi-IN"))).toBe("hi-IN");
  // A wrong guess, or no answer at all, leaves it Hindi.
  expect(await typedIn("attention क्या होता है?", says("ml-IN"))).toBe("hi-IN");
  expect(
    await typedIn("attention क्या होता है?", async () => {
      throw new Error("down");
    }),
  ).toBe("hi-IN");
  const never = async () => {
    throw new Error("should not be asked");
  };
  expect(await typedIn("Attention என்றால் என்ன?", never)).toBe("ta-IN");
  expect(await typedIn("What is attention?", never)).toBe("en-IN");
});

test("an answer in the asker's language is handed over before the paper's sentence has been translated", async () => {
  const { answer } = await import("../lib/ask");
  let put = (_: string) => {};
  const ai = {
    identify: async () => ({ language: "hi-IN", script: "Deva" }),
    listen: async () => ({ text: "", language: null }),
    think: async () => "SENTENCES: 1\nANSWER: यह query को output से जोड़ता है।",
    translate: () => new Promise<string>((r) => (put = r)),
  };
  const paper = [{ page: 3, text: "An attention function maps a query and a set of key-value pairs to an output, early or late." }],
    early: (string | undefined)[] = [];
  const whole = answer(paper, { question: "अटेंशन क्या है, जल्दी बताओ?" }, ai, (a) => early.push(a.reply, a.spoken, a.quotes[0].translated));
  // The translation has not come back, and the reply with its page is already there to show and to speak.
  await new Promise((r) => setTimeout(r, 5));
  expect(early).toEqual(["यह query को output से जोड़ता है।", (await (put("अनुवाद"), whole)).spoken, undefined]);
  expect((await whole).quotes[0].translated).toBe("अनुवाद");
  // An English answer has nothing to wait for, so it comes once, whole.
  let times = 0;
  await answer(
    paper,
    { question: "What is attention, early?" },
    { ...ai, think: async () => "SENTENCES: 1\nANSWER: It maps a query to an output." },
    () => times++,
  );
  expect(times).toBe(0);
});

test("a step can be heard in exactly the languages Bulbul speaks", () => {
  expect(Object.keys(TONGUES).sort()).toEqual(Object.keys(LANGUAGES).sort());
});

test("a typed question asked twice of the same paper calls Sarvam once", async () => {
  const { answer } = await import("../lib/ask");
  let calls = 0;
  const ai = {
    identify: async () => ({ language: "hi-IN", script: "Deva" }),
    listen: async () => ({ text: "", language: null }),
    think: async () => (calls++, "SENTENCES: 1\nANSWER: It maps a query to an output."),
    translate: async () => "x",
  };
  const paper = [{ page: 3, text: "An attention function can be described as mapping a query and a set of key-value pairs to an output." }];
  const first = await answer(paper, { question: "What is attention, exactly?" }, ai),
    again = await answer(paper, { question: " what is attention, exactly? " }, ai);
  expect([calls, again.reply, again.quotes[0].page]).toEqual([1, first.reply, 3]);
  // Another paper, or the same words spoken, is a new question.
  await answer([{ ...paper[0], text: paper[0].text + " It has more to say here." }], { question: "What is attention, exactly?" }, ai);
  expect(calls).toBe(2);
});

test("a step is put into a language once, and spoken from the same words after that", async () => {
  const english = step("attention-is-all-you-need", "in")!;
  let calls = 0;
  const ask = async (t: string) => {
    calls++;
    return "अनुवाद: " + t.length;
  };
  expect(english).toMatch(/^[A-Z].+\. .+/);
  expect(step("attention-is-all-you-need", "no-such-step")).toBeUndefined();
  expect(step("no-such-paper", "in")).toBeUndefined();
  expect(await put(english, "hi-IN", ask)).toBe(await put(english, "hi-IN", ask));
  expect(calls).toBe(1);
  expect(await put(english, "en-IN", ask)).toBe(english);
  expect(calls).toBe(1);
  // A failed translation is not remembered, so the next visitor gets another try.
  await expect(
    put(english, "ta-IN", async () => {
      throw new Error("down");
    }),
  ).rejects.toThrow();
  expect(await put(english, "ta-IN", ask)).toBe(await put(english, "hi-IN", ask));
  expect(calls).toBe(2);
});

test("a visitor is offered their own language, from their browser or their state, and only inside India", () => {
  expect(spoken(["en-US", "mr-IN", "hi"])).toBe("hi-IN");
  expect(spoken(["en-GB", "or"])).toBe("od-IN");
  expect(spoken(["en-IN", "fr"])).toBeUndefined();
  expect(near("IN", "MH")).toBe("mr-IN");
  expect(near("IN", "wb")).toBe("bn-IN");
  expect(near("IN", "UP")).toBe("hi-IN");
  expect(near("IN", "GA")).toBeUndefined();
  expect(near("US", "MH")).toBeUndefined();
  expect(near(null, null)).toBeUndefined();
  for (const code of ["MH", "WB", "TN", "KA", "KL", "GJ", "PB", "OD", "AP", "TS"]) expect(Object.keys(TONGUES)).toContain(near("IN", code));
});

test("the site's own words are there in every language but English, with every number unchanged, and none of them a paper's title", () => {
  const files = Object.keys(TONGUES)
      .filter((c) => c !== "en-IN")
      .map((c) => JSON.parse(readFileSync(`public/ui/${c}.json`, "utf8")) as Record<string, string>),
    pieces = Object.keys(files[0]);
  expect(pieces.length).toBeGreaterThan(200);
  for (const s of ["Papers", "Paths", "About", "Your paper", "Hold to talk", "Start the path"]) expect(pieces).toContain(s);
  for (const s of ["Paper Playground", "Attention Is All You Need", "it"]) expect(pieces).not.toContain(s);
  // A piece may be missing from a language, and then stays in English: one whose translation changed a number is thrown away. No number may differ.
  for (const f of files) {
    expect(Object.keys(f).length).toBeGreaterThan(pieces.length * 0.95);
    for (const [en, to] of Object.entries(f)) {
      expect(to.trim(), en).not.toBe("");
      for (const n of en.match(/\d[\d,.]*\d|\d/g) ?? []) expect(to, en).toContain(n);
    }
  }
  expect(said("  Start \n the   path ")).toBe("Start the path");
});

// A tester who reads Kannada, Marathi and Bengali found a Kannada word ending in Bengali letters, a cat called "Chessa", and the Ask panel, the walk's buttons and the headline left in English.
test("no language borrows another's letters, people keep their names, and the pieces a tester missed are there", () => {
  const SCRIPT: Record<string, number> = {
    hi: 0x900,
    mr: 0x900,
    bn: 0x980,
    pa: 0xa00,
    gu: 0xa80,
    od: 0xb00,
    ta: 0xb80,
    te: 0xc00,
    kn: 0xc80,
    ml: 0xd00,
  };
  for (const code of Object.keys(TONGUES).filter((c) => c !== "en-IN")) {
    const words = JSON.parse(readFileSync(`public/ui/${code}.json`, "utf8")) as Record<string, string>;
    for (const [en, to] of Object.entries(words)) {
      for (const c of to) {
        const n = c.codePointAt(0)!;
        if (n >= 0x900 && n <= 0xd7f && n !== 0x964 && n !== 0x965)
          expect((n & ~0x7f).toString(16), `${code}: ${en}`).toBe(SCRIPT[code.slice(0, 2)].toString(16));
      }
      for (const name of ["Arush Karnatak", "Chelsea"]) if (en.includes(name)) expect(to, en).toContain(name);
    }
    for (const s of [
      "Walk inside a research paper",
      "Ask this paper",
      "Walk on",
      "Leave",
      "11 steps",
      "Explain it back",
      "Built by Arush Karnatak",
    ]) {
      expect(Object.keys(words), code).toContain(s);
      expect(words[s], `${code}: ${s}`).not.toBe(s);
    }
  }
});

// Talking to the site. The model is only ever given a numbered list and answers with a number.
const told = (
  number: string | ((list: string) => string),
  heard = { text: "Transformer wala paper kholo", language: "hi-IN" as string | null },
) => ({
  listen: async () => heard,
  think: async (m: { content: string }[]) => (typeof number === "string" ? number : number(m[1].content)),
  put: async (english: string, language: string) => (language === "en-IN" ? english : `[${language}] ${english}`),
});
const line = (say: RegExp) => (list: string) => /^(\d+)\. /.exec(list.split("\n").find((l) => say.test(l)) ?? "")?.[1] ?? "0";
const VOICE = new Blob(["a voice"]),
  TRANSFORMER = "/play/attention-is-all-you-need";

test("what is said to the site can only open a place that is in the list, and the reply is in the speaker's language", async () => {
  const list = can({ page: "/" });
  for (const go of [
    "/papers",
    "/path",
    "/your-paper",
    "/about",
    ...PLAYS.map((p) => `/play/${p.slug}`),
    ...PATHS.map((w) => `/path/${w.slug}`),
  ])
    expect(
      list.some((c) => c.act.go === go),
      go,
    ).toBe(true);
  // Away from a paper there is nothing to step through, set or ask.
  expect(list.every((c) => c.act.go || c.act.tongue || /^(Help|Namaste)/.test(c.say))).toBe(true);
  // A greeting is answered by naming the four models, and does nothing else.
  const hello = await command("namaste", { page: "/" }, told(line(/Namaste:/)));
  expect(hello.act).toEqual({});
  for (const model of ["Saaras", "Sarvam 105B", "Mayura", "Bulbul"]) expect(hello.reply).toContain(model);

  // The same thing typed is not sent to the listening model, and its language is told from its letters.
  const deaf = {
    ...told(line(/Attention Is All You Need/)),
    listen: async () => {
      throw new Error("typed words were sent to be heard");
    },
  };
  const typed = await command("ट्रांसफॉर्मर पेपर खोलो", { page: "/" }, deaf);
  expect(typed).toMatchObject({ heard: "ट्रांसफॉर्मर पेपर खोलो", act: { go: "/play/attention-is-all-you-need" } });

  const opened = await command(VOICE, { page: "/" }, told(line(/Attention Is All You Need/)));
  expect(opened.act).toEqual({ go: TRANSFORMER });
  expect(opened.reply).toBe("[hi-IN] Opening Attention Is All You Need: How AI reads a sentence.");
  expect(sayRequest(new URLSearchParams(opened.say!.split("?")[1]))).toEqual({ text: opened.reply, language: "hi-IN" });

  // A number that is not in the list, an address, or words in place of a number: nothing happens, and the speaker is told what they can say.
  for (const reply of ["0", "9999", "https://example.com", "Open /admin"]) {
    const none = await command(VOICE, { page: "/" }, told(reply));
    expect(none.act, reply).toEqual({});
    expect(none.reply).toContain("You can say");
  }
  // The model copies the line beside its number. When the two disagree, the copied line is the one meant.
  // Part of one line, under the wrong number, is still that line. A paper is listed with its model's short name, since that is what people say.
  const gpt = list.findIndex((c) => c.act.go === "/play/gpt-3");
  expect(list[gpt].say).toContain("known as gpt-3");
  expect(picked(`2. ${list[gpt].say.split('" ')[1]}`, list)).toBe(gpt);
  expect(picked("2", list)).toBe(1);
  expect(picked(`7. ${list[4].say}`, list)).toBe(4);
  expect(picked(`${list[4].say}`, list)).toBe(4);
  expect(picked("9999", list)).toBe(-1);
  expect(picked("3. Delete everything", list)).toBe(-1);
  expect(picked("3. पाथ: the paths", list)).toBe(2);

  // Asking for a language is answered in that language, whatever was spoken.
  const tamil = await command(
    VOICE,
    { page: "/about" },
    told(line(/menus and buttons in Tamil/), { text: "switch to Tamil", language: "en-IN" }),
  );
  expect(tamil.act).toEqual({ tongue: "ta-IN" });
  expect(tamil.language).toBe("ta-IN");
  // What to do is told before the reply has been put into the speaker's language, so the page need not wait for it. An English reply needs no such head start.
  const order: string[] = [],
    ai = told(line(/menus and buttons in Tamil/), { text: "switch to Tamil", language: "en-IN" });
  await command(
    VOICE,
    { page: "/about" },
    {
      ...ai,
      put: async (t: string, l) => {
        order.push("put");
        return ai.put(t, l);
      },
    },
    (first) => {
      order.push("act");
      expect(first).toEqual({ heard: "switch to Tamil", act: { tongue: "ta-IN" }, language: "ta-IN" });
    },
  );
  expect(order).toEqual(["act", "put"]);
  await command(
    VOICE,
    { page: "/" },
    told(line(/Attention Is All You Need/), { text: "open the Transformer paper", language: "en-IN" }),
    () => order.push("early in English"),
  );
  expect(order).toHaveLength(2);
  await expect(command(VOICE, { page: "/" }, told("1", { text: " ", language: null }))).rejects.toThrow("No question was heard.");
});

test("on a paper's page a voice walks the steps, sets the model to the paper's own number, and hands a question to the paper", async () => {
  const play = PLAYS.find((p) => p.slug === "attention-is-all-you-need")!,
    trip = stops(play, play.start);
  // A step is read aloud from the paper's own file, in the speaker's language.
  const first = await command(VOICE, { page: TRANSFORMER }, told(line(/Show only the first step/)));
  expect(first.act).toEqual({ at: trip[0] });
  expect(first.say).toBe(`/api/hear?paper=${play.slug}&part=${trip[0]}&language=hi-IN`);
  expect((await command(VOICE, { page: TRANSFORMER, at: trip[0] }, told(line(/the next step/)))).act).toEqual({ at: trip[1] });
  expect((await command(VOICE, { page: TRANSFORMER, at: trip[1] }, told(line(/the previous step/)))).act).toEqual({ at: trip[0] });
  // After the last step comes changing the model.
  expect((await command(VOICE, { page: TRANSFORMER, at: trip.at(-1) }, told(line(/the next step/)))).act).toEqual({ mode: "change" });
  // A guided tour starts where the visitor is and names every step that follows, in order, so the page can read them one after another.
  const tour = await command(VOICE, { page: TRANSFORMER, at: trip[1] }, told(line(/Walk me through/)));
  expect(tour.act).toEqual({ at: trip[1], tour: trip.slice(2) });
  expect(tour.say).toContain(`part=${trip[1]}`);
  expect((await command(VOICE, { page: TRANSFORMER }, told(line(/Walk me through/)))).act).toEqual({ at: trip[0], tour: trip.slice(1) });
  // Asked where they are, the site names the paper and the step, and changes nothing.
  const lostWay = await command(
    VOICE,
    { page: TRANSFORMER, at: trip[1] },
    told(line(/\. Help:/), { text: "where am I", language: "en-IN" }),
  );
  expect(lostWay.act).toEqual({});
  expect(lostWay.reply).toContain(`This is the paper "${play.title}". You are at step 2 of ${trip.length}. You can say: next step`);
  expect((await command(VOICE, { page: "/papers" }, told(line(/\. Help:/), { text: "where am I", language: "en-IN" }))).reply).toContain(
    "You are on all papers. You can say: open the Transformer paper",
  );

  // The number said is the one in the paper's table for that design.
  const one = await command(VOICE, { page: TRANSFORMER }, told(line(/Set Heads .*to 1$/), { text: "use one head", language: "en-IN" }));
  const score = measured(play, { ...play.start, heads: 1 })!.values.bleu,
    was = measured(play, play.start)!.values.bleu;
  expect(one.act).toEqual({ pick: { ...play.start, heads: 1 } });
  expect(one.reply).toContain(`Translation score: ${score} BLEU, ${+(was - score).toFixed(2)} lower than the original.`);
  // Every setting on offer is one the paper has, and a setting the page made up is ignored.
  expect(
    can({ page: TRANSFORMER, pick: { heads: 7, wings: 2 } }).some(
      (c) => c.act.pick && (c.act.pick.wings !== undefined || c.act.pick.heads === 7),
    ),
  ).toBe(false);
  // A translation that loses the number is not said: the English is.
  const lost = await command(
    VOICE,
    { page: TRANSFORMER },
    { ...told(line(/Set Heads .*to 1$/)), put: async () => "एक हेड के साथ स्कोर कम है।" },
  );
  expect(lost.reply).toBe(one.reply);
  expect(lost.language).toBe("en-IN");

  const question = await command(
    VOICE,
    { page: TRANSFORMER },
    told(line(/Answer a question/), { text: "attention kya hota hai?", language: "hi-IN" }),
  );
  expect(question.act).toEqual({ ask: "attention kya hota hai?" });
  expect(question.say).toBeUndefined();
});

test("a sentence that differs only in its numbers borrows the known translation", () => {
  const words = { "Every dot is about 101 of them.": "हर बिंदु में लगभग 101 हैं।", "Layer 1 of 6": "6 में से परत 1", Open: "खोलें" };
  expect(worded(words, "Open")).toBe("खोलें");
  expect(worded(words, "Every dot is about 228 of them.")).toBe("हर बिंदु में लगभग 228 हैं।");
  // The translation moved the numbers, so putting new ones in by position would be wrong.
  expect(worded(words, "Layer 2 of 4")).toBeUndefined();
  expect(worded(words, "Close 2")).toBeUndefined();
});

test("the names a listener could not spell are found in a paper, commonest first", async () => {
  const { names } = await import("../lib/ask");
  const found = names([
    "We compare IndicBERT with MuRIL. The model uses wav2vec features.",
    "IndicBERT beats MuRIL on chrF++ and BLEU. IndicBERT is small. HiFi-GAN and HiFi-GAN again, with chrF++, BLEU and wav2vec. Once: FastPitch.",
  ]);
  expect(found[0]).toBe("IndicBERT");
  expect(found).toEqual(expect.arrayContaining(["MuRIL", "wav2vec", "chrF++", "BLEU", "HiFi-GAN"]));
  // Plain words, a word that opens a sentence, and a name used once are left out.
  expect(found).not.toContain("The");
  expect(found).not.toContain("model");
  expect(found).not.toContain("FastPitch");
});

test("a second model checks each quoted sentence, finds the one that says it when the first cited the wrong one, and otherwise calls them the closest the paper comes", async () => {
  const { answer, support } = await import("../lib/ask");
  const paper = [
    { page: 3, text: "We train the model to interact with the following tools." },
    { page: 9, text: "The model is trained to use Brave Search to answer questions about recent events." },
    { page: 12, text: "Results on the benchmark improve with scale across all the sizes we tried." },
  ];
  expect(support("It uses Brave Search for recent events.", paper)[0]).toBe(paper[1]);
  const ai = (sure: (n: number, text: string) => number) => ({
    identify: async () => ({ language: "en-IN", script: "Latn" }),
    listen: async () => ({ text: "", language: null }),
    translate: async (t: string) => t,
    think: async () => "SENTENCES: 1\nANSWER: It uses Brave Search for recent events.",
    check: async (state: string, asked: object) =>
      Object.fromEntries(
        Object.keys(asked).map((k) => [
          k,
          sure(+k.slice(1) + 1, state.split("\n").find((l) => l.startsWith(`${+k.slice(1) + 1}. `)) ?? ""),
        ]),
      ),
  });
  // The model cited sentence 1, which does not name the search engine. The sentence that does is found and shown in its place.
  const mended = await answer(
    paper,
    { question: "Which search engine does it use?" },
    ai((_, text) => (text.includes("Brave") ? 0.9 : 0.1)),
  );
  expect(mended.quotes).toEqual([paper[1]]);
  expect(mended.near).toBeUndefined();
  expect(mended.spoken).toContain("page 9");
  // No sentence states it: the sentences are kept, marked as the closest, and the voice says so before the reply.
  const close = await answer(
    paper,
    { question: "Which search engine does it use for images?" },
    ai(() => 0.1),
  );
  expect(close.quotes).toEqual([paper[0]]);
  expect(close.near).toBe(true);
  expect(close.spoken).toMatch(/^The paper does not say this directly/);
  expect(close.spoken).not.toContain("page");
  // A checker that does not answer leaves the answer as the first model gave it.
  const down = await answer(
    paper,
    { question: "Which search engine does it use, then?" },
    {
      ...ai(() => 0),
      check: async () => {
        throw new Error("down");
      },
    },
  );
  expect(down.quotes).toEqual([paper[0]]);
  expect(down.near).toBeUndefined();
});

test("a paper's points are its own sentences, checked: a copied sentence's digits are not choices, a repeated label is skipped, and a point no sentence states is left out", async () => {
  const { points } = await import("../lib/ask");
  const paper = [
    { page: 1, text: "Large models cost too much to run in real products." },
    { page: 1, text: "We introduce a small model that is cheap to run." },
    { page: 2, text: "It scored 71 on the test, above every larger model." },
    { page: 3, text: "Thanks to our 12 reviewers for their comments." },
  ];
  const found = await points(paper, {
    // The labels first come back with their descriptions, as 105B once did. The result line copies a sentence out after its number.
    think: async () =>
      "PROBLEM: the problem or gap the paper sets out to solve.\nPROBLEM: 1\nIDEA: 2, 9\n**METHOD:** 0\nRESULT: 3. It scored 71 on the test\nLIMITS: 4",
    check: async (state: string, asked: object) =>
      Object.fromEntries(Object.keys(asked).map((k) => [k, state.includes("reviewers") ? 0.05 : 0.9])),
  });
  expect(found).toEqual([
    { name: "The problem", quotes: [paper[0]] },
    { name: "The main idea", quotes: [paper[1]] },
    { name: "The main result", quotes: [paper[2]] },
  ]);
});

test("inside a model a voice moves through the steps, reads the one it is on, and reads the whole walk", async () => {
  const { walkStep } = await import("../lib/hear"),
    { STOPS } = await import("../lib/scene"),
    INSIDE = "/inside/diffusion",
    last = STOPS[INSIDE] - 1;
  // "Explain this step" reads the step they are on, in the speaker's language.
  const this1 = await command(VOICE, { page: INSIDE, at: "2" }, told(line(/Explain this step/)));
  expect(this1.act).toEqual({ at: "2" });
  expect(this1.say).toBe("/api/hear?walk=diffusion&part=2&language=hi-IN");
  expect((await command(VOICE, { page: INSIDE, at: "2" }, told(line(/the next step/)))).act).toEqual({ at: "3" });
  expect((await command(VOICE, { page: INSIDE, at: "2" }, told(line(/the previous step/)))).act).toEqual({ at: "1" });
  expect((await command(VOICE, { page: INSIDE, at: "2" }, told(line(/Start over/)))).act).toEqual({ at: "0" });
  expect((await command(VOICE, { page: INSIDE, at: "4" }, told(line(/Walk me through it/)))).act).toEqual({ at: "4", tour: ["5", "6"] });
  // At the end there is nowhere to go, and it says so. A step number that is not one is read as the first.
  const end = await command(VOICE, { page: INSIDE, at: String(last) }, told(line(/the next step/)));
  expect(end.act).toEqual({});
  expect(end.reply).toMatch(/last step/);
  expect(can({ page: INSIDE, at: "99" })[0].act).toEqual({});
  expect(can({ page: INSIDE, at: "x" })[0].act).toEqual({ at: "1" });
  // It can still take them anywhere else on the site.
  expect((await command(VOICE, { page: INSIDE, at: "2" }, told(line(/glossary/i)))).act).toEqual({ go: "/glossary" });
  // Every step of every walk has words to read, and nothing else can be asked for.
  for (const [page, steps] of Object.entries(STOPS))
    for (let n = 0; n < steps; n++) expect(await walkStep(page.split("/")[2], String(n))).toMatch(/^[A-Z0-9].{40,}/);
  expect(await walkStep("diffusion", "0")).toMatch(/^A cat walks in\. This is our own drawing\./);
  for (const [walk, part] of [
    ["diffusion", String(last + 1)],
    ["diffusion", "-1"],
    ["diffusion", "1.5"],
    ["../plays", "0"],
    ["constructor", "0"],
    [null, "0"],
    ["diffusion", null],
  ] as const)
    expect(await walkStep(walk, part)).toBeUndefined();
});

test("the plainest commands never reach the model, so it cannot send next step backwards", async () => {
  const play = PLAYS.find((p) => p.slug === "attention-is-all-you-need")!,
    trip = stops(play, play.start);
  // The model here always answers with the wrong line. Tried live on 27 December 2026: it sent "next step" to the previous step.
  const wrong = (heard: string) => ({
    ...told(line(/Open the glossary/), { text: heard, language: "hi-IN" }),
    think: async () => {
      throw new Error(`the model was asked about "${heard}"`);
    },
  });
  for (const heard of [
    "Next step.",
    "next",
    "Go to the next step",
    "continue",
    "Walk on",
    "aage badho",
    "अगला स्टेप",
    "आगे बढ़ो",
    "अगला चरण",
  ]) {
    expect((await command(VOICE, { page: TRANSFORMER, at: trip[1] }, wrong(heard))).act, heard).toEqual({ at: trip[2] });
    expect((await command(VOICE, { page: "/inside/graph", at: "1" }, wrong(heard))).act, heard).toEqual({ at: "2" });
  }
  for (const heard of ["Previous step", "go back", "Back.", "peeche jao", "पिछला स्टेप", "वापस जाओ"]) {
    expect((await command(VOICE, { page: TRANSFORMER, at: trip[1] }, wrong(heard))).act, heard).toEqual({ at: trip[0] });
    expect((await command(VOICE, { page: "/inside/graph", at: "1" }, wrong(heard))).act, heard).toEqual({ at: "0" });
  }
  // Anything less plain is still the model's to choose, and so is every command on a page with no steps.
  for (const [heard, page] of [
    ["what comes next in the paper?", TRANSFORMER],
    ["go back to the home page", "/inside/graph"],
    ["next", "/"],
    ["back", "/papers"],
  ])
    await expect(command(VOICE, { page, at: page === TRANSFORMER ? trip[1] : "1" }, wrong(heard)), heard).rejects.toThrow(
      "the model was asked",
    );
});

test("a sentence left in English is dropped from a Hindi reply, and nothing else is", () => {
  const hindi = "decoder में masking की जाती है जिससे वो आगे के positions को attend नहीं कर पाता।";
  expect(native(`${hindi} This allows the predictions for position i to depend only on the known outputs.`)).toBe(hindi);
  for (const kept of [
    `${hindi} BLEU 41.8.`,
    "Base model को 3.5 days में train किया गया। Error 3.57 percent था।",
    "The whole reply came back in English this time.",
    "Scaled dot-product attention with 8 heads vs. additive attention में फ़र्क speed का है।",
    "इस paper का नाम यह है। Attention Is All You Need.",
  ])
    expect(native(kept)).toBe(kept);
});

test("a busy Sarvam is asked again after a short wait, and nothing else is", async () => {
  const { think, identify } = await import("../lib/sarvam"),
    ok = { choices: [{ message: { content: "hello" }, finish_reason: "stop" }] };
  const run = async (codes: number[], ask: () => Promise<unknown>, after?: string) => {
      let calls = 0;
      vi.stubEnv("SARVAM_API_KEY", "test");
      vi.useFakeTimers();
      vi.stubGlobal("fetch", async () => {
        const status = codes[Math.min(calls++, codes.length - 1)];
        return new Response(JSON.stringify(status === 200 ? ok : {}), { status, headers: after ? { "retry-after": after } : {} });
      });
      const from = Date.now(),
        end = ask().then(
          (x) => String(x),
          (e: Error) => e.message,
        );
      await vi.runAllTimersAsync();
      const got = { end: await end, calls, waited: Date.now() - from };
      vi.useRealTimers();
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      return got;
    },
    hi = () => think([{ role: "user", content: "hi" }]);
  expect(await run([200], hi)).toEqual({ end: "hello", calls: 1, waited: 0 });
  for (const busy of [429, 503]) {
    const once = await run([busy, 200], hi);
    expect(once).toMatchObject({ end: "hello", calls: 2 });
    expect(once.waited).toBeLessThanOrEqual(1500);
  }
  const never = await run([429], hi);
  expect(never.calls).toBe(3);
  expect(never.end).toContain("answered 429");
  expect(never.waited).toBeLessThanOrEqual(4500);
  // A refused key or no credit will not pass, a wait longer than the time left is not begun, and Sarvam's own wait is kept to.
  for (const code of [401, 402, 500]) expect((await run([code, 200], hi)).calls).toBe(1);
  expect((await run([429, 200], hi, "60")).calls).toBe(1);
  expect((await run([429, 200], () => identify("नमस्ते"), "5")).calls).toBe(1);
  expect((await run([429, 200], hi, "5")).waited).toBe(5000);
});
