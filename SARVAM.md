# How this project uses Sarvam

For reviewers and for anyone building on the same APIs. Written 25 December 2026, from Sarvam's documentation as read that day and from our own calls.

## Products used

| Product | Model | Endpoint | Our function | Why we need it |
|---|---|---|---|---|
| Saaras, speech to text | `saaras:v4` | `POST /speech-to-text` | `listen` | A learner asks in the language they think in. Saaras turns that into text and tells us which language it was |
| Sarvam 105B, language model | `sarvam-105b` | `POST /v2/chat/completions` | `think` | Matches the question to the paper's own sentences, or to one action from a fixed list |
| Bulbul, text to speech | `bulbul:v4-flash` | `POST /text-to-speech` | `speak` | Reads the answer aloud in the language of the question |

All three functions are in [`lib/sarvam.ts`](lib/sarvam.ts). No other file calls Sarvam. The base address is `https://api.sarvam.ai` and the key is sent in the `api-subscription-key` header.

## What each call sends

**Saaras** (`listen`), as multipart form data:

| Field | Value | Reason |
|---|---|---|
| `file` | The recording, as WAV | |
| `model` | `saaras:v4` | The current model; needed for `keyterms` |
| `language_code` | `unknown` | Saaras detects the language, so the learner never picks one |
| `keyterms` | Optional list, such as "Transformer" and "attention" | Technical words are the likeliest to be misheard |

We read `transcript` and `language_code` from the reply.

**Sarvam 105B** (`think`), as JSON:

| Field | Value | Reason |
|---|---|---|
| `model` | `sarvam-105b` | |
| `messages` | A system instruction and the learner's question | |
| `temperature` | `0` | The same question should get the same choice |
| `max_tokens` | `1024` | A choice is short; the limit also covers reasoning tokens |
| `reasoning_effort` | `none` | With reasoning on, a one-sentence translation spent every token thinking and returned no text |

We read `choices[0].message.content`, and treat an empty reply as an error.

**Bulbul** (`speak`), as JSON:

| Field | Value | Reason |
|---|---|---|
| `text` | The reply, up to 2,500 characters | |
| `language_code` | `en-IN` or `hi-IN` | Matches the language Saaras detected |
| `model` | `bulbul:v4-flash` | The model Sarvam recommends for new work |
| `speaker` | Optional, such as `ritu_hi_edtech` | Left out, Bulbul picks its default voice |

We decode `audios[0]` from base64 into a WAV file.

## What we measured on day 1

`npm run try-sarvam` sends a sentence through the full loop: Bulbul speaks it, Saaras transcribes that audio, and Sarvam 105B is asked to pick one of two actions. Run on 25 December 2026:

| Bulbul said | Saaras heard | Language detected |
|---|---|---|
| What does this paper say about attention? | What does this paper say about attention? | `en-IN` |
| यह पेपर अटेंशन के बारे में क्या कहता है? | यह पेपर अटेंशन के बारे में क्या कहता है? | `hi-IN` |

Asked to reply with one word, "quiz" or "explain", to "Test me on this paper", Sarvam 105B chose "quiz".

This is one run with a synthetic voice in a silent room. It shows the three calls work together. It does not show how Saaras handles a real person, an accent, background noise or a sentence that mixes Hindi and English. That test, with recorded human speech, is still to do.

## What a request should cost

Worked out from Sarvam's published pay-as-you-go prices, read on 25 December 2026. These are estimates, not measurements.

| Call | Published price | In one spoken request | Estimated cost |
|---|---|---|---|
| Saaras | ₹0.49 a minute, billed by the second | A 10-second question | ₹0.08 |
| Sarvam 105B | ₹10 per million tokens in, ₹25 per million out | About 1,500 tokens in, 200 out | ₹0.02 |
| Bulbul v4 Flash | ₹2.00 per 1,000 characters | A 300-character answer | ₹0.60 |
| **Total** | | | **about ₹0.70** |

Speaking the answer is most of the cost, so answers stay short and audio that never changes will be stored and reused.

## Limits we design around

From Sarvam's documentation, pay-as-you-go plan, read on 25 December 2026.

| Limit | Value | What we do |
|---|---|---|
| Saaras audio length | 30 seconds a request | Recordings stop at 15 seconds |
| Bulbul text length | 2,500 characters a request | Replies are a few sentences |
| Saaras and Bulbul rate | 150 requests a minute each | A cap per visitor and per day sits well below this (planned) |
| Sarvam 105B rate | 60 requests a minute | The same cap (planned) |
| Empty credit | Calls return 402 | The page falls back to text and says voice is unavailable (planned) |

## The key

- Read from the `SARVAM_API_KEY` environment variable, on the server only.
- Never sent to the browser, never written to a log: failed calls have the key removed from their error text.
- `.env` is ignored by git. `.env.example` holds the variable name with no value.
- `npm run check-key` fails if a key is in any file git could commit, and runs before every build.

## Planned next

| Feature | Sarvam feature it will use |
|---|---|
| Choosing one action from a fixed list | Sarvam 105B with `tools` or a `json_schema` response format, so the reply can only be a valid action |
| Hearing technical words correctly | Saaras `keyterms`, filled from the open paper's own vocabulary |
| Sentences that mix Hindi and English | Saaras `mode`, comparing `transcribe` with `codemix` on recorded speech |
| Reading a section aloud | Bulbul, in pieces of up to 2,500 characters |

## Notes for the Sarvam team

Small things we noticed while integrating. Each is from one day of use.

- The round trip from Bulbul to Saaras returned the exact sentence in both English and Hindi, punctuation included.
- Saaras detected `en-IN` and `hi-IN` correctly with `language_code` set to `unknown`.
- Sarvam 105B's one-word reply began with a line break, so we trim replies before using them.
- Sarvam 105B returned empty `content` with `finish_reason: length` when asked to translate one sentence, at the default reasoning effort and again at `low` with 2,048 tokens. With `reasoning_effort: none` it answered in about a second. A note in the docs that short tasks may need reasoning turned off would have saved us time.
- Bulbul v4 Flash voice names carry the language and style, such as `ritu_hi_edtech`. We found the list in the error reply for a wrong name, not in the docs page we read.
