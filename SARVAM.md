# How this project uses Sarvam

For reviewers and for anyone building on the same APIs. Written 25 December 2026, from Sarvam's documentation as read that day and from our own calls.

![You ask out loud. Saaras hears the question. Sarvam 105B finds the sentence the authors wrote. Mayura puts that sentence into your language. Bulbul says the answer back.](docs/flow.svg)

## Products used

| Product | Model | Endpoint | Our function | Why we need it |
|---|---|---|---|---|
| Dictate, speech to finished text | none to choose | `POST /v2/dictate` | `dictate` | Hears a question or an explanation. It is given the names the paper uses, so it writes "IndicBERT" and "chrF++" the paper's way, and it tells us which language was spoken |
| Saaras, speech to text | `saaras:v4` | `POST /speech-to-text` | `listen` | Hears a short command on any page, and hears a question or an explanation if Dictate cannot be reached |
| Sarvam 105B, language model, on Token Factory | `sarvam-105b` | `POST /v2/chat/completions` | `think` | Matches the question to the paper's own sentences, or to one action from a fixed list, and decides the steps of an explanation that Sarvam Prism was unsure of. It also put the site's own menus, buttons and headings into the ten languages, once |
| Sarvam Prism, yes-or-no questions about a text, on Token Factory | `sarvam-prism` | `POST /v2/systemone` | `decide` | Marks every step of an explanation at once, in about a third of a second, and says how sure it is of each. Checks every sentence quoted as a paper's answer, in about a tenth of a second |
| Mayura, translation | `mayura:v1` | `POST /translate` | `translate` | The paper is in English. The sentence that answers best is also shown in the learner's language |
| Sarvam Translate, translation | `sarvam-translate:v1` | `POST /translate` | `translate`, into English | Puts a learner's own explanation into English before it is marked, so every language is marked the same way |
| Language Identification | none to choose | `POST /text-lid` | `identify` | Hindi and Marathi are written in the same letters. For a typed question in those letters, this says which of the two it is |
| Bulbul, text to speech | `bulbul:v4-flash` | `POST /text-to-speech` and `/text-to-speech/stream` | `speak`, `speakStream` | Reads the answer aloud in the language of the question |

All of these functions are in [`lib/sarvam.ts`](lib/sarvam.ts). No other file calls Sarvam. The base address is `https://api.sarvam.ai` and the key is sent in the `api-subscription-key` header.

Token Factory is Sarvam's service for calling language models, Sarvam 105B among them, on the `/v2` chat completions address with the same key and credits. Every `think` and `decide` call goes through it. We use two models there, `sarvam-105b` and `sarvam-prism`.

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
| `language_code` | One of eleven, such as `hi-IN`, `ta-IN` or `en-IN` | Matches the language Saaras detected |
| `model` | `bulbul:v4-flash` | The model Sarvam recommends for new work |
| `speaker` | Optional, such as `ritu_hi_edtech` | Left out, Bulbul picks its default voice |

We decode `audios[0]` from base64 into a WAV file.

**Mayura** (`translate`), as JSON to `/translate`:

| Field | Value | Reason |
|---|---|---|
| `input` | One sentence of the paper, 40 to 500 characters | The model takes up to 1,000 |
| `source_language_code` | `en-IN` | The papers are in English |
| `target_language_code` | The language Saaras detected, such as `ta-IN` | |
| `model` | `mayura:v1` | It has the colloquial styles. `sarvam-translate:v1` is formal only |
| `mode` | `code-mixed` | Keeps technical words in English. See the comparison below |

We read `translated_text` from the reply. The same sentence in three styles, on 25 December 2026:

| Model and style | "An attention function can be described as mapping a query and a set of key-value pairs to an output …" |
|---|---|
| `mayura:v1`, `formal` | एक ध्यान फ़ंक्शन को एक क्वेरी और की-वैल्यू जोड़ियों के एक सेट को एक आउटपुट में मैप करने के रूप में वर्णित किया जा सकता है … |
| `sarvam-translate:v1` | एक अटेंशन फंक्शन को एक क्वेरी और कुंजी-मान युग्मों के एक सेट को एक आउटपुट पर मैप करने के रूप में वर्णित किया जा सकता है … |
| `mayura:v1`, `code-mixed` | एक attention function को ऐसे describe किया जा सकता है कि यह एक query और key-value pairs को output पर map करता है … |

The formal style turned "attention" into the everyday word for paying attention and "keys" into the word for door keys. A learner who meets those words will not find them in any course or video, so we use `code-mixed`.

**Bulbul, streaming** (`speakStream`), as JSON to `/text-to-speech/stream`:

