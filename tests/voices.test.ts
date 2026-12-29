import { afterEach, expect, test, vi } from "vitest";
import { LANGUAGES, speakStream, VOICES, type Language } from "../lib/sarvam";

afterEach(() => (vi.unstubAllGlobals(), vi.unstubAllEnvs(), vi.restoreAllMocks()));

/** Stands in for Sarvam: answers with these statuses in turn, and keeps the voice each call asked for. */
function sarvam(...statuses: number[]) {
  const asked: (string | undefined)[] = [];
  vi.stubEnv("SARVAM_API_KEY", "test");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    asked.push(JSON.parse(init.body as string).speaker);
    return new Response("sound", { status: statuses.shift() });
  });
  return asked;
}

test("every language is spoken by a voice made for it", async () => {
  for (const l of Object.keys(LANGUAGES) as Language[]) {
    const asked = sarvam(200);
    await speakStream("hello", l);
    expect(asked).toEqual([VOICES[l]]);
    // Bulbul's voice names say "or" for Odia, and the language code says "od".
    expect(VOICES[l].split("_")[1]).toBe(l === "od-IN" ? "or" : l.slice(0, 2));
  }
});

test("if Bulbul refuses the voice, its default one speaks", async () => {
  const asked = sarvam(400, 200);
  expect(await new Response(await speakStream("hello", "ta-IN")).text()).toBe("sound");
  expect(asked).toEqual([VOICES["ta-IN"], undefined]);
});

test("a refused key is not tried twice", async () => {
  const asked = sarvam(403);
  await expect(speakStream("hello", "ta-IN")).rejects.toThrow("403");
  expect(asked).toHaveLength(1);
});
