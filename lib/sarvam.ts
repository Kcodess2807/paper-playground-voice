// The only file that talks to Sarvam. It runs on the server: the key is read
// from an environment variable with no NEXT_PUBLIC_ prefix, so Next.js never
// puts it in code sent to the browser.

const BASE = "https://api.sarvam.ai";

export type Language = "en-IN" | "hi-IN";
export type Message = { role: "system" | "user" | "assistant"; content: string };

async function call(path: string, init: RequestInit) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set. Copy .env.example to .env and add your key.");
  const res = await fetch(BASE + path, {
    ...init,
    headers: { ...init.headers, "api-subscription-key": key },
  });
  if (!res.ok) {
    const body = (await res.text()).split(key).join("[key]").slice(0, 300);
    throw new Error(`Sarvam ${path} answered ${res.status}: ${body}`);
  }
  return res.json();
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** Saaras, speech to text. Takes up to 30 seconds of audio and finds the language itself. */
export async function listen(audio: Blob, keyterms: string[] = []) {
  const form = new FormData();
  form.append("file", audio, "speech.wav");
  form.append("model", "saaras:v4");
  form.append("language_code", "unknown");
  if (keyterms.length) form.append("keyterms", JSON.stringify(keyterms));
  const r = await call("/speech-to-text", { method: "POST", body: form });
  return { text: r.transcript as string, language: r.language_code as string | null };
}

/** Sarvam 105B, the language model. Returns its reply as text. */
export async function think(messages: Message[]) {
  // Reasoning is off. The token limit also covers reasoning, and with it on, a one-sentence
  // translation spent all 2,048 tokens thinking and returned nothing. Off, it answers in a second.
  const r = await call(
    "/v2/chat/completions",
    json({ model: "sarvam-105b", messages, temperature: 0, max_tokens: 1024, reasoning_effort: "none" }),
  );
  const { message, finish_reason } = r.choices[0];
  const text = ((message.content ?? "") as string).trim();
  if (!text) throw new Error(`Sarvam 105B returned no text (finish_reason: ${finish_reason}).`);
  return text;
}

/** Bulbul, text to speech. Takes up to 2,500 characters and returns a WAV file. A speaker is optional. */
export async function speak(text: string, language: Language, speaker?: string) {
  const r = await call(
    "/text-to-speech",
    json({ text, language_code: language, model: "bulbul:v4-flash", speaker }),
  );
  return Buffer.from(r.audios[0] as string, "base64");
}
