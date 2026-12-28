import { beforeEach, expect, test, vi } from "vitest";

// The routes as a browser meets them. Sarvam is played by these, so nothing is spent.
const ai = vi.hoisted(() => ({
  dictate: vi.fn(),
  listen: vi.fn(),
  think: vi.fn(),
  translate: vi.fn(),
  decide: vi.fn(),
  identify: vi.fn(),
  speakStream: vi.fn(),
}));
vi.mock("../lib/sarvam", async (real) => ({ ...(await real<object>()), ...ai }));
import { POST as ask } from "../app/api/ask/route";
import { POST as back } from "../app/api/back/route";
import { POST as go } from "../app/api/go/route";
import { GET as hear } from "../app/api/hear/route";
import { GET as say } from "../app/api/say/route";

const PAGES = JSON.stringify(["The Transformer relies entirely on attention to draw global dependencies between input and output."]);
let visitor = 0;
const post = (fields: Record<string, string | Blob>, headers = {}) => {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.set(k, v);
  return new Request("http://site.test/api", { method: "POST", body, headers: { "x-forwarded-for": `10.0.0.${visitor}`, ...headers } });
};
const sent = async (r: Response) =>
  (await r.text())
    .trim()
    .split("\n")
    .map((l) => JSON.parse(l));
const speech = () => new Blob(["sound"], { type: "audio/webm" });

beforeEach(() => {
  visitor++;
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  ai.think.mockResolvedValue("SENTENCES: 1\nANSWER: यह जवाब है।");
  ai.dictate.mockResolvedValue({ text: "यह क्या है?", language: "hi-IN" });
  ai.decide.mockResolvedValue({ s0: 1 });
  ai.translate.mockResolvedValue("अनुवाद");
});

test("a request that is not whole is refused before anything is spent", async () => {
  expect((await ask(post({ pages: "not json", question: "why?" }))).status).toBe(400);
  expect((await ask(post({ pages: "[]", question: "why?" }))).status).toBe(400);
  expect((await ask(post({ pages: PAGES }))).status).toBe(400);
  expect((await ask(post({ pages: PAGES, question: "why?" }, { "content-length": "4000000" }))).status).toBe(413);
  expect((await back(post({ text: "It looks at every word.", paper: "resnet" }))).status).toBe(400);
  expect((await back(post({ text: "x", points: "[]" }))).status).toBe(400);
  expect((await go(post({ text: "next" }))).status).toBe(400);
  expect((await go(post({ here: '{"page":"/"}' }))).status).toBe(400);
  for (const model of [ai.dictate, ai.think, ai.translate]) expect(model).not.toHaveBeenCalled();
});

test("only a step we wrote and a link we signed can be spoken", async () => {
  expect((await hear(new Request("http://site.test/api/hear?paper=resnet&part=nothing&language=hi-IN"))).status).toBe(404);
  expect((await say(new Request("http://site.test/api/say?text=hello&language=en-IN&until=9999999999999&mark=x"))).status).toBe(403);
  expect(ai.speakStream).not.toHaveBeenCalled();
});

test("another website cannot ask, and one visitor can ask twelve times a minute", async () => {
  expect((await ask(post({ pages: PAGES, question: "why?" }, { origin: "http://other.test" }))).status).toBe(429);
  expect(ai.think).not.toHaveBeenCalled();
  const got = [];
  for (let i = 0; i < 13; i++) got.push((await ask(post({ pages: PAGES, question: "why?" }))).status);
  expect(got).toEqual([...Array(12).fill(200), 429]);
});

test("a spoken question comes back in three lines", async () => {
  const got = await sent(await ask(post({ pages: PAGES, audio: speech() })));
  expect(got.map((l) => [l.heard, l.reply, l.quotes?.[0].translated])).toEqual([
    ["यह क्या है?", undefined, undefined],
    ["यह क्या है?", "यह जवाब है।", undefined],
    ["यह क्या है?", "यह जवाब है।", "अनुवाद"],
  ]);
});

test("a fault before the first line has its own status, and one after it is the last line", async () => {
  ai.dictate.mockResolvedValue({ text: "", language: null });
  expect((await ask(post({ pages: PAGES, audio: speech() }))).status).toBe(400);
  ai.dictate.mockResolvedValue({ text: "यह क्या है?", language: "hi-IN" });
  ai.think.mockRejectedValue(new Error("Sarvam answered 402: no credit"));
  const r = await ask(post({ pages: PAGES, audio: speech() }));
  expect(r.status).toBe(200);
  expect((await sent(r)).at(-1).problem).toMatch(/credit has run out/);
});

test("someone who leaves halfway causes no fault, and the work is finished", async () => {
  ai.think.mockImplementation(async () => {
    await new Promise((r) => setTimeout(r, 30));
    return "SENTENCES: 1\nANSWER: यह जवाब है।";
  });
  const reader = (await ask(post({ pages: PAGES, audio: speech() }))).body!.getReader();
  await reader.read();
  await reader.cancel();
  await vi.waitFor(() => expect(ai.translate).toHaveBeenCalled());
  await new Promise((r) => setTimeout(r, 20));
  expect(console.error).not.toHaveBeenCalled();
});

test("a plain spoken command acts first and speaks second", async () => {
  ai.listen.mockResolvedValue({ text: "पेपर दिखाओ", language: "hi-IN" });
  ai.think.mockResolvedValue("1. Open the home page");
  const got = await sent(await go(post({ audio: speech(), here: '{"page":"/papers"}' })));
  expect(got.map((l) => [l.act.go, l.reply])).toEqual([
    ["/", undefined],
    ["/", "अनुवाद"],
  ]);
});
