// Writes the two animated diagrams for the README and ARCHITECTURE.md. Plain SVG with CSS animation: no script, so GitHub shows them moving.
// Run from the repo root after changing it: node docs/make-diagrams.mjs docs
import { writeFileSync } from "node:fs";
const out = process.argv[2];
const INK = "#1B1A18", BEIGE = "#F3EEE4", SURFACE = "#FAF7F1", LINE = "#D2C9B8", GREY = "#6F6B64";
const FONT = `"Instrument Sans", system-ui, -apple-system, "Segoe UI", "Nirmala UI", "Noto Sans Devanagari", sans-serif`;
const head = (w, h, label, css) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}">
<style>
text { font-family: ${FONT}; fill: ${INK}; }
.name { font-size: 21px; font-weight: 600; text-anchor: middle; }
.role { font-size: 15px; fill: ${GREY}; text-anchor: middle; }
.small { font-size: 14px; fill: ${GREY}; }
.mid { text-anchor: middle; }
${css}
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } .still { opacity: 1 !important; } .moving { display: none; } }
</style>
<rect width="${w}" height="${h}" rx="22" fill="${BEIGE}"/>`;

// ---------- 1. The flow: ask, hear, find, translate, say ----------
{
  const xs = [128, 364, 600, 836, 1072], N = xs.length, STEP = 3, LOOP = N * STEP, on = 100 / N;
  const nodes = [["You", "ask out loud"], ["Saaras", "hears it: speech to text"], ["Sarvam 105B", "finds the authors' sentence"], ["Mayura", "puts it in your language"], ["Bulbul", "says it back: text to speech"]];
  const d = (k) => `animation-delay: ${k * STEP}s`;
  let s = head(1200, 470, "You ask out loud. Saaras hears the question. Sarvam 105B finds the sentence the authors wrote. Mayura puts that sentence into your language. Bulbul says the answer back.", `
.pill { fill: ${SURFACE}; stroke: ${INK}; stroke-width: 1.5; animation: pill ${LOOP}s infinite; }
.pilltext { animation: pilltext ${LOOP}s infinite; }
.sample { opacity: 0.28; animation: sample ${LOOP}s infinite; }
.arrow { stroke: ${LINE}; stroke-width: 2.5; stroke-dasharray: 5 5; fill: none; animation: arrow ${LOOP}s infinite linear; }
.bar { fill: ${INK}; transform-box: fill-box; transform-origin: center; animation: bar 0.9s infinite ease-in-out alternate; }
.mark { fill: ${LINE}; animation: mark ${LOOP}s infinite; }
.say { font-size: 14.5px; text-anchor: middle; }
@keyframes pill { 0%, ${on - 1}% { fill: ${INK}; } ${on}%, 100% { fill: ${SURFACE}; } }
@keyframes pilltext { 0%, ${on - 1}% { fill: ${BEIGE}; } ${on}%, 100% { fill: ${INK}; } }
@keyframes sample { 0% { opacity: 0.28; } 2%, ${on}% { opacity: 1; } ${on + 4}%, 100% { opacity: 0.28; } }
@keyframes arrow { 0%, ${on - 7}% { stroke: ${LINE}; stroke-dashoffset: 0; } ${on - 6}% { stroke: ${INK}; stroke-dashoffset: 0; } ${on + 2}% { stroke: ${INK}; stroke-dashoffset: -40; } ${on + 3}%, 100% { stroke: ${LINE}; stroke-dashoffset: -40; } }
@keyframes bar { from { transform: scaleY(0.35); } to { transform: scaleY(1); } }
@keyframes mark { 0%, 5% { fill: ${LINE}; } 9%, 100% { fill: ${INK}; } }`);
  nodes.forEach(([name, role], k) => {
    const x = xs[k];
    s += `\n<rect class="pill still" style="${d(k)}" x="${x - 100}" y="44" width="200" height="62" rx="31"/>
<text class="name pilltext" style="${d(k)}" x="${x}" y="82">${name}</text>
<text class="role" x="${x}" y="134">${role}</text>`;
    if (k < N - 1) s += `\n<path class="arrow" style="${d(k)}" d="M${x + 105} 75 H${x + 126}"/><path d="M${x + 122} 69 l7 6 l-7 6" fill="none" stroke="${GREY}" stroke-width="2"/>`;
  });
  const bars = (cx, y, n, hs) => Array.from({ length: n }, (_, i) => { const h = hs[i % hs.length]; return `<rect class="bar" style="animation-delay: ${-(i * 0.13).toFixed(2)}s" x="${cx - n * 5 + i * 10}" y="${y - h / 2}" width="5" height="${h}" rx="2.5"/>`; }).join("");
  const H = [14, 30, 46, 24, 52, 34, 18, 42, 56, 28, 16, 38, 48, 22, 12];
  const card = (x, dashed) => `<rect x="${x - 105}" y="176" width="210" height="118" rx="14" fill="${SURFACE}" stroke="${INK}" stroke-width="1.5"${dashed ? ' stroke-dasharray="5 5"' : ""}/>`;
  const said = (x, ys, lines) => lines.map((t, i) => `<text class="say" x="${x}" y="${ys[i]}">${t}</text>`).join("");
  // You: a voice, and the question as it was asked
  s += `\n<g class="sample still" style="${d(0)}">${bars(xs[0], 215, 19, H)}
