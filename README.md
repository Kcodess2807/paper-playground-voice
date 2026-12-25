<!-- You read the source. नमस्ते. This was built for the Sarvam Year-End Hackathon, December 2026. Now open the site and type "sarvam". -->
# Paper Playground Voice

Ask a research paper a question out loud, in any of ten Indian languages or English, and hear the answer in your language with the paper's own words beside it.

![You ask out loud. Saaras hears the question. Sarvam 105B finds the sentence the authors wrote. Mayura puts that sentence into your language. Bulbul says the answer back.](docs/flow.svg)

**Live:** [pgpaper.arushk.tech](https://pgpaper.arushk.tech)

Built for the Sarvam Year-End Hackathon, 25 to 30 December 2026, in the track "Learn a new skill".

| | |
|---|---|
| Sarvam products | Four: Saaras (speech to text), Sarvam 105B (language model), Mayura (translation), Bulbul (text to speech) |
| Indian languages | Ten: Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu. English too |
| Live site | [pgpaper.arushk.tech](https://pgpaper.arushk.tech) |
| Launch film | [youtu.be/k4UkX8iFTA0](https://youtu.be/k4UkX8iFTA0) |

## Why

Research papers are how new ideas in AI are shared, and most people cannot read them. The writing is dense, it is in formal English, and a beginner who gets stuck has nobody to ask.

Here you open a paper, walk inside its model in 3D, change a part and see what the paper measured. And when you are stuck, you ask it, in your own language.

## How an answer is made

![The browser sends the question and the paper's text to our server. The server asks Saaras, Sarvam 105B, Mayura and Bulbul, and holds the API key.](docs/architecture.svg)

- The quoted sentences are the authors' own. Sarvam 105B only returns sentence numbers, and the server looks them up in the paper.
- If you did not ask in English, the sentence that answers best is also shown in your language. Mayura translates it and leaves words such as attention and query in English, the way students say them.
- The short spoken answer is written by the model from those sentences. It and the translation are labelled as not checked by a person.
- If nothing in the paper answers the question, it says so.
- On a paper's 3D page, the answer also names the part of the model it is about, and the model turns to show that part.

## Languages

You never pick a language. Saaras works out which one you spoke, Sarvam 105B answers in it, Mayura puts the paper's sentence into it, and Bulbul reads the answer aloud in it.

| Language | In its own script | Ask out loud | Type | Spoken reply |
|---|---|---|---|---|
| Hindi | हिन्दी | Yes | Yes | Yes |
| Bengali | বাংলা | Yes | Yes | Yes |
| Gujarati | ગુજરાતી | Yes | Yes | Yes |
| Kannada | ಕನ್ನಡ | Yes | Yes | Yes |
| Malayalam | മലയാളം | Yes | Yes | Yes |
| Marathi | मराठी | Yes | Answered in Hindi | Yes |
| Odia | ଓଡ଼ିଆ | Yes | Yes | Yes |
| Punjabi | ਪੰਜਾਬੀ | Yes | Yes | Yes |
| Tamil | தமிழ் | Yes | Yes | Yes |
| Telugu | తెలుగు | Yes | Yes | Yes |
| English | | Yes | Yes | Yes |

Hinglish typed in Latin letters is answered in Hinglish. Typed Marathi is answered in Hindi for now: a typed question's language is read from its letters, and the two share a script. Spoken Marathi is recognised correctly.

Each of the ten was tested on 25 December with a spoken question about the paper "Attention Is All You Need". All ten were heard in the right language, answered in it and spoken back. The spoken questions were made with Bulbul, not recorded from a person, and only the Hindi and English replies were read by someone who knows the language. [SARVAM.md](SARVAM.md) has what was said and heard.

## Status

| Day | Goal | State |
|---|---|---|
| 25 Dec | Talk to Saaras, Sarvam 105B and Bulbul from the server; keep the key out of the repository | Done |
| 26 Dec | Ask an uploaded paper a question and get quoted sentences with page numbers | Done on 25 Dec |
| 27 Dec | Hindi questions and replies, a typed fallback, limits on use | Done on 25 Dec. Still to do: test with real recorded speech |
| Added | A link from the home page straight to asking, and three starter questions so nobody faces an empty box | Done on 25 Dec |
| Added | Ask on a paper's 3D page, where the model turns to the part the answer is about; ten Indian languages; the best sentence translated by Mayura, a fourth Sarvam product | Done on 25 Dec |
| 28 Dec | Change the Transformer model by voice and hear the paper's result | Not started |
| 29 Dec | Phone layout, failure handling, demo video, submission | Not started |

## Try it

Needs Node 24 or later and a Sarvam API key.

    npm install
    cp .env.example .env     # then paste your key into .env
    npm run dev              # open localhost:3000 and choose "Ask a paper out loud",
                             # or localhost:3000/your-paper and upload a PDF

    npm run try-ask -- paper.pdf "What is attention?"    # the same, without the website
    npm test                 # 135 tests; none of them spend Sarvam credit

Each question uses about one rupee of Sarvam credit, by the estimate in [SARVAM.md](SARVAM.md).

## More

- [ARCHITECTURE.md](ARCHITECTURE.md): each step of a request, where the files are, and how the key is kept safe.
- [SARVAM.md](SARVAM.md): the exact fields each Sarvam call sends, what we measured, what it costs, and notes for the Sarvam team.

## Rules the entry keeps

- Every answer shows where it came from: the paper's page, or the paper's own table.
- Machine-written explanations, answers and translations that no person has checked are labelled as such.
- Nothing on screen is invented: no made-up numbers, users or activity.
- The API key is read only on the server, and the build fails if a key is in any file git could commit.
