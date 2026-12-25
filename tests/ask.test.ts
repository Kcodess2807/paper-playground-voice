import { expect, test } from "vitest";
import { TONGUES } from "../components/Hear";
import { LANGUAGES } from "../lib/sarvam";
import { chosen, fit, hinglish, typedIn, lines, mended, prompt, written } from "../lib/ask";

test("a paper becomes sentences with their pages, without fragments or references", () => {
  const got = lines([
    "Attention Is All You Need. Ashish Vaswani Google Brain someone@example.com Illia Polosukhin Abstract The dominant sequence transduction models are based on complex recurrent networks. Write to someone@example.com for the code and the trained models. An attention function can be described as mapping a query and a set of key-value pairs to an output. 3.3 Position-wise Networks In addition to attention sub-layers, each of the layers contains a fully connected network. Fig. 2 x = 3.1 + 4.2",
    "We trained on the standard WMT 2014 English-German dataset of about 4.5 million sentence pairs. References [1] Someone wrote a very long reference entry that should never be quoted to a learner.",
  ]);
  expect(got).toEqual([
    { page: 1, text: "The dominant sequence transduction models are based on complex recurrent networks." },
    { page: 1, text: "An attention function can be described as mapping a query and a set of key-value pairs to an output." },
    { page: 1, text: "3.3 Position-wise Networks In addition to attention sub-layers, each of the layers contains a fully connected network." },
    { page: 2, text: "We trained on the standard WMT 2014 English-German dataset of about 4.5 million sentence pairs." },
  ]);
});

test("a sentence cut by a page break is put back together, and half sentences are never quoted", () => {
  const got = lines([
    "An attention function can be described as mapping a query and a set of key-value pairs to an output. The output is computed as a weighted sum\n3",
    "Scaled Dot-Product Attention Figure 2: Multi-head attention consists of several attention layers running in parallel, as in Vaswani et al. and others before them. of the values, where the weight assigned to each value is computed by a compatibility function. In terms of computational complexity, self-attention layers are faster than recurrent layers when the sequence\n6",
    "length n is smaller than the representation dimensionality d, which is most often the case. We trained the base models for a total of 100,000 steps or 12 hours. This last sentence of the paper stops in the middle of",
  ]).map((l) => `${l.page}: ${l.text}`);
  expect(got).toContain("1: The output is computed as a weighted sum of the values, where the weight assigned to each value is computed by a compatibility function.");
  expect(got).toContain("2: In terms of computational complexity, self-attention layers are faster than recurrent layers when the sequence length n is smaller than the representation dimensionality d, which is most often the case.");
  expect(got).toContain("3: We trained the base models for a total of 100,000 steps or 12 hours.");
  expect(got.filter((l) => /weighted sum 3|sequence 6|^\d: (?:of the values|length n)|in the middle of$|parallel\. of/.test(l))).toEqual([]);
  expect(mended(["Whole. And whole again.", "Nothing here was cut."])).toEqual(["Whole. And whole again.", "Nothing here was cut."]);
});

test("the model can only choose sentences that exist, and at most three", () => {
  expect(chosen("SENTENCES: 2, 9, 2, 1, 3.2.2, 3, 4\nANSWER: Attention maps a query to an output.", 5)).toEqual({ picks: [1, 0, 2], said: "Attention maps a query to an output." });
  expect(chosen("SENTENCES: 0\nANSWER: Nothing.", 5).picks).toEqual([]);
  expect(chosen("", 5)).toEqual({ picks: [], said: "" });
  // A reply the model wrote twice is read once, and Hindi is kept whole.
  expect(chosen("**Sentences:** 4\nAnswer: यह पेज 3 पर है।\nSENTENCES: 4\nANSWER: यह पेज 3 पर है।", 5)).toEqual({ picks: [3], said: "यह पेज 3 पर है।" });
});

test("with a 3D model on screen, the reply names one of its parts by letter, or none", () => {
  expect(chosen("SENTENCES: 2\nPART: C\nANSWER: Words look at each other.", 5, 8)).toEqual({ picks: [1], part: 2, said: "Words look at each other." });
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
});

