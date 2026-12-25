# Architecture

How Paper Playground Voice is put together. Written 25 December 2026, on day 1 of the build.

Parts marked **built** exist in this repository today. Parts marked **planned** are the design for the days ahead and may change.

## The whole thing in one picture

```mermaid
flowchart LR
  subgraph Browser
    mic[Microphone or typed text]
    page[Paper, 3D model, quote on screen]
    player[Audio player]
  end
  subgraph Server["Our server (Next.js route handlers)"]
    client["lib/sarvam.ts"]
  end
  subgraph Sarvam
    saaras[Saaras: speech to text]
    llm[Sarvam 105B: language model]
    bulbul[Bulbul: text to speech]
  end
  mic -->|audio, up to 15 s| client
  client --> saaras --> client
  client --> llm --> client
  client -->|action or chosen sentences| page
  page -->|reply text| client
  client --> bulbul --> client
  client -->|audio| player
```

The browser never talks to Sarvam. Every call goes through our server, which holds the key.

## One request, step by step

| # | Step | Where it runs | State |
|---|---|---|---|
| 1 | Record up to 15 seconds, or take typed text | Browser | Planned |
| 2 | Send the audio to Saaras and get the words and the language back | Server, `listen` | Built |
| 3 | Ask Sarvam 105B to choose one action from a fixed list, or to pick sentences from the paper | Server, `think` | Built as a plain call; the fixed list is planned |
| 4 | Run the action and build the reply from the paper's own text or the data files | Browser | Planned |
| 5 | Send the reply to Bulbul and play the audio | Server, `speak` | Built |

Step 4 is the important one. The reply is assembled from text the authors wrote and numbers the paper printed. The language model chooses; it does not compose. That is why the product can say "the paper does not say" when nothing matches.

## The Sarvam client

`lib/sarvam.ts` is the only file that calls Sarvam. **Built.**

| Function | Product | Takes | Returns |
|---|---|---|---|
| `listen(audio, keyterms?)` | Saaras, `saaras:v4` | Up to 30 seconds of audio; optional technical terms to listen for | The words and the language code |
| `think(messages)` | Sarvam 105B, `sarvam-105b` | A list of chat messages | The model's reply as text |
| `speak(text, language)` | Bulbul, `bulbul:v4-flash` | Up to 2,500 characters and `en-IN` or `hi-IN` | A WAV file |

All three share one `call` helper. It adds the key, turns any failed call into an error that names the endpoint and the status, and removes the key from the error text before it can be logged.

[SARVAM.md](SARVAM.md) lists the exact fields each call sends.

## The site underneath

Everything below was built before the hackathon and came in with the first commit. **Built.**

| Part | Path | What it does |
|---|---|---|
| Pages | `app/` | Next.js App Router. Home, the globe at `/papers`, playgrounds at `/play/<paper>`, studies, deeper pages, learning paths, a glossary |
| Your own paper | `app/your-paper`, `lib/read-paper.ts` | Reads an uploaded PDF in the browser and builds a study sheet |
| Playground | `components/PaperPlay.tsx`, `lib/play.ts` | A 3D walk through a model, then a panel where you change a setting and see the paper's measured result |
| Paper files | `papers/<paper>/play.json` | Each paper's stops, settings and results. Every number carries its table, a quote and a page |
| 3D drawing | `components/Field.tsx`, `components/Walk.tsx`, `lib/scene.ts` | three.js through React Three Fiber, with a flat fallback where 3D is not available |
| Globe data | `data/map.json`, `scripts/map-papers.py` | 581 papers and the citation links between them |
| Live models | `lib/live*.ts`, `lib/translator.ts` | Small real models that run on the visitor's device in a worker |

The site has no database. Papers, results and the globe are files in the repository, so a number on screen can always be traced to the line it came from.

## Where voice joins the site

**Planned.**

| Page | What voice adds |
|---|---|
| `/your-paper` | Ask the uploaded paper a question; hear quoted sentences with page numbers |
| `/play/attention-is-all-you-need` | "Show me two layers" changes the 3D model and speaks the paper's result |
| Any study | Listen to a section read aloud |

An uploaded paper is read in the browser today and never leaves the device. Asking it a question by voice sends the relevant passages to Sarvam, so the page will say so before the first question.

## The key and other safety

| Risk | What stops it | State |
|---|---|---|
| The key is committed | `.env` is ignored by git; `scripts/check-key.mjs` scans every file git could commit and fails the build | Built |
| The key reaches the browser | It has no `NEXT_PUBLIC_` prefix and is read only in `lib/sarvam.ts`, which only server code imports | Built |
| The key appears in a log | `call` removes it from error text | Built |
| Someone drains the credit through our server | 15 seconds a recording, 200 characters a typed request, a cap per visitor and per day | Planned, before the first public deployment |
| A call fails or the microphone is blocked | Everything also works by typing, and the reply is shown as text | Planned |

## Tests

`npm test` runs 128 tests with Vitest. 127 came with the site and cover the paper files, the playgrounds, the paths and the small models. One is new: it plants a fake key in a temporary folder and checks that the key check finds it and leaves local `.env` files alone.

The Sarvam calls themselves are not in the test run, because they cost credit. `npm run try-sarvam` exercises them on demand.

## Technology

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| 3D | three.js with React Three Fiber |
| PDF reading | pdf.js, in the browser |
| Speech and language | Sarvam: Saaras, Sarvam 105B, Bulbul |
| Tests | Vitest |
| Styling | One plain CSS file |
