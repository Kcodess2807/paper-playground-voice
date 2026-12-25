# Paper Playground Voice

Ask a research paper a question out loud, in Hindi or English, and hear the answer in the paper's own words.

An entry in the Sarvam Year-End Hackathon, 25 to 30 December 2026, in the track "Learn a new skill".

## The problem

Research papers are how new ideas in AI are shared, and most people cannot read them. The writing is dense, it is in formal English, and a beginner who gets stuck has nobody to ask.

Paper Playground already lets a beginner open a paper, walk inside its model in 3D, change a part and see what the paper measured. This entry adds the missing piece: a voice. You ask in your own language, and the paper answers.

## What it does

| Step | What happens | Sarvam product |
|---|---|---|
| 1 | You ask a question out loud, in Hindi, English or a mix | Saaras, speech to text |
| 2 | The question is matched to the paper's own sentences, or to an action such as "show two layers" | Sarvam 105B, language model |
| 3 | The answer is spoken back, with the quote and its page on screen | Bulbul, text to speech |

The language model never writes a number and never writes the answer. It picks sentences the authors wrote, or picks an action from a fixed list. If the paper does not cover the question, the reply is "the paper does not say".

## Status

Building runs from 25 to 29 December. This table is updated with each day's work.

| Day | Goal | State |
|---|---|---|
| 25 Dec | Talk to all three Sarvam products from the server; keep the key out of the repository | Done |
| 26 Dec | Ask an uploaded paper a question and get quoted sentences with page numbers | Not started |
| 27 Dec | Hindi questions and replies, a typed fallback, limits on use | Not started |
| 28 Dec | Change the Transformer model by voice and hear the paper's result | Not started |
| 29 Dec | Phone layout, failure handling, demo video, submission | Not started |

## What existed before the hackathon

Paper Playground itself: live at [paperpg.arushk.tech](https://paperpg.arushk.tech), with its code at [Kcodess2807/paper-playground](https://github.com/Kcodess2807/paper-playground).

The commit "Bring in Paper Playground as it stood before the hackathon" copies that site into this repository unchanged. It holds 44 papers you can walk through, a globe of 581 papers and a page that reads a paper you upload. None of it used voice or any Sarvam product.

Every commit after that one is hackathon work. No commit is backdated.

## Quick start

Needs Node 24 or later and a Sarvam API key.

    npm install
    cp .env.example .env     # then paste your key into .env
    npm run try-sarvam       # one real call to each Sarvam product
    npm run dev              # http://localhost:3000

`npm run try-sarvam` uses a few paise of Sarvam credit each time it runs.

| Command | What it does |
|---|---|
| `npm run dev` | Runs the site on your machine |
| `npm run build` | Checks for a leaked key, then builds the site |
| `npm test` | Runs the automatic tests |
| `npm run typecheck` | Checks the types |
| `npm run check-key` | Fails if an API key is in any file git could commit |
| `npm run try-sarvam` | Bulbul speaks a sentence, Saaras hears it back, Sarvam 105B picks an action |

## Where things are

| Path | What it holds |
|---|---|
| `lib/sarvam.ts` | The only file that calls Sarvam: `listen`, `think` and `speak` |
| `scripts/try-sarvam.ts` | The round trip through all three products |
| `scripts/check-key.mjs` | The check that keeps the API key out of the repository |
| `app/` | The pages |
| `components/` | The 3D models, the playground and the study sheet |
| `papers/` | Each paper's walk, settings and results, with a quote and a page for every number |
| `data/` | The globe of papers and the recorded models |
| `tests/` | The automatic tests |

More detail:

- [ARCHITECTURE.md](ARCHITECTURE.md): how the parts fit together.
- [SARVAM.md](SARVAM.md): which Sarvam products are used, how, and what each call costs.

## The API key

- The key lives in `.env`, which git ignores. `.env.example` lists the variable name with no value.
- Only server-side code reads it, in `lib/sarvam.ts`. It is never sent to the browser.
- `npm run check-key` fails if a key is in any file git could commit. It runs before every build.

## Rules the entry keeps

- Every answer shows where it came from: the paper's page, or the paper's own table.
- A setting the paper never tested is called "not tested".
- Machine-written explanations and unchecked Hindi are labelled as such.
- Nothing on screen is invented: no made-up numbers, users or activity.
