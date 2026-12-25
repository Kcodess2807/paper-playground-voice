// One real call to each Sarvam product: npm run try-sarvam
// Bulbul speaks a sentence, Saaras listens to that audio, Sarvam 105B picks an action.
import { listen, speak, think, type Language } from "../lib/sarvam.ts";

const lines: [string, Language][] = [
  ["What does this paper say about attention?", "en-IN"],
  ["यह पेपर अटेंशन के बारे में क्या कहता है?", "hi-IN"],
];

for (const [said, language] of lines) {
  const audio = await speak(said, language);
  const heard = await listen(new Blob([new Uint8Array(audio)], { type: "audio/wav" }));
  console.log(`Bulbul said:  ${said}  (${audio.length} bytes of audio)`);
  console.log(`Saaras heard: ${heard.text}  (${heard.language})`);
}

const choice = await think([
  { role: "system", content: "Reply with one word, either quiz or explain." },
  { role: "user", content: "Test me on this paper." },
]);
console.log(`Sarvam 105B chose: ${choice}`);
