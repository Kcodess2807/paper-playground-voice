// Records what the translator does with the examples, so the first taps are answered before the model is loaded: node scripts/record-translator.mts
import { readFileSync, writeFileSync } from "node:fs";
import { answer, EXAMPLES, translator } from "../lib/translator.ts";
const bin = readFileSync("public/live/translator.bin"), book = JSON.parse(readFileSync("public/live/translator.json", "utf8")), net = translator(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, book);
const run = (text: string, off: number[]) => { const ids = net.cut(text); return answer(text, ids, net.say(ids, new Set(off)), book.words); }, kind = (k: number) => Array.from({ length: 48 }, (_, i) => k * 48 + i);
writeFileSync("data/translator-start.json", JSON.stringify(run(EXAMPLES[0], [])));
// Every example, whole and with each kind of head off. For the first one also every single head, without where they look.
const whole = Object.fromEntries(EXAMPLES.flatMap((e) => [[], kind(0), kind(1), kind(2)].map((off) => [`${e}/${off}`, run(e, off)])));
const single = Array.from({ length: 144 }, (_, h) => { const { german, to } = run(EXAMPLES[0], [h]); return { german, to }; });
writeFileSync("public/live/examples.json", JSON.stringify({ whole, single }));
for (const a of Object.values(whole)) console.log(JSON.stringify(a.german));
