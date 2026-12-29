// The only file that talks to Sarvam. It runs on the server: the key is read
// from an environment variable with no NEXT_PUBLIC_ prefix, so Next.js never
// puts it in code sent to the browser.

const BASE = "https://api.sarvam.ai";

/** The languages Bulbul speaks, which are the ones a learner can be answered in. */
export const LANGUAGES = {
  "en-IN": "English",
  "hi-IN": "Hindi",
  "bn-IN": "Bengali",
  "gu-IN": "Gujarati",
  "kn-IN": "Kannada",
  "ml-IN": "Malayalam",
  "mr-IN": "Marathi",
  "od-IN": "Odia",
  "pa-IN": "Punjabi",
  "ta-IN": "Tamil",
  "te-IN": "Telugu",
} as const;
export type Language = keyof typeof LANGUAGES;

/** Who speaks each language. With no voice named, Bulbul reads all of them in one very deep Hindi and English advertising voice. */
export const VOICES: Record<Language, string> = {
  "en-IN": "aparna_en_edtech",
  "hi-IN": "ritu_hi_customer_warm",
  "bn-IN": "roopa_bn_conversational",
  "gu-IN": "pooja_gu_conversational",
  "kn-IN": "sahana_kn_customer",
  "ml-IN": "anagha_ml_companion",
  "mr-IN": "ishita_mr_conversational",
  "od-IN": "rashmita_or_companion",
  "pa-IN": "anand_pa_conversation",
  "ta-IN": "thenmozhi_ta_customer",
  "te-IN": "sravani_te_companion",
};
export type Message = { role: "system" | "user" | "assistant"; content: string };

async function call(
  path: string,
  init: RequestInit,
  /** Milliseconds before we give up, waits and second tries included. */ limit = 30_000,
) {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set. Copy .env.example to .env and add your key.");
  // Sarvam usually answers in a few seconds. Without a limit, one stuck call would leave the learner waiting for ever.
  const signal = AbortSignal.timeout(limit),
    end = Date.now() + limit;
  const send = () =>
    fetch(BASE + path, {
      ...init,
      signal,
      headers: { ...init.headers, "api-subscription-key": key },
    });
  // A connection that fails to open is tried once more. A call that ran out of time is not, because the learner has waited long enough.
  const open = () =>
    send().catch((e: Error) => {
      if (e.name === "TimeoutError") throw e;
      return send();
    });
  let res = await open();
  // "Too many requests" and "too busy" pass quickly: Sarvam gives our allowance back a little every second (60 calls a minute for 105B on the smallest plan).
  // So we wait about a second, then about two, and longer if Sarvam says so. The waits differ by chance, so that people turned away together do not all come back together.
  // ponytail: this smooths a short rush. If more people ask than the plan allows for minutes on end, they still see the message, and the cure is a bigger plan.
  for (const pause of [1000, 2000]) {
    if (res.status !== 429 && res.status !== 503) break;
    const wait = Math.max(pause * (1 + Math.random() / 2), (Number(res.headers.get("retry-after")) || 0) * 1000);
    if (Date.now() + wait >= end) break;
    await new Promise((r) => setTimeout(r, wait));
    res = await open();
  }
  if (!res.ok) {
    const body = (await res.text()).split(key).join("[key]").slice(0, 300);
    throw new Error(`Sarvam ${path} answered ${res.status}: ${body}`);
  }
  return res;
}

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

/** Saaras, speech to text. Takes up to 30 seconds of audio and finds the language itself. */
export async function listen(audio: Blob, keyterms: string[] = []) {
  const form = new FormData();
  // A browser records WebM or MP4, not WAV, and the file name tells Saaras which.
  // It also refuses the label browsers use, "audio/webm;codecs=opus", but takes plain "audio/webm".
  const type = audio.type.split(";")[0];
  form.append("file", new Blob([audio], { type }), `speech.${/webm|mp4|ogg|mpeg/.exec(type)?.[0] ?? "wav"}`);
  form.append("model", "saaras:v4");
  form.append("language_code", "unknown");
  if (keyterms.length) form.append("keyterms", JSON.stringify(keyterms));
  const r = await (await call("/speech-to-text", { method: "POST", body: form })).json();
  return { text: r.transcript as string, language: r.language_code as string | null };
}

/**
 * Dictate, speech to finished text. It is given a paper's own names, and writes them the paper's way: in our trial of spoken
 * questions it wrote 11 of 14 such names right ("IndicBERT", "chrF++"), where Saaras given the same names wrote 6. It also drops
 * the "um" and the false start. If Dictate cannot be reached, Saaras hears the clip instead, so a question is never lost.
 */
