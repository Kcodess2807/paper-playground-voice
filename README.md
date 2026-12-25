# Paper Playground Voice

Ask a research paper a question out loud, in Hindi or English, and hear the answer in the paper's own words.

This is an entry in the Sarvam Year-End Hackathon, 25 to 30 December 2026. It adds voice to Paper Playground, a site where beginners open a research paper, walk inside its model in 3D, change a part and see what the paper measured.

## Where it stands

Day 1, 25 December. The server can talk to all three Sarvam products. No page uses them yet.

| Piece | State |
|---|---|
| Sarvam client, server-side only | Working |
| Round trip: Bulbul speaks, Saaras hears it, Sarvam 105B picks an action | Working, in English and Hindi |
| Check that the API key is not in the repository | Working, runs before every build |
| Ask an uploaded paper a question by voice | Not built yet |
| Hear the answer, with the quote and its page on screen | Not built yet |
| Change a model by voice | Not built yet |

## What existed before the hackathon

Paper Playground itself. It is live at [paperpg.arushk.tech](https://paperpg.arushk.tech) and its code is at [Kcodess2807/paper-playground](https://github.com/Kcodess2807/paper-playground).

The commit "Bring in Paper Playground as it stood before the hackathon" copies that site into this repository unchanged. It holds 44 papers you can walk through, a globe of 581 papers, and a page that reads a paper you upload. None of it used voice or any Sarvam product.

Every commit after that one is hackathon work. No commit is backdated.

## Sarvam products

| Product | Model | What it does here | Where |
|---|---|---|---|
| Saaras, speech to text | `saaras:v4` | Hears the question and finds its language | `listen` in `lib/sarvam.ts` |
| Sarvam 105B, language model | `sarvam-105b` | Picks what to do with the question | `think` in `lib/sarvam.ts` |
| Bulbul, text to speech | `bulbul:v4-flash` | Speaks the answer | `speak` in `lib/sarvam.ts` |

## Run

Needs Node 24 or later.

    npm install
    cp .env.example .env     # then paste your Sarvam API key into .env
    npm run try-sarvam       # one real call to each Sarvam product
    npm run dev              # http://localhost:3000
    npm test
    npm run build

`npm run try-sarvam` uses a few paise of Sarvam credit each time.

## The API key

- The key lives in `.env`, which git ignores. `.env.example` lists the variable name with no value.
- Only server-side code reads it, in `lib/sarvam.ts`. It is never sent to the browser.
- `npm run check-key` fails if a key is in any file git could commit. It runs before every build.

## Rules the entry keeps

- The language model picks an action or picks sentences. It never writes a number.
- Every answer shows where it came from: the paper's page, or the paper's own table.
- A setting the paper never tested is called "not tested".
- Machine-written explanations and unchecked Hindi are labelled as such.
