import { expect, test } from "vitest";
import { chosen, fit, lines, prompt } from "../lib/ask";

test("a paper becomes sentences with their pages, without fragments or references", () => {
  const got = lines([
    "Attention Is All You Need. An attention function can be described as mapping a query and a set of key-value pairs to an output. 3.3 Position-wise Networks In addition to attention sub-layers, each of the layers contains a fully connected network. Fig. 2 x = 3.1 + 4.2",
    "We trained on the standard WMT 2014 English-German dataset of about 4.5 million sentence pairs. References [1] Someone wrote a very long reference entry that should never be quoted to a learner.",
  ]);
  expect(got).toEqual([
    { page: 1, text: "An attention function can be described as mapping a query and a set of key-value pairs to an output." },
    { page: 1, text: "3.3 Position-wise Networks In addition to attention sub-layers, each of the layers contains a fully connected network." },
    { page: 2, text: "We trained on the standard WMT 2014 English-German dataset of about 4.5 million sentence pairs." },
  ]);
});

test("the model can only choose sentences that exist, and at most three", () => {
  expect(chosen("2, 9, 2, 1, 3, 4\nAttention maps a query to an output.", 5)).toEqual({ picks: [1, 0, 2], said: "Attention maps a query to an output." });
  expect(chosen("0\nNothing.", 5).picks).toEqual([]);
  expect(chosen("", 5)).toEqual({ picks: [], said: "" });
});

test("a long paper is cut to what fits, and the prompt numbers sentences from 1", () => {
  const long = Array.from({ length: 400 }, (_, i) => ({ page: 1 + (i >> 4), text: "x".repeat(300) }));
  expect(fit(long).length).toBe(200);
  expect(fit(long.slice(0, 10)).length).toBe(10);
  expect(prompt("What is it?", long.slice(0, 2), "hi-IN")[1].content).toContain("\n1. xxx");
});

test("a say link speaks only the text we signed, and only for five minutes", async () => {
  const { sayLink, sayRequest } = await import("../lib/ask");
  const link = new URL(sayLink("यह पेज 3 पर लिखा है।", "hi-IN", 1000), "http://x").searchParams;
  expect(sayRequest(link, 2000)).toEqual({ text: "यह पेज 3 पर लिखा है।", language: "hi-IN" });
  expect(sayRequest(link, 1000 + 300_001)).toBeUndefined();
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