<text class="mid" x="${xs[0]}" y="290" font-size="17">“यार, यह attention</text><text class="mid" x="${xs[0]}" y="316" font-size="17">आखिर होता क्या है?”</text></g>`;
  // Saaras: the transcript
  s += `\n<g class="sample still" style="${d(1)}">${card(xs[1], true)}
<text class="mid" x="${xs[1]}" y="220" font-size="16">यार, यह अटेंशन आखिर</text><text class="mid" x="${xs[1]}" y="246" font-size="16">होता क्या है?</text>
<text class="small mid" x="${xs[1]}" y="276">language found: hi-IN</text><text class="small mid" x="${xs[1]}" y="322">the words, as it heard them</text></g>`;
  // Sarvam 105B: a page with one sentence marked
  const px = xs[2] - 80, widths = [150, 136, 144, 120, 150, 150, 112, 140, 96];
  s += `\n<g class="sample still" style="${d(2)}"><rect x="${px - 15}" y="170" width="190" height="196" rx="8" fill="${SURFACE}" stroke="${INK}" stroke-width="1.5"/>
${widths.map((w, i) => i === 4 || i === 5 ? `<rect class="mark" style="${d(2)}" x="${px}" y="${190 + i * 19}" width="${w + 10}" height="9" rx="2"/>` : `<rect x="${px}" y="${190 + i * 19}" width="${w}" height="7" rx="2" fill="${LINE}"/>`).join("")}
<text class="small mid" x="${xs[2]}" y="392">its own words, page 3</text></g>`;
  // Mayura: that sentence in the asker's language, with the technical words left in English
  s += `\n<g class="sample still" style="${d(3)}">${card(xs[3])}
${said(xs[3], [214, 239, 264], ["एक attention function को", "ऐसे describe कर सकते हैं,", "जहाँ query और key-value …"])}
<text class="small mid" x="${xs[3]}" y="322">the same sentence, in Hindi</text></g>`;
  // Bulbul: the short answer, spoken
  s += `\n<g class="sample still" style="${d(4)}">${card(xs[4])}
${said(xs[4], [206, 229, 252], ["attention एक function है", "जो query और key value", "pairs को output में map …"])}
${bars(xs[4], 275, 13, [6, 12, 18, 10, 20, 14, 8])}<text class="small mid" x="${xs[4]}" y="322">spoken in Hindi</text></g>`;
  s += `\n<text class="small mid" x="600" y="440">The question, the transcript, the sentence in Hindi and the answer are real output from 25 December 2026.</text>\n</svg>\n`;
  writeFileSync(out + "/flow.svg", s);
}

// ---------- 2. The architecture: browser, our server, Sarvam ----------
{
  const N = 7, STEP = 3, LOOP = N * STEP, cols = [40, 455, 870], W = 290;
  const win = (k) => `animation-delay: ${k * STEP}s`;
  const pct = (100 / N).toFixed(2);
  let s = head(1200, 600, "The browser sends the question and the paper's text to our server. The server asks Saaras, Sarvam 105B, Mayura and Bulbul, and holds the API key. The browser never talks to Sarvam.", `
