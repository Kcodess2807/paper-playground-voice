# Architecture

How Paper Playground Voice is put together. Written 25 December 2026, on day 1 of the build, and kept up to date since.

Parts marked **built** exist in this repository today. Parts marked **planned** are the design for the days ahead and may change.

## The whole thing in one picture

![The browser sends the question and the paper's text to our server. The server asks Dictate, Sarvam 105B, Mayura and Bulbul, and holds the API key.](docs/architecture.svg)

The browser never talks to Sarvam. Every call goes through our server, which holds the key.

## One request, step by step

| # | Step | Where it runs | State |
|---|---|---|---|
| 1 | Record up to 20 seconds, or take typed text, and send it with the paper's pages as the browser read them | Browser, `components/Ask.tsx` | Built |
| 2 | Send the audio to Dictate, with the names the paper uses more than once (`names` in `lib/ask.ts`), and get the finished words and the language back. If Dictate cannot be reached, Saaras hears the clip | Server, `/api/ask`, `dictate` | Built |
| 3 | Give Sarvam 105B the paper's numbered sentences. It replies with the numbers of up to three that answer the question, and a one or two sentence answer in the asker's language | Server, `lib/ask.ts`, `think` | Built for questions; choosing an action from a fixed list is planned |
| 4 | If the question was not in English, Mayura puts the sentence that answers best into the asker's language, leaving technical words in English. If that call fails or takes over 8 seconds, the answer goes on without it | Server, `lib/ask.ts`, `translate` | Built |
| 5 | Show the chosen sentences word for word with their page numbers, then the short answer | Browser | Built |
| 6 | Bulbul reads the short answer aloud. The sound is passed to the browser while it is still being made | Server, `/api/say`, `speakStream` | Built |

Step 3 is the important one. The model only returns sentence numbers, and the server looks those up in the paper, so a quoted sentence is always one the authors wrote and a number that is not in the paper is dropped. That is also why the product can say "I could not find a sentence in this paper that answers that" when nothing matches. The short answer is different: the model writes it from the chosen sentences, so the page labels it as machine-written and not checked by a person.

## The Sarvam client

`lib/sarvam.ts` is the only file that calls Sarvam. **Built.**

| Function | Product | Takes | Returns |
|---|---|---|---|
| `listen(audio, keyterms?)` | Saaras, `saaras:v4` | Up to 30 seconds of audio; optional technical terms to listen for | The words and the language code |
| `dictate(audio, names?)` | Dictate, `/v2/dictate` | Up to 30 seconds of audio; the paper's own names as its vocabulary | The finished words, without the "um"s, and the language code. Falls back to `listen` |
| `decide(state, questions)` | Sarvam Prism, `sarvam-prism`, on Token Factory | One text and yes-or-no questions about it | For each question, how likely the answer is yes, from 0 to 1 |
| `think(messages)` | Sarvam 105B, `sarvam-105b`, on Token Factory | A list of chat messages | The model's reply as text |
| `translate(text, to, from?)` | Mayura, `mayura:v1`; into English, Sarvam Translate, `sarvam-translate:v1` | An English sentence of up to 1,000 characters and a language | The sentence in that language, technical words left in English |
| `identify(text)` | Language Identification, `/text-lid` | A typed question | Its language code and script |
| `speak(text, language)` | Bulbul, `bulbul:v4-flash` | Up to 2,500 characters and `en-IN` or `hi-IN` | A WAV file |

All of them share one `call` helper. It adds the key, turns any failed call into an error that names the endpoint and the status, and removes the key from the error text before it can be logged.

[SARVAM.md](SARVAM.md) lists the exact fields each call sends.

## The site underneath

The pages a visitor sees. **Built.**

| Part | Path | What it does |
|---|---|---|
| Pages | `app/` | Next.js App Router. Home, the globe at `/papers`, playgrounds at `/play/<paper>`, studies, deeper pages, learning paths, a glossary |
| Your own paper | `app/your-paper`, `lib/read-paper.ts` | Reads an uploaded PDF in the browser and builds a study sheet |
| Playground | `components/PaperPlay.tsx`, `components/PaperScene.tsx`, `lib/play.ts` | A 3D walk through a model, then a panel where you change a setting and see the paper's measured result. A paper opens with the `story` in its `play.json`: three short pieces, the problem, the idea and what happened, each with a quote the checker matches to the PDF. Its model carries no names until the walk starts. The 3D window, `PaperScene.tsx`, is loaded after the words, so nothing that is read waits for the 3D engine |
| Paper files | `papers/<paper>/play.json` | Each paper's stops, settings and results. Every number carries its table, a quote and a page |
| 3D drawing | `components/Field.tsx`, `components/Walk.tsx`, `lib/scene.ts` | three.js through React Three Fiber, with a flat fallback where 3D is not available |
| Globe data | `data/map.json`, `scripts/map-papers.py` | 758 papers and the citation links between them |
| Paths | `lib/path.ts`, `components/Path.tsx`, `app/path` | Reading orders with a guess before each paper. A test checks that every number in a guess is one the paper's file measures |
| Progress and plan | `lib/path.ts`, `components/Mine.tsx`, `app/progress` | Papers walked, steps explained back and study days. A study plan gives each paper on a path a date and makes a calendar file. A paper explained back comes up again after 1, 3, 7, 14 and 30 days. All of it is kept in the browser's own storage and nothing is sent to the server |
| Authors' code | `code` in a paper file, `lib/levels.ts` | A link to the authors' code, only where the paper prints it. The paper check finds the link on the stated page and opens it |
| Live models | `lib/live*.ts`, `lib/translator.ts` | Small real models that run on the visitor's device in a worker |

The site has no database. Papers, results and the globe are files in the repository, so a number on screen can always be traced to the line it came from.

## How the language is chosen

Nobody picks a language from a menu. One language code is settled at the start of a request and every later step uses it.

| The question is | Who decides the language | How |
|---|---|---|
| Spoken | Dictate, or Saaras for a command | Dictate finds the language by default and returns its code with the words. To Saaras we send `language_code: unknown` |
| Typed in an Indian script | Our server | `written()` in `lib/ask.ts` reads the script of the letters |
| Typed in Devanagari | Sarvam Language Identification | Hindi and Marathi share these letters, so `typedIn()` asks Sarvam which it is. It takes about half a second, and Hindi stands if Sarvam does not answer |
| Typed in Latin letters | Our server | English, unless `hinglish()` finds everyday Hindi words, and then the reply is Hinglish |

That one code then tells Sarvam 105B which language to write the short answer in, tells Mayura which language to put the best sentence into (skipped for English), and is the `language_code` Bulbul speaks in.

The ten Indian languages and English are one list, `LANGUAGES` in `lib/sarvam.ts`. Adding a language is one line there and its script's range in `lib/ask.ts`.

Two limits. A language outside the list is answered in English. Language Identification is asked only about Devanagari, because it misreads very short English: the one word "transformer" came back as Malayalam.

## Speed and cost

A question makes up to four Sarvam calls, one after another, so each saved call or shorter trip is felt.

| What | How | Effect |
|---|---|---|
| The server sits next to Sarvam | `vercel.json` runs the server code in Mumbai (`bom1`). It ran in Washington before, so every call crossed the world and back | Takes effect on the next deploy; not yet measured there |
| A question asked before is not asked of Sarvam again | Typed questions are remembered by paper and wording, in the server's memory, up to 500 | The second tap of a starter question took 0.07 seconds instead of 1.6, on a laptop |
| A reply spoken once is kept | A reply's voice link is the same all day, so the network keeps the sound and Bulbul is not called again | Set, not yet measured on the live site |
| A step read aloud is kept | Each step and language has one fixed address, kept for a month | The same |
| Smaller recordings | The browser records speech at 32 kbit/s | Saaras still heard a Hindi question word for word |
| Each step is timed | `/api/ask` sends how long each model took with every line of its reply | Shown under the question, beside each model's name |

What still limits the site: Sarvam 105B takes 60 requests a minute on our plan, about one new question a second for everyone together. Marking an explanation can use two. Past that the page says many people are asking and to try again in a few seconds. The memory of past answers and the counts that limit use are each held by one server, so they need a shared store once the site runs on several.

## Where voice joins the site

| Page | What voice adds | State |
|---|---|---|
| `/your-paper` | Ask the uploaded paper a question, spoken or typed; see its own sentences with page numbers and hear a short answer | Built |
| `/play/<paper>`, the 41 papers with a 3D model and a copy on arXiv | An "Ask it" tab. The browser fetches the paper from arXiv and reads it on the device. The answer names one part of the model by letter, and the model turns to show that part | Built |
| Every page | A "Talk to the site" button: hold it and say where to go, in any of the eleven languages | Built |
| `/play/<paper>`, all 63 papers with a 3D model | "Next step" moves the model and reads the step aloud. "Show me two layers" changes the 3D model and speaks the paper's result. A question is handed to the "Ask it" tab | Built |
| Any study | Listen to a section read aloud | Planned |

An uploaded paper is read in the browser and the file itself never leaves the device. Asking it a question sends the paper's text, all 80 pages we read of nearly every paper, to our server and on to Sarvam. The panel says so under the question box. Only a paper with more than about 400,000 characters of sentences is cut, and the answer says which pages were looked at. Sarvam Prism then checks every sentence quoted as the answer, and one that does not state what was asked is shown as the closest the paper comes. The paper's words are kept in the tab's own storage so a reload does not lose them, and are gone when the tab closes. To explain an uploaded paper back, `/api/points` (`points` in `lib/ask.ts`) has Sarvam 105B name the paper's own sentences for its problem, idea, method, result and limits, Sarvam Prism drops the ones that do not state their point, and `/api/back` marks the learner's words against what is left.

## The key and other safety

| Risk | What stops it | State |
|---|---|---|
| The key is committed | `.env` is ignored by git; `scripts/check-key.mjs` scans every file git could commit and fails the build | Built |
| The key reaches the browser | It has no `NEXT_PUBLIC_` prefix and is read only in `lib/sarvam.ts`, which only server code imports | Built |
| The key appears in a log | `call` removes it from error text | Built |
| Someone drains the credit through our server | 20 seconds for a question, a minute for an explanation, and 3 MB a request, 300 characters a typed question, 12 requests a minute for one visitor and 600 a day for the site | Built. The counts sit in one server's memory, so they need a shared store before the site is busy |
| Someone uses our key to speak their own text | `/api/say` only speaks links that `/api/ask` signed, and a link stops working at the end of the next day | Built |
| A call fails or the microphone is blocked | Every question can be typed, the reply is always shown as text, and each Sarvam call gives up after 30 seconds with a plain message | Built |

## Talking to the site

`components/Voice.tsx` puts one hold-to-talk button in the corner of every page. It shares its recorder with the "Ask this paper" panel (`components/Talk.tsx`). What was said goes to `/api/go` with the address of the page and, on a paper's page, its settings and the step on show.

`lib/go.ts` then does three things.

1. It writes down everything that can be done from there: six pages, every paper, every path, eleven languages and, on a paper's page, each step, each setting with each of its values, undoing changes, and asking the paper. Settings and steps come from the paper's own file, so a value the page made up is ignored.
2. Saaras hears the words and Sarvam 105B is given them with that list, numbered. It replies with the number of one line and a copy of the line. The copy decides, because the model often copied the right line beside the number of a neighbouring one. Words that are not a line of the list choose nothing.
3. The reply is built here, not by the model. For a step it is the step itself, read by the same route that reads steps aloud. For a setting it is the paper's measured result for that design. For anything else it is one sentence. Mayura puts it into the language that was spoken. If the translation drops or changes a number, the English is said.

Two lines of that list are for someone who is not looking at the screen. "Walk me through this paper" returns the step to show now and the steps that follow it; when the sound of one step ends, `Voice.tsx` shows the next and has it read, until the walk is over or the panel is closed. "Where am I" is answered with the paper's title, the step's number, and a few things that can be said from there.

The page then does the one thing: it moves with the router, so the reply keeps playing while the next page opens. Pressing the button stops whatever is being read aloud.

## Where the files are

| Path | What it holds |
|---|---|
| `lib/sarvam.ts` | The only file that calls Sarvam: `listen`, `think`, `speak` and `speakStream`. A call that Sarvam turns away as too busy (429 or 503) waits a second or two and is tried again, at most twice |
| `lib/ask.ts` | Turns a paper into numbered sentences, asks Sarvam 105B which ones answer a question, signs voice links and limits use |
| `app/api/ask`, `app/api/say` | The two server routes the page calls: one answers, one speaks |
| `components/Ask.tsx` | The "Ask this paper" panel on `/your-paper` |
| `lib/go.ts`, `app/api/go` | Talking to the site: the list of what can be done, the choice, and the reply |
| `lib/back.ts`, `lib/mark.ts`, `app/api/back`, `components/Back.tsx` | Explaining a paper back at the end of its walk: the learner's words, the yes or no for each step, and the reply written from the count. `mark` asks Sarvam Prism about every step at once. A step it is at least 75% sure of, either way, is settled. If any step is left, Sarvam 105B is asked twice at the same moment to reason through the explanation, and its word is taken for those steps only. In a walk of more than five steps each call marks half of them; a shorter list is marked whole by both, and a step counts if either finds it. For a step with no answer in 16 seconds, Prism's better guess stands. The route answers in up to three lines, each sent as soon as it is known: what was heard (when it was spoken), the marks Prism is sure of with the steps still open, and the whole result. `scripts/try-back.ts` measures all three ways against marks written by hand |
| `components/Voice.tsx`, `components/Talk.tsx` | The "Talk to the site" button on every page, and the hold-to-talk recorder it shares with the Ask panel. On a keyboard, holding the Space key works as the button for asking a paper and explaining it back; a short tap still scrolls the page |
| `scripts/try-sarvam.ts`, `scripts/try-ask.ts` | Real calls to Sarvam from the command line |
| `scripts/check-key.mjs` | The check that keeps the API key out of the repository |
| `app/`, `components/` | The pages, the 3D models, the playground and the study sheet |
| `papers/`, `data/` | Each paper's walk, settings and results, the globe of papers and the recorded models |
| `docs/` | The two animated diagrams and the script that draws them |

## The site in the visitor's language

The pages are written in English. `components/Tongue.tsx` runs on every page and, once a visitor has chosen another language, swaps the text of menus, buttons and headings for the words in `public/ui/<language>.json`. It remembers what each piece said in English, so the choice can be undone and a change React makes later is seen and swapped too. Paper titles, the papers' own text, code, sums and pictures are left alone.

Nothing is switched without being asked. A visitor who has not chosen is offered one language: the first of their browser's languages that we have, or else the language most spoken in the state their request came from, which `GET /api/near` reads from the headers Vercel adds. The place is not stored. The choice is kept in the browser and is the same one the voice uses. It can be changed at any time from the menu in the header, or at the foot of the page on a phone. Someone who has chosen another language would otherwise see English for a moment on every page, so the page stays blank, for a second and a half at most, until its words are in.

`scripts/put-site.ts` makes the word files. It opens the built site in a browser, collects the site's own text, and sends each new piece to Sarvam 105B once, in small numbered batches. Text with a number that changes while you use the page stays in English.

## Tests

`/llms.txt` is a plain note for AI agents and other programs that read the site: where things are, and how to use every voice feature by typing. It is built from the same lists as the pages, so its counts cannot go stale, and it asks its reader to conclude nothing.

`npm test` runs 190 tests with Vitest. `node scripts/check-pages.mjs <site address>` opens every paper's 3D page in a real browser, because a paper file can pass every test and still break the page that draws it. 150 cover the paper files, the playgrounds, the paths, the study plan and the small models. One plants a fake key in a temporary folder and checks that the key check finds it and leaves local `.env` files alone. Twenty cover asking a paper, explaining it back, hearing a step, the site's languages and talking to the site (a spoken command can only do what is in the list, and a setting changed by voice is answered with the paper's own number): splitting it into sentences, reading the model's reply so it can only quote sentences and name parts that exist, telling a typed question's language from its letters, the signed voice links, the limit on use, which language a visitor is offered, and that no translated piece of the site changes a number.

The Sarvam calls themselves are not in the test run, because they cost credit. `npm run try-sarvam` and `npm run try-ask` exercise them on demand.

## Technology

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| 3D | three.js with React Three Fiber |
| PDF reading | pdf.js, in the browser |
| Speech and language | Sarvam: Dictate, Saaras, Sarvam 105B and Sarvam Prism on Token Factory, Mayura, Language Identification, Bulbul |
| Tests | Vitest |
| Styling | One plain CSS file |