| Field | Value | Reason |
|---|---|---|
| `text` | The short answer and its page | |
| `language_code` | One of eleven, such as `hi-IN`, `ta-IN` or `en-IN` | Matches the language Saaras detected |
| `model` | `bulbul:v4-flash` | |
| `speaker` | One for each language, such as `thenmozhi_ta_customer` (`VOICES` in `lib/sarvam.ts`) | Left out, one deep Hindi and English voice, `shubh_enhi_ads`, read all eleven languages. If Bulbul refuses a voice, we ask again without one |
| `output_audio_bitrate` | `64k` | Speech sounds fine at this rate and the file is half the size |

The reply is MP3, sent in pieces while it is being made. Our `/api/say` route passes the pieces on as they come, and the page feeds them to its audio player one by one ([`components/Sound.tsx`](components/Sound.tsx)), so the learner hears the first words about a fifth of a second after the sound is asked for. Giving the player only the address was slower: [see the trial](#a-faster-spoken-answer-measured-on-27-december-2026). The site uses this call. The whole-file call above is kept for scripts.

## Ten Indian languages, tested on 25 December 2026

For each language we wrote one question about the paper "Attention Is All You Need", had Bulbul speak it, and sent that sound through the whole product: Saaras heard it, Sarvam 105B answered from the paper, and Bulbul spoke the answer.

| Language | Code | What Saaras heard | Detected | Answered and spoken in it |
|---|---|---|---|---|
| Hindi | `hi-IN` | इस पेपर में अटेंशन क्या है? | `hi-IN` | Yes |
| Bengali | `bn-IN` | এই পেপারে অ্যাটেনশন কি? | `bn-IN` | Yes |
| Gujarati | `gu-IN` | આ પેપરમાં અટેન્શન એટલે શું? | `gu-IN` | Yes |
| Kannada | `kn-IN` | ಈ ಪೇಪರ್ನಲ್ಲಿ ಅಟೆನ್ಷನ್ ಎಂದರೆ ಏನು? | `kn-IN` | Yes |
| Malayalam | `ml-IN` | ഈ പേപ്പറിൽ അറ്റൻഷൻ എന്നാൽ എന്നാണ്? | `ml-IN` | Yes |
| Marathi | `mr-IN` | या पेपरमध्ये अटेंशन म्हणजे काय? | `mr-IN` | Yes |
| Odia | `od-IN` | ଏହି ପେପରରେ ଆଟେନ୍ସନ୍ କ'ଣ? | `od-IN` | Yes |
| Punjabi | `pa-IN` | ਇਸ ਪੇਪਰ ਵਿੱਚ ਅਟੈਂਸ਼ਨ ਕੀ ਹੈ? | `pa-IN` | Yes |
| Tamil | `ta-IN` | இந்த பேப்பரில் அட்டென்ஷன் என்றால் என்ன? | `ta-IN` | Yes |
| Telugu | `te-IN` | ఈ పేపర్లో అటెన్షన్ అంటే ఏమిటి? | `te-IN` | Yes |

What this does and does not show:

- Every question was spoken by Bulbul, not by a person. Real voices, accents and background noise are not tested yet.
- Each question had the English word "attention" in it. Saaras wrote it in the language's own letters every time, and the model still understood it.
- In Malayalam, Saaras heard one word a letter off from what we wrote. The answer was still about attention.
- Only the Hindi and English replies were read by someone who knows the language. The page labels every short answer as not checked by a person.
- A typed question is matched to a language by its letters. Marathi and Hindi share letters, so for those Language Identification decides. A typed Marathi question about attention was answered in Marathi on 25 December.
- The first full run had five failures: four calls ran past our 30 second limit and one connection did not open. All five passed when run again a few minutes later.

## Language Identification, tried on 25 December 2026

We send `{ "input": "<the typed question>" }` to `POST /text-lid` and read `language_code` and `script_code`. Each call took 0.5 to 1.0 seconds.

| Typed | `language_code` | `script_code` | Right? |
|---|---|---|---|
| attention म्हणजे काय? | `mr-IN` | `Deva` | Yes |
| या पेपरचा मुख्य निकाल काय आहे? | `mr-IN` | `Deva` | Yes |
| attention क्या होता है? | `hi-IN` | `Deva` | Yes |
| इस पेपर का main idea क्या है? | `hi-IN` | `Deva` | Yes |
| attention kya hota hai? | `hi-IN` | `Latn` | Yes |
| attention mhanje kay? | `mr-IN` | `Latn` | Yes |
| What is attention? | `en-IN` | `Latn` | Yes |
| Attention என்றால் என்ன? | `ta-IN` | `Taml` | Yes |
| transformer | `ml-IN` | `Latn` | No, it is English |

Because of the last row we ask it only about Devanagari, where the answer can only be Hindi or Marathi, and keep Hindi if it says anything else.

## Reading a step aloud, tried on 25 December 2026

`GET /api/hear` takes a paper, a step and a language. The server looks the step's words up itself, sends them to Mayura in the `code-mixed` style unless the language is English, and passes Bulbul's stream on. For one step of 137 characters, from a laptop in India:

The site's own words (menus, buttons, headings, about 13,000 characters) are put into each of the ten languages once by `scripts/put-site.ts`, which reads them off the built pages and sends them to Sarvam 105B in numbered batches of up to fifteen. We tried Mayura first. It is given one piece with nothing around it, so short labels went wrong: in the `formal` style "0 papers" came back as "zero questions", and the `code-mixed` style left about half the words in English. It also joins lines, so a batch cannot be taken apart again. Sarvam 105B can be told what the site is and that each line is a button or a heading, and it gives the same numbers back. All ten languages took about 13,000 characters of English each. The results are files in `public/ui`, so showing the site in Tamil costs nothing per visit. They are not checked by a person, and the page says so.

| Language | First sound after | Whole sound after | Saaras heard it back as |
|---|---|---|---|
| English | 0.7 s | 1.6 s | `en-IN`, word for word |
| Hindi | 1.1 s | 2.2 s | `hi-IN` |
| Tamil | 1.0 s | 2.1 s | `ta-IN` |
| Marathi | 1.0 s | 2.3 s | `mr-IN` |

Nobody who speaks Tamil or Marathi has checked those two. The `classic-colloquial` style used more everyday words but turned "attention" into the word for paying attention, so we kept `code-mixed`.

## Asking a paper, measured on 25 December 2026

`npm run try-ask` and a browser test asked the paper "Attention Is All You Need" (15 pages, 168 sentences sent to the model).

| Step | Time |
|---|---|
| Saaras, 4 seconds of Hindi speech | 0.9 to 4.9 s |
| Sarvam 105B, all 168 sentences in one request | 0.9 to 3.8 s |
| Mayura, one sentence | 0.9 to 2.4 s |
| Bulbul, whole file, one sentence | 16 to 30 s, and several calls gave up at 30 or 40 s |
| Bulbul, streaming, first sound | 0.3 to 3.7 s |
| Bulbul, streaming, all 10 seconds of speech | 2.3 to 8.0 s |

These are a handful of calls on one afternoon from one home connection, not a benchmark.

## Talking to the site, tried on 25 December 2026

One button on every page takes a spoken command. Saaras hears it, Sarvam 105B picks one line from a numbered list of about 70 things that can be done (about 95 on a paper's page), and Bulbul says the reply. Mayura puts the reply into the speaker's language.

We typed 30 commands to Sarvam 105B as Saaras would hear them, in English, Hindi, Hinglish and Tamil ("heads 32 kar do", "अगला स्टेप", "open resnet", "tell me a joke").

| How the model was asked to reply | Right |
|---|---|
| The number of the line only (20 commands) | 14 of 20 |
| The number, then the line copied out (30 commands, run twice) | 28 of 30, both times |

With the number alone, the model often gave the number of a line next to the right one: "use only one attention head" set 16 heads. Asked to copy the line as well, it copied the right line and still sometimes wrote a neighbour's number, so the copy is what we go by. The misses that remained did nothing, or opened the home page from the home page.

Nine commands were then spoken by Bulbul and sent as sound to the local site. All nine were heard correctly by Saaras. The reply came back in 0.3 to 2.9 seconds, before the voice starts to stream.

A guided tour and a spoken "where am I" were added later the same day. Five more commands were spoken by Bulbul in English, Hindi and Tamil and sent as sound, with six of the earlier ones repeated. The first try failed twice: "walk me through this paper" showed only the first step, and the Hindi for "read me the whole paper step by step" was taken as a question for the paper. After the two lines were reworded and one sentence was added to the instructions, all eleven were right. Mayura also turned the title "Attention Is All You Need" into Hindi words, or dropped the number of steps, until the title was put in quotation marks in a sentence of its own.

Not measured: real voices, noisy rooms, and commands in the other eight languages.

## Asking any paper, long ones too, tried on 27 December 2026

A visitor can upload any paper, so the answers have to hold for papers we never saw. We wrote 40 questions about nine papers (three of 50 to 80 pages, six of 9 to 19), each tied to the sentence that answers it, in English, Hindi, Hinglish and Tamil. Twenty-one have their answer in the first 15 pages, eleven have it later, and eight ask for something the paper does not say. `node --env-file=.env scripts/try-papers.ts <folder of PDFs>` runs them through the site's own code; the questions are in `scripts/paper-questions.json`.

| | First 15 pages only, one model (before) | Whole paper, then Sarvam Prism checks (now) |
|---|---|---|
| Answer in the first 15 pages | 20 of 21 | 20 of 21 |
| Answer later in the paper | 3 of 11 | 9 of 11 |
| The paper does not say | 5 of 8 refused | 8 of 8: nothing quoted, or the sentences marked as only the closest |
| All | 28 of 40 | 37 of 40 |

Three changes made the difference.

- **The whole paper is sent.** Sarvam 105B takes 128,000 tokens, and a request of 418,000 characters (about 110,000 tokens) was answered in 7.7 s; one of 609,000 was refused. So the site sends up to 400,000 characters of sentences, which covers all 80 pages we read of nearly every paper. The 80-page paper took 2.5 to 3.3 s to answer, the others under a second.
- **Sarvam Prism checks each quoted sentence.** It is asked, for each one, whether the sentence states the answer to the question. On 55 answers it gave under 0.15 to all six that answered something the paper does not say, and 0.5 or more to 39 of the 42 right ones. Under 0.5, a sentence is not shown as the answer. The check took 0.1 s at the median and 0.5 s at most.
- **A right answer with the wrong sentence beside it is mended.** Prism also caught answers that were right while the quoted sentence was not the one that says so ("Brave Search" beside a sentence about tools in general). The site then looks for the sentences that share the reply's rarest words, has Prism check those, and shows the one that passes.

What did not work: asking Sarvam 105B itself to add a line saying whether its sentences answer. It began to doubt right answers ("the paper does not say what kind of task it is; it does say it is a multiple instance learning task") and the score fell to 26 of 40.

The three still wrong: one answer on page 48 of 80 was not found and was marked as the closest only, and two Hinglish answers were right in substance but quoted a neighbouring sentence. Sarvam 105B does not answer the same way every time, so a run can differ by one or two.

## Explaining your own paper back, tried on 27 December 2026

A paper we wrote steps for is marked against those steps. A paper a learner brings has none, so the site finds something to mark against in the paper itself.

- **Sarvam 105B reads the whole paper once** and names up to three sentences for each of five things: the problem, the main idea, how it works, the main result and its limits.
- **Sarvam Prism checks every one.** A sentence scoring under 0.4 is dropped, the two best are kept, and a point with no sentence left is not asked for. On nine papers this gave 2 to 5 points each, 31 in all, in 0.4 to 3.3 s.
- **The explanation is marked against those sentences** by the same Prism-then-105B marking as a walk. On nine explanations of three papers (full, partial, about the wrong paper, in Hindi, and one that only listed names) 42 of 43 marks were what a fair marker would give. The one miss was generous.

Two things had to be fixed on the way. For an 80-page paper 105B wrote a summary and gave no numbers, until the request was repeated after the paper's text. And it sometimes copied a sentence out after its number, so only the numbers a line opens with are read.

The cut of 0.4 was set by eye on two papers and is lower than the 0.5 used for answers, because a paper's own summary of its method is broader than the answer to one question. Nine explanations is a small trial.

## Follow-up questions, tried on 25 December 2026

The question before, and the answer it got, are sent with a new question so that Sarvam 105B can tell what "why?" or "and the other one?" refers to. We asked three pairs about "Attention Is All You Need", the second of each pair once on its own and once with the first.

| First question | Follow-up | On its own | With the first question |
|---|---|---|---|
| How many layers does the encoder have? | And the decoder? | Said what a decoder does | "The decoder is also made of a stack of six identical layers" |
| What is multi-head attention? | Why do they use more than one? | Right | Right, same sentence of the paper |
| BLEU score kitna aaya English to German par? | aur French par? | Right | Right, same sentence of the paper |

So it changed one answer of three for the better and none for the worse. Three pairs is a small trial.

## Explaining a paper back, tried on 26 December 2026

At the end of a walk the learner holds a button and says what the model does, in their own words. Saaras hears it. If it is not in English, Mayura puts it into English (`translate` with the spoken language as the source and `en-IN` as the target). Sarvam 105B gets the walk's steps, numbered, and the explanation, and answers one line a step: the number, then yes or no. The server counts the yes lines and writes the reply itself ("You covered 3 of 8 steps"), so the reply cannot say anything about the paper that we did not write. Mayura puts that sentence into the learner's language and Bulbul reads it. The result is kept in the learner's browser and nowhere else.

This is the one call where Sarvam 105B reasons before it answers (`reasoning_effort: "low"`, `max_tokens: 4096`). We tried three ways on the same 17 typed explanations, each with the marks we judged fair. Ten were written by hand for "Attention Is All You Need" (full, partial, wrong, off the subject, step names only, and three that Mayura had put into English from Hindi and Tamil); seven were built from four other papers' step names and step text:

| Way | Marked exactly right | Steps wrongly credited | Steps missed | Time a call |
|---|---|---|---|---|
| Yes or no, reasoning off | 4 of 17 | 8 | 8 | 0.2 s |
| Must quote the learner's own words, reasoning off | 14 of 17 | 0 | 5 | 0.2 s |
| Yes or no, reasoning low | 16 of 17 | 2 | 0 | 4.0 s |

Then the third way on 53 explanations across 13 papers (those 17, and for twelve papers our own text for every step, our text for the first and last step only, and a sentence about biryani and cricket): 52 of 53 marked exactly right, one step wrongly credited, none missed of 143, no call failed. A call took 3.1 seconds on average and 10.4 at the slowest. On the page, a typed explanation got its result in 5.1 seconds in English, 7.0 in Hindi and 6.3 in Malayalam, each tried once.

Two things we learned. With reasoning off, the same explanation was marked more harshly in Hindi, Tamil and Bengali than in English, which is why Mayura puts it into English first. And reasoning together with the quoting format spent all 4,096 tokens thinking and returned nothing on 5 of 17 calls, so we did not use that.

What it does not do: it does not check the explanation against the paper itself, only against our explanation of each step, and nobody has compared its marks with a teacher's on real learners' answers. The page says a language model did the marking and that it can miss a point.

## Marking with Sarvam Prism first, tried on 26 December 2026

`node --env-file=.env scripts/try-back.ts` marks 14 typed explanations of "Attention Is All You Need" three ways. The paper's walk has 8 steps, so there are 112 marks, and we wrote the right ones down by hand before any model saw them. The script was run twice on the design that is live:

| Way | Marks right, first run | Marks right, second run | Time for one explanation |
|---|---|---|---|
| Sarvam 105B alone, reasoning low | 102 of 112, and one explanation got no answer | 96 of 112, and two got no answer | 7.3 s, then 4.6 s |
| Sarvam Prism alone, a step counted as covered at 0.5 or more | 104 of 112 | 104 of 112 | 0.2 s |
| Prism first, 105B for the steps Prism is less than 75% sure of (what the site does) | 108 of 112 | 111 of 112 | 7.5 s, then 3.2 s |

Prism was sure of every step for only 3 of the 14 explanations, so 105B was still called for 11. The gain is in marks and in never leaving a learner without one: when 105B gives no answer, Prism's better guess stands.

What it does not show: it is one paper and 14 explanations that we wrote and marked ourselves, the two runs differ, and no learner's real answer is in it.

## Asking Sarvam 105B twice, tried on 28 December 2026

The same explanation was marked 4 of 8, then 3 of 8. We called 105B 24 times on the four hardest explanations of the trial above to see why. Four of the 24 answers were empty: `finish_reason` was `length`, because all 4,096 tokens went on reasoning. Prism's guess then stood, and it was sometimes wrong. Most other slips were a step 105B missed.

| Tried | What happened |
|---|---|
| 8,192 tokens instead of 4,096 | No empty answers in 12 calls, but two took 24 and 28 seconds |
| Quote the learner's words, then yes or no, reasoning off | 0.5 s a call, but 111.3 of 120 marks right against 116.5 |
| Ask twice at the same moment; a step counts if either answer finds it | 117.5 of 120 marks right |

116.5 and 117.5 are too close to call on 15 explanations. The gain is that a mark repeats. Worked out from the 24 saved answers, two tries on the four hardest gave the same marks 77% of the time when 105B was asked once, and 97% when asked twice. Steps marked wrong fell from 0.25 a try to 0.02.

What is left: sent through the site five times, the explanation we started from got 4 of 8 four times and 3 of 8 once. One other explanation was given a step it had arguably not earned in all four live tries. It costs up to two 105B calls where there was one, and marking took 9 to 14 seconds in these runs.

**Then a phone found the case this missed.** On a real phone, an explanation typed in Hindi got 2 of 8 where 4 was fair. Marking all eight steps of it, 5 of 6 calls spent every token thinking and answered nothing, so asking twice did not help. Now both calls still see every step, but in a walk of more than five steps each marks only half of them: 6 of 6 calls answered. With that, 15 explanations (the 14 above and this Hindi one), each marked twice, got 237 of 240 marks right. The middle time was 7.2 seconds and the longest 14.3. 3 of 44 calls still gave no answer, and Prism's guess stood for those steps.

**The wait, on 28 December 2026.** Prism has marked every step long before 105B is done, but the page held it all back until the end. Now the marks Prism is sure of are shown as soon as they are made, with "Checking…" on the steps 105B is still looking at. For three typed explanations sent at the same moment to a copy of the site on a laptop, the first marks showed after 1.9, 2.0 and 4.1 seconds, and the whole result after 11.2, 16.4 and 13.4. The marking itself is unchanged.

Explanations spoken in Hindi are put into English first. `node --env-file=.env scripts/try-back.ts hindi` marked the same explanations after Mayura had put them into Hindi, plus one really spoken: 104 marks. Marked from Sarvam Translate's English 102 were right, from Mayura's English 98, and marked in Hindi as said 100. Mayura also dropped a whole sentence of the spoken one. That is why Sarvam Translate does this step.

## Hearing a paper's names with Dictate, tried on 26 December 2026

Eight questions about papers were said aloud by Bulbul, not by people, holding 14 names a paper uses, such as "IndicBERT" and "chrF++". We counted how many names came back written the paper's way:

| Heard by | Names right, of 14 |
|---|---|
| Saaras, as the site used it on day 1 | 2 |
| Saaras, given the paper's names | 6 |
| Dictate, given the paper's names | 11 |

The site now sends a question to Dictate with the names the paper uses more than once. What it does not show: real voices, accents, noise, or a phone's microphone.

## A one-minute explanation, tried on 26 December 2026

Twenty seconds was too short to explain a model with eight steps. Sarvam's limit is on the clip, not on us: a 28 second clip was heard by both Dictate and Saaras in about a second, and clips of 45 and 56 seconds were refused by both with status 400 ("Audio is longer than the 30 s limit for a clip").

So the browser records a long explanation as pieces (`components/Talk.tsx`). After 20 seconds it waits for a pause, three tenths of a second of quiet, and starts a new piece there, so no word is cut in two. If the speaker never pauses, the cut falls at 27 seconds. The next piece starts before the last one closes. The server sends every piece to Dictate at the same time and joins the text in order (`together` in `lib/back.ts`).

Tried in a real browser with a 56 second explanation spoken by Bulbul as the microphone: three pieces were sent, every one of the 153 words came back in order, all 8 steps were marked covered, and the result was on screen 10 seconds after the button was let go. A first try, which cut at any tenth of a second of quiet, split "the sentence is complete" between two pieces and Dictate wrote "the sentence. Since is complete"; that is why a cut now waits for a longer pause.

What it does not show: a person's voice, a noisy room where there is no quiet to cut at, or a phone.

## A faster spoken answer, measured on 27 December 2026

We timed a spoken Hindi question in a real browser, from letting go of the button, against a copy of the site on a laptop. Each row is two runs.

| | Before | After |
|---|---|---|
| Answer on screen | 2.1 to 2.2 s | 1.3 to 1.6 s |
| Voice starts | 3.3 to 3.6 s | 1.6 to 1.9 s |

Two things were slow, and neither was a Sarvam model.

**The browser waited for nearly the whole MP3.** Bulbul's stream sends its first bytes in 0.2 s and about 20 KB (2.5 seconds of speech) by 0.5 s. Given the address of that stream, the browser's audio player did not start until almost all of it had arrived: 1.0 to 1.2 s for a two-sentence reply, and longer for a longer one. Fed the same bytes piece by piece through `MediaSource`, it started in 0.17 to 0.20 s. Three replies, each played both ways:

| Reply | Address given to the player | Fed piece by piece |
|---|---|---|
| 128 letters | 1,191 ms | 168 ms |
| 53 letters | 619 ms | 194 ms |
| 124 letters | 1,019 ms | 201 ms |

An iPhone has no `MediaSource`, so it still gets the address. That is not tested.

**The answer waited for a translation it did not need.** For a question in an Indian language, the paper's first sentence is also put into that language by Mayura, which took 0.7 to 1.0 s. The short answer and its voice do not depend on it. The server now sends the answer as soon as Sarvam 105B has written it, and sends it again with the translated sentence when Mayura is done. On the server alone, the answer to a spoken Hindi question went from 1.5 s to 0.8 s (median of three).

Three smaller changes came from the same audit:

- **The first question.** A paper is fetched from arXiv and read in the browser. Asked the moment the panel opened, the first question waited 2.5 s for that on fast Wi-Fi. The paper is now fetched four seconds after its page opens, unless the phone asks to save data or reports a slow connection.
- **Explaining a paper back.** Marking takes 4 to 8 s, nearly all of it Sarvam 105B reasoning (Prism takes 0.1 to 0.3 s). We did not shorten it, because without reasoning the marks were wrong far more often. The learner's own words are now shown 0.7 s after they let go, while the marking goes on.
- **The map of papers.** Opening it froze the page for 1.1 s on a laptop, and 5.1 s with the processor slowed four times, as a mid-range phone would be. The cause was ours: 15,000 dots each measured an angle to 585 papers. Now 0.3 s and 1.3 s.

What we looked at and left alone: the server already runs in Mumbai, next to Sarvam's API; the clip's format made no difference to how fast Dictate heard it (WebM, Ogg and WAV all took about 0.3 s); and the pages themselves weigh 240 to 690 KB and paint in 1.8 to 2.7 s on a slow phone connection.

## How often the right line is chosen, tried on 25 December 2026

26 typed commands, each sent three times to Sarvam 105B with the real list of about 100 lines: 73 of 78 chose the right line. The five misses were "show the paths" and "show me the learning paths" opening the list of all papers (four times), and "switch to Hindi" opening a path (once). The same command can be right on one try and wrong on the next, with the temperature at 0.

Two things came out of the trial. "Open the GPT-3 paper" opened the wrong paper every time, because "GPT-3" is nowhere in the title "Language Models are Few-Shot Learners"; each paper's line now carries its short name, and it opens the right one. And the model sometimes copies only part of a line, or gives it the wrong number; if the words it copied are a run of exactly one line, that line is taken.

## Where the time goes, measured on 25 December 2026

Each call was timed three times from a laptop in India, with a two-second spoken command.

| Call | Time |
|---|---|
| Saaras hears the command | 435 to 603 ms |
| Sarvam 105B picks one line from a list of 80 | 205 to 247 ms |
| Mayura puts one sentence into Hindi | 674 to 795 ms |
| Bulbul's first sound of one sentence | 129 to 157 ms |

Translating the reply is the slowest step, so the site no longer waits for it. When the reply needs translating, the server answers in two lines: what to do, as soon as Sarvam 105B has chosen, and then the reply. On the local build a Hindi "open the Transformer paper" acted after 0.93 s and its reply came at 1.62 s; "show the paths" acted at 0.66 s with the reply at 1.37 s.

Three more things cut the wait. The talk button wakes the server when it is pressed, not when it is let go. While one step of a walk is being read, the next step's sound is fetched. And a paper's picture is on screen while its 3D model is being built.

## What we measured on day 1

`npm run try-sarvam` sends a sentence through the full loop: Bulbul speaks it, Saaras transcribes that audio, and Sarvam 105B is asked to pick one of two actions. Run on 25 December 2026:

| Bulbul said | Saaras heard | Language detected |
|---|---|---|
| What does this paper say about attention? | What does this paper say about attention? | `en-IN` |
| यह पेपर अटेंशन के बारे में क्या कहता है? | यह पेपर अटेंशन के बारे में क्या कहता है? | `hi-IN` |

Asked to reply with one word, "quiz" or "explain", to "Test me on this paper", Sarvam 105B chose "quiz".

This is one run with a synthetic voice in a silent room. It shows the three calls work together. It does not show how Saaras handles a real person, an accent, background noise or a sentence that mixes Hindi and English. That test, with recorded human speech, is still to do.

## What a request should cost

Worked out from Sarvam's published pay-as-you-go prices, read on 25 December 2026 and again on 27 December 2026, after a question began to be heard by Dictate. These are estimates, not measurements. They cover one question. Explaining a paper back, which also uses Sarvam Prism and Sarvam Translate, has not been costed.

| Call | Published price | In one spoken request | Estimated cost |
|---|---|---|---|
| Dictate | ₹0.50 a minute | A 10-second question | ₹0.08 |
| Sarvam 105B | ₹10 per million tokens in, ₹25 per million out | The sentences of a 15-page paper, about 7,000 tokens in, and 100 out. The whole paper is sent, so an 80-page one is about 60,000 tokens and ₹0.60 | ₹0.07 |
| Bulbul v4 Flash | ₹2.00 per 1,000 characters | A 300-character answer | ₹0.60 |
| Mayura (Sarvam Translate) | ₹2.00 per 1,000 characters | One sentence of about 200 characters, and only when the question is not in English | ₹0.40 |
| **Total** | | | **about ₹0.75 in English, about ₹1.15 in another language** |

Speaking the answer is most of the cost, so answers stay short. Translation costs the same per character as speech, so only the best sentence is translated and not all three.

## Limits we design around

From Sarvam's documentation, pay-as-you-go plan, read on 25 December 2026.

| Limit | Value | What we do |
|---|---|---|
| Dictate and Saaras audio length | 30 seconds a clip | The button is held while speaking. A question or a command stops at 20 seconds. An explanation may run for a minute: the browser cuts it into pieces of under 30 seconds, and the pieces are heard at the same time and joined (see below) |
| Bulbul text length | 2,500 characters a request | Replies are a few sentences |
| Saaras and Bulbul rate | 150 requests a minute each | 12 requests a minute and 120 a day for one visitor, and 600 a day for the site, well below this |
| Sarvam 105B rate | 60 requests a minute | The same cap. If Sarvam still answers 429 (too many requests) or 503 (too busy), the call waits 1 to 1.5 seconds and is made again, then 2 to 3 seconds and once more, within the time it had anyway. Sarvam gives the allowance back a little every second, so a short rush passes; a long one still shows the visitor a message |
| Empty credit | Calls return 402 | The page says the site's Sarvam credit has run out. A missing or refused key gets its own message too |
| A busy day | Every call spends credit | When a visitor's 120 or the site's daily budget is used, the page says so and when it comes back. The budget is the setting `SARVAM_DAY_BUDGET`; 0 pauses asking while the walks carry on. The counts are kept by each server, so several servers each allow this many |

## The key

- Read from the `SARVAM_API_KEY` environment variable, on the server only.
- Never sent to the browser, never written to a log: failed calls have the key removed from their error text.
- `.env` is ignored by git. `.env.example` holds the variable name with no value.
- `npm run check-key` fails if a key is in any file git could commit, and runs before every build.

## Planned next

| Feature | Sarvam feature it will use |
|---|---|
| A stricter choice of one action | Talking to the site is built with a numbered list (see above). Sarvam 105B with `tools` or a `json_schema` response format would let the reply be nothing but a valid action. Not tried yet |
| Sentences that mix Hindi and English | Saaras `mode`, comparing `transcribe` with `codemix` on recorded speech |

## Notes for the Sarvam team

Small things we noticed while integrating. Each is from one day of use.

- The round trip from Bulbul to Saaras returned the exact sentence in both English and Hindi, punctuation included.
- Saaras detected `en-IN` and `hi-IN` correctly with `language_code` set to `unknown`.
- Sarvam 105B's one-word reply began with a line break, so we trim replies before using them.
- Sarvam 105B returned empty `content` with `finish_reason: length` when asked to translate one sentence, at the default reasoning effort and again at `low` with 2,048 tokens. With `reasoning_effort: none` it answered in about a second. A note in the docs that short tasks may need reasoning turned off would have saved us time.
- Bulbul v4 Flash voice names carry the language and style, such as `ritu_hi_edtech`. We found the list in the error reply for a wrong name, not in the docs page we read.
- Saaras takes a file of type `audio/webm` but answers 400 "Invalid file type" for `audio/webm;codecs=opus`. That longer label is what a browser's MediaRecorder puts on every recording, so a web app that passes the recording straight on fails. We cut the label at the semicolon. Accepting the codecs part would remove a trap for every browser client.
- On 25 December the whole-file Bulbul call took 16 to 30 seconds for one sentence and often ran past 30. The reply's headers came in 2 seconds and the body then arrived at about 16 KB a second. The streaming call for the same text finished in 2 to 8 seconds. A line in the REST page pointing voice apps to the streaming endpoint would help.
- The "Stream speech" docs page shows a Python example that prints `response.json()`, but the reply is raw audio.
- Asked for the numbers of some sentences and then the number of one item from a second list, Sarvam 105B often repeated the first sentence number as the item. Giving the second list letters fixed it. It also picked an item when none fitted until "None of these" was a lettered choice of its own.
- With `temperature` 0 the same request still gave different replies from one run to the next, and once the whole reply came back written twice. We read each line by its label so a repeat does no harm.
- The price page lists "Translate", "Translate, formal" and "Translate, colloquial". The API has `mayura:v1` and `sarvam-translate:v1` with a `mode` field. We could not tell which price goes with which model and mode. All three are the same price today, so it did not matter, but the names should match.
- For technical text, `formal` is a poor default: it translates the field's own terms. A line in the translate docs pointing technical and classroom uses to `code-mixed` would help.
- Speed changed a lot within an hour. The same request to Sarvam 105B took 0.4 seconds and 6 seconds, and one Saaras call took 24.
- Language Identification read the single word "transformer" as Malayalam (`ml-IN`, `Latn`) on 25 December 2026. A confidence value in the reply would let us ignore a guess like that.