.col { fill: none; stroke: ${LINE}; stroke-width: 2; }
.title { font-family: Georgia, "Times New Roman", serif; font-size: 24px; text-anchor: middle; }
.box { fill: ${SURFACE}; stroke: ${INK}; stroke-width: 1.5; }
.lit { animation: lit ${LOOP}s infinite; }
.littext { animation: littext ${LOOP}s infinite; }
.item { font-size: 17px; font-weight: 600; text-anchor: middle; }
.sub { font-size: 13.5px; fill: ${GREY}; text-anchor: middle; }
.wire { fill: none; stroke: ${LINE}; stroke-width: 2.5; stroke-dasharray: 8 8; animation: wire ${LOOP}s infinite linear; }
.back { animation-name: wireback; }
.cap { font-size: 19px; text-anchor: middle; opacity: 0; animation: cap ${LOOP}s infinite; }
.all { font-size: 19px; text-anchor: middle; opacity: 0; }
@keyframes lit { 0%, ${pct - 1}% { fill: ${INK}; } ${pct}%, 100% { fill: ${SURFACE}; } }
@keyframes littext { 0%, ${pct - 1}% { fill: ${BEIGE}; } ${pct}%, 100% { fill: ${INK}; } }
@keyframes wire { 0% { stroke: ${INK}; stroke-dashoffset: 0; } ${pct}% { stroke: ${INK}; stroke-dashoffset: -96; } ${+pct + 0.5}%, 100% { stroke: ${LINE}; stroke-dashoffset: -96; } }
@keyframes wireback { 0% { stroke: ${INK}; stroke-dashoffset: 0; } ${pct}% { stroke: ${INK}; stroke-dashoffset: 96; } ${+pct + 0.5}%, 100% { stroke: ${LINE}; stroke-dashoffset: 96; } }
@keyframes cap { 0% { opacity: 0; } 1.5%, ${pct - 1.5}% { opacity: 1; } ${pct}%, 100% { opacity: 0; } }`);
  ["Your browser", "Our server", "Sarvam"].forEach((t, i) => { s += `\n<rect class="col" x="${cols[i]}" y="36" width="${W}" height="464" rx="18"/><text class="title" x="${cols[i] + W / 2}" y="80">${t}</text>`; });
  // lit: which steps (0 to 5) light this box
  const box = (c, y, name, sub, lit = [], dashed = false) => {
    const x = cols[c] + 20, cx = cols[c] + W / 2;
    // A box that lights in two steps gets two stacked copies, since one element runs one animation.
    const layers = lit.length ? lit : [null];
    return layers.map((k, i) => `\n<rect class="box${k === null ? "" : " lit"}" ${k === null ? "" : `style="${win(k)}"`} ${i ? 'fill-opacity="0"' : ""} x="${x}" y="${y}" width="${W - 40}" height="62" rx="14"${dashed ? ' stroke-dasharray="5 5"' : ""}/>`).slice(0, 1).join("") +
      `\n<text class="item${lit.length ? " littext" : ""}" ${lit.length ? `style="${win(lit[0])}"` : ""} x="${cx}" y="${y + (sub ? 27 : 37)}">${name}</text>` + (sub ? `<text class="sub${lit.length ? " littext" : ""}" ${lit.length ? `style="${win(lit[0])}"` : ""} x="${cx}" y="${y + 47}">${sub}</text>` : "");
  };
  s += box(0, 110, "The paper", "read on your device") + box(0, 206, "Ask panel", "your voice, or typing", [0]) + box(0, 302, "The paper's sentences", "word for word, with pages", [4]) + box(0, 414, "Audio player", "", [6]);
  s += box(1, 110, "The API key stays here", "never sent to the browser", [], true) + box(1, 254, "/api/ask", "answers one question") + box(1, 414, "/api/say", "speaks one signed reply");
  s += box(2, 110, "Saaras", "speech to text", [1]) + box(2, 206, "Sarvam 105B", "picks sentences by number", [2]) + box(2, 302, "Mayura", "translation", [3]) + box(2, 414, "Bulbul", "text to speech, streamed", [5]);
  const L = cols[0] + W - 20, SL = cols[1] + 20, SR = cols[1] + W - 20, VL = cols[2] + 20;
  const wire = (k, d, back = false) => `\n<path class="wire still${back ? " back" : ""}" style="${win(k)}" d="${d}"/>`;
  s += wire(0, `M${L} 237 H${L + 60} V285 H${SL}`) + wire(1, `M${SR} 272 H${SR + 62} V141 H${VL}`) + wire(2, `M${SR} 285 H${SR + 62} V237 H${VL}`) + wire(3, `M${SR} 298 H${SR + 62} V333 H${VL}`) + wire(4, `M${L} 333 H${L + 60} V300 H${SL}`, true)
    + wire(5, `M${L} 432 H${SL}`) + wire(5, `M${SR} 432 H${VL}`) + wire(6, `M${L} 458 H${SL}`, true) + wire(6, `M${SR} 458 H${VL}`, true);
  ["You ask. The question and the paper's text go to our server.", "Saaras turns the speech into words and finds the language.", "Sarvam 105B reads the numbered sentences and answers with numbers.", "Mayura puts the best sentence into your language.", "The page shows those sentences word for word, with their pages.", "The player asks for the voice, with a link only our server can sign.", "Bulbul's sound is passed on while it is still being made."]
    .forEach((t, k) => { s += `\n<text class="cap moving" style="${win(k)}" x="600" y="552">${k + 1}. ${t}</text>`; });
  s += `\n<text class="all still" x="600" y="552">The browser never talks to Sarvam. Every call goes through our server.</text>`;
  s += `\n</svg>\n`;
  writeFileSync(out + "/architecture.svg", s);
}
console.log("written");