export async function dictate(audio: Blob, names: string[] = []) {
  const form = new FormData(),
    type = audio.type.split(";")[0];
  form.append("file", new Blob([audio], { type }), `speech.${/webm|mp4|ogg|mpeg/.exec(type)?.[0] ?? "wav"}`);
  if (names.length) form.append("vocabulary", JSON.stringify(names.slice(0, 1000).map((word) => ({ word }))));
  form.append("context", JSON.stringify({ text: "A learner is asking about, or explaining, a machine learning research paper." }));
  try {
    const r = await (await call("/v2/dictate", { method: "POST", body: form })).json();
    if (!r.text?.trim()) throw new Error("Dictate returned no text.");
    // Dictate writes Odia as "or-IN", the rest of Sarvam as "od-IN".
    return { text: r.text as string, language: ((r.language_code as string | null) ?? null)?.replace("or-IN", "od-IN") ?? null };
  } catch (e) {
    console.error("Dictate did not answer, so Saaras heard this clip:", (e as Error).message);
    return listen(audio, names.slice(0, 100));
  }
}

/**
 * Language identification. Says which language a text is written in. It tells Marathi from Hindi, which share
 * their letters. It is unsure of very short English: the one word "transformer" came back as Malayalam.
 */
export async function identify(text: string) {
  // It answers in about half a second. A question waits for it, so it gets little time.
  const r = await (await call("/text-lid", json({ input: text }), 4_000)).json();
  return { language: r.language_code as string | null, script: r.script_code as string | null };
}

/**
 * Sarvam Prism, the decision model, through Token Factory. It is asked yes-or-no questions about one text and gives, for each,
 * how likely the answer is yes, from 0 to 1. It writes nothing, so there is no reply to read wrongly.
 */
export async function decide(
  state: string,
  questions: Record<string, { instructions: string; criteria?: { true: string; false: string } }>,
) {
  const asked = Object.fromEntries(Object.entries(questions).map(([id, q]) => [id, { type: "noul", ...q }]));
  const r = await (await call("/v2/systemone", json({ model: "sarvam-prism", state, questions: asked }), 20_000)).json();
  return Object.fromEntries(Object.keys(questions).map((id) => [id, Number(r.answers?.[id]?.noul)])) as Record<string, number>;
}

/** Sarvam 105B, the language model. Returns its reply as text. */
export async function think(
  messages: Message[],
  /** Let the model reason before it answers. Slower by seconds, so only where a quick answer was measured to be wrong too often. */ careful = false,
) {
  // Reasoning is off. The token limit also covers reasoning, and with it on, a one-sentence
  // translation spent all 2,048 tokens thinking and returned nothing. Off, it answers in a second.
  const r = await (
    await call(
      "/v2/chat/completions",
      json({
        model: "sarvam-105b",
        messages,
        temperature: 0,
        max_tokens: careful ? 4096 : 1024,
        reasoning_effort: careful ? "low" : "none",
      }),
    )
  ).json();
  const { message, finish_reason } = r.choices[0];
  const text = ((message.content ?? "") as string).trim();
  if (!text) throw new Error(`Sarvam 105B returned no text (finish_reason: ${finish_reason}).`);
  return text;
}

/**
 * Mayura, translation. Puts an English sentence of up to 1,000 characters into an Indian language.
 * In the "code-mixed" style it keeps technical words such as attention and query in English, the way
 * students say them. The "formal" style turned attention into the everyday Hindi word for paying attention.
 * Into English it is Sarvam Translate instead: Mayura dropped a whole sentence of a spoken Hindi explanation, and in our
 * trial (scripts/try-back.ts hindi) explanations marked from Sarvam Translate's English got 102 of 104 steps right, from
 * Mayura's 98, and marked in Hindi as they were said 100.
 */
export async function translate(
  text: string,
  to: Language,
  /** The language the text is in, when it is not English. */ from: Language = "en-IN",
) {
  // It usually takes a second or two. It only adds to an answer that is already found, so it gets less time than the other calls.
  const r = await (
    await call(
      "/translate",
      json({
        input: text,
        source_language_code: from,
        target_language_code: to,
        ...(to === "en-IN" ? { model: "sarvam-translate:v1" } : { model: "mayura:v1", mode: "code-mixed" }),
      }),
      8_000,
    )
  ).json();
  if (!r.translated_text) throw new Error("Sarvam returned no translation.");
  return r.translated_text as string;
}

/** Bulbul, text to speech. Takes up to 2,500 characters and returns a WAV file. A speaker is optional. */
export async function speak(text: string, language: Language, speaker?: string) {
  const r = await (await call("/text-to-speech", json({ text, language_code: language, model: "bulbul:v4-flash", speaker }))).json();
  return Buffer.from(r.audios[0] as string, "base64");
}

/**
 * Bulbul again, but the sound is passed on as MP3 while it is still being made, so a learner hears the
 * first words in about a second. On 25 December 2026 the whole-file call above took 16 to 30 seconds
 * for one sentence, and this one finished in 2 to 8.
 */
export async function speakStream(text: string, language: Language) {
  const say = (speaker?: string) =>
    call("/text-to-speech/stream", json({ text, language_code: language, model: "bulbul:v4-flash", output_audio_bitrate: "64k", speaker }));
  const res = await say(VOICES[language]).catch((e: Error) => {
    // If Sarvam ever drops a voice, its default one speaks instead. A call that ran out of time or was turned away as busy is not made again.
    if (!/answered (400|404|422|500)/.test(e.message)) throw e;
    console.error("Bulbul refused a voice, so its default one spoke:", e.message);
    return say();
  });
  return res.body!;
}
