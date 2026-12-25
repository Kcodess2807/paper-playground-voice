<!-- You read the source. नमस्ते. This was built for the Sarvam Year-End Hackathon, December 2026. Now open the site and type "sarvam". -->
# Paper Playground Voice

Ask a research paper a question out loud, in any of ten Indian languages or English, and hear the answer in your language with the paper's own words beside it.

![You ask out loud. Saaras hears the question. Sarvam 105B finds the sentence the authors wrote. Mayura puts that sentence into your language. Bulbul says the answer back.](docs/flow.svg)

**Live:** [pgpaper.arushk.tech](https://pgpaper.arushk.tech)

Built for the Sarvam Year-End Hackathon, 25 to 30 December 2026, in the track "Learn a new skill".

| | |
|---|---|
| Sarvam products | Six: Saaras (speech to text), Sarvam 105B (language model), Token Factory (the service Sarvam 105B is called through), Mayura (translation), Bulbul (text to speech), Language Identification (which language a typed question is in) |
| Indian languages | Ten: Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, Telugu. English too |
| Live site | [pgpaper.arushk.tech](https://pgpaper.arushk.tech) |
| Videos | [Launch film](https://youtu.be/k4UkX8iFTA0), 57 seconds. [Full walkthrough](https://youtu.be/11eHUolevkc), 2 minutes 17 seconds |

## Watch

<table>
  <tr>
    <td width="50%"><a href="https://youtu.be/k4UkX8iFTA0"><img src="docs/video-launch.jpg" alt="Play the launch film on YouTube, 57 seconds. The frame shows the Hindi word for listen above a sound wave, with the line: a student asks, in Hindi."></a></td>
    <td width="50%"><a href="https://youtu.be/11eHUolevkc"><img src="docs/video-tour.jpg" alt="Play the full walkthrough on YouTube, 2 minutes 17 seconds. The frame shows the Transformer as a 3D model with its parts labelled."></a></td>
  </tr>
  <tr>
    <td valign="top"><b><a href="https://youtu.be/k4UkX8iFTA0">Launch film</a></b><br>The problem, and the idea: a student asks a paper a question in Hindi and hears the answer back.</td>
    <td valign="top"><b><a href="https://youtu.be/11eHUolevkc">Full walkthrough</a></b><br>The real site in a real browser: the library of 581 papers, a 3D model walked and changed, then questions in Hindi and Tamil, with each Sarvam model named as it works.</td>
  </tr>
</table>

## Why

Research papers are how new ideas in AI are shared, and most people cannot read them. The writing is dense, it is in formal English, and a beginner who gets stuck has nobody to ask.

Here you open a paper, walk inside its model in 3D, change a part and see what the paper measured. And when you are stuck, you ask it, in your own language.

## How an answer is made

![The browser sends the question and the paper's text to our server. The server asks Saaras, Sarvam 105B, Mayura and Bulbul, and holds the API key.](docs/architecture.svg)

- The quoted sentences are the authors' own. Sarvam 105B only returns sentence numbers, and the server looks them up in the paper.
- If you did not ask in English, the sentence that answers best is also shown in your language. Mayura translates it and leaves words such as attention and query in English, the way students say them.
- The short spoken answer is written by the model from those sentences. It and the translation are labelled as not checked by a person.
- If nothing in the paper answers the question, it says so.
- A follow-up is understood. After "How many layers does the encoder have?", asking "And the decoder?" is answered about the decoder's layers. The question before goes along only to make the new one clear; the answer still comes from the paper's sentences.
- On a paper's 3D page, the answer also names the part of the model it is about, and the model turns to show that part.
- Every step of a paper's walk can be read aloud in any of the same languages. Mayura puts the step into your language and Bulbul reads it. "Read every step from here" keeps going: when one step has been heard, the next is shown and read.
- The site's own menus, buttons and headings can be shown in any of the ten languages. Sarvam 105B put those words into each language once, and the result is kept in the repository. A visitor is offered the language their browser is set to, or else the one most spoken in their state, and nothing changes until they choose it. The papers themselves stay in English and are read aloud.

## Languages

You never pick a language. Saaras works out which one you spoke, Sarvam 105B answers in it, Mayura puts the paper's sentence into it, and Bulbul reads the answer aloud in it.

| Language | In its own script | Ask out loud | Type | Spoken reply |
|---|---|---|---|---|
| Hindi | हिन्दी | Yes | Yes | Yes |
| Bengali | বাংলা | Yes | Yes | Yes |
| Gujarati | ગુજરાતી | Yes | Yes | Yes |
| Kannada | ಕನ್ನಡ | Yes | Yes | Yes |
| Malayalam | മലയാളം | Yes | Yes | Yes |
| Marathi | मराठी | Yes | Yes | Yes |
| Odia | ଓଡ଼ିଆ | Yes | Yes | Yes |
| Punjabi | ਪੰਜਾਬੀ | Yes | Yes | Yes |
| Tamil | தமிழ் | Yes | Yes | Yes |
| Telugu | తెలుగు | Yes | Yes | Yes |
| English | | Yes | Yes | Yes |

Hinglish typed in Latin letters is answered in Hinglish. A typed question's language is read from its letters. Hindi and Marathi share their letters, so for those two Sarvam's Language Identification says which it is.

Each of the ten was tested on 25 December with a spoken question about the paper "Attention Is All You Need". All ten were heard in the right language, answered in it and spoken back. The spoken questions were made with Bulbul, not recorded from a person, and only the Hindi and English replies were read by someone who knows the language. [SARVAM.md](SARVAM.md) has what was said and heard.

## Talk to the site

Every page has one button, "Talk to the site". Hold it, speak in any of the same languages, and let go.

| You say | What happens |
|---|---|
| "Open the Transformer paper", "ट्रांसफॉर्मर वाला पेपर खोलो" | The paper opens, and the site says so in the language you spoke |
| "Show the path to understand ChatGPT" | The reading order of six papers opens |
| "Next step", "go back", "read it again" | The 3D model moves to that step, and the step is read aloud |
| "Walk me through this paper" | Every step is shown and read aloud, one after another, until you close it |
| "Where am I? What can I say?" | The site names the paper and the step you are at, and a few things you can say from there |
| Misheard, or you would rather not speak | Open "Not what you said? Correct it" under the reply, fix the words or type a new command, and send it. Typed words skip the listening model |
| "Use only one head" | The model is rebuilt with one head, and you hear the paper's own measured result for that design |
| "Why do they use many heads?" | The question goes to the open paper, which answers with its own sentences |
| "Switch to Bengali" | Menus and buttons change to Bengali |

Sarvam 105B never writes an address or a setting. It is shown a numbered list of what can be done from where you are, and it picks one line. Anything else you say does nothing, and the site tells you what you can say. Every button still works without the voice.

## Try it

Needs Node 24 or later and a Sarvam API key.

    npm install
    cp .env.example .env     # then paste your key into .env
    npm run dev              # open localhost:3000 and choose "Ask a paper out loud",
                             # or localhost:3000/your-paper and upload a PDF

    npm run try-ask -- paper.pdf "What is attention?"    # the same, without the website
    npm test                 # 157 tests; none of them spend Sarvam credit

Each question uses about one rupee of Sarvam credit, by the estimate in [SARVAM.md](SARVAM.md).

## More

- [ARCHITECTURE.md](ARCHITECTURE.md): each step of a request, where the files are, and how the key is kept safe.
- [SARVAM.md](SARVAM.md): the exact fields each Sarvam call sends, what we measured, what it costs, and notes for the Sarvam team.

## Rules the entry keeps

- Every answer shows where it came from: the paper's page, or the paper's own table.
- Machine-written explanations, answers and translations that no person has checked are labelled as such.
- Nothing on screen is invented: no made-up numbers, users or activity.
- The API key is read only on the server, and the build fails if a key is in any file git could commit.