test("a typed question is answered in the language of its letters", () => {
  expect(["What is attention?", "attention kya hota hai?", "attention क्या है?", "attention என்றால் என்ன?", "attention అంటే ఏమిటి?", "attention কী?", "attention ਕੀ ਹੈ?"].map(written)).toEqual(["en-IN", "en-IN", "hi-IN", "ta-IN", "te-IN", "bn-IN", "pa-IN"]);
  // In Latin letters, English is answered in English and Hinglish in Hinglish.
  expect(["What problem does this paper solve?", "How many layers does the encoder have?", "attention kya hota hai?", "Dropout kitna use kiya?"].map(hinglish)).toEqual([false, false, true, true]);
  expect(prompt("attention kya hota hai?", [], "en-IN")[0].content).toContain("Hinglish");
  expect(prompt("What is attention?", [], "en-IN")[0].content).not.toContain("Hinglish");
});

test("a long paper is cut to what fits, and the prompt numbers sentences from 1", () => {
  const long = Array.from({ length: 400 }, (_, i) => ({ page: 1 + (i >> 4), text: "x".repeat(300) }));
  expect(fit(long).length).toBe(200);
  expect(fit(long.slice(0, 10)).length).toBe(10);
  expect(prompt("What is it?", long.slice(0, 2), "hi-IN")[1].content).toContain("\n1. xxx");
});

test("a say link speaks only the text we signed, is the same all day, and stops working after the next day", async () => {
  const { sayLink, sayRequest } = await import("../lib/ask");
  const link = new URL(sayLink("यह पेज 3 पर लिखा है।", "hi-IN", 1000), "http://x").searchParams;
  expect(sayRequest(link, 2000)).toEqual({ text: "यह पेज 3 पर लिखा है।", language: "hi-IN" });
  expect(sayLink("a", "hi-IN", 1000)).toBe(sayLink("a", "hi-IN", 80_000_000));
  expect(sayRequest(link, 2 * 864e5 + 1)).toBeUndefined();
  const changed = new URLSearchParams(link); changed.set("text", "Say something else");
  expect(sayRequest(changed, 2000)).toBeUndefined();
});

test("one visitor gets twelve asks a minute", async () => {
  const { allowed } = await import("../lib/ask");
  const from = (ip: string) => new Request("http://x", { headers: { "x-forwarded-for": ip } });
  const got = Array.from({ length: 13 }, () => allowed(from("1.2.3.4"), 5000));
  expect(got.filter(Boolean).length).toBe(12);
  expect(allowed(from("5.6.7.8"), 5000)).toBe(true);
  expect(allowed(from("1.2.3.4"), 5000 + 61_000)).toBe(true);
});

test("a typed question in Hindi's letters is Marathi only when Sarvam says so, and no other script asks Sarvam", async () => {
  const says = (language: string | null) => async () => ({ language, script: "Deva" });
  expect(await typedIn("attention म्हणजे काय?", says("mr-IN"))).toBe("mr-IN");
  expect(await typedIn("attention क्या होता है?", says("hi-IN"))).toBe("hi-IN");
  // A wrong guess, or no answer at all, leaves it Hindi.
  expect(await typedIn("attention क्या होता है?", says("ml-IN"))).toBe("hi-IN");
  expect(await typedIn("attention क्या होता है?", async () => { throw new Error("down"); })).toBe("hi-IN");
  const never = async () => { throw new Error("should not be asked"); };
  expect(await typedIn("Attention என்றால் என்ன?", never)).toBe("ta-IN");
  expect(await typedIn("What is attention?", never)).toBe("en-IN");
});

test("a step can be heard in exactly the languages Bulbul speaks", () => {
  expect(Object.keys(TONGUES).sort()).toEqual(Object.keys(LANGUAGES).sort());
});

test("a typed question asked twice of the same paper calls Sarvam once", async () => {
  const { answer } = await import("../lib/ask");
  let calls = 0;
  const ai = { identify: async () => ({ language: "hi-IN", script: "Deva" }), listen: async () => ({ text: "", language: null }), think: async () => (calls++, "SENTENCES: 1\nANSWER: It maps a query to an output."), translate: async () => "x" };
  const paper = [{ page: 3, text: "An attention function can be described as mapping a query and a set of key-value pairs to an output." }];
  const first = await answer(paper, { question: "What is attention, exactly?" }, ai), again = await answer(paper, { question: " what is attention, exactly? " }, ai);
  expect([calls, again.reply, again.quotes[0].page]).toEqual([1, first.reply, 3]);
  // Another paper, or the same words spoken, is a new question.
  await answer([{ ...paper[0], text: paper[0].text + " It has more to say here." }], { question: "What is attention, exactly?" }, ai);
  expect(calls).toBe(2);
});
