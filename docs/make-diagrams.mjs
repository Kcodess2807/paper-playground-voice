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

// ---------- 1. The two flows: asking a paper, and explaining it back ----------
{
  const STEP = 3, W = 1200, EDGE = 30, H = [14, 30, 46, 24, 52, 34, 18, 42, 56, 28, 16, 38, 48, 22, 12];
  const bars = (cx, y, n, hs) => Array.from({ length: n }, (_, i) => { const h = hs[i % hs.length]; return `<rect class="bar" style="animation-delay: ${-(i * 0.13).toFixed(2)}s" x="${cx - n * 5 + i * 10}" y="${y - h / 2}" width="5" height="${h}" rx="2.5"/>`; }).join("");
  const said = (x, y, lines, size = 15.5) => lines.map((t, i) => `<text class="mid" x="${x}" y="${y + i * 24}" font-size="${size}">${t}</text>`).join("");
  const card = (x, y, w, h, dashed) => `<rect x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="14" fill="${SURFACE}" stroke="${INK}" stroke-width="1.5"${dashed ? ' stroke-dasharray="5 5"' : ""}/>`;
  /** One flow: names that light up in turn, each with what it really produced under it. A node is [name, what it does, its sample, a note]. */
  const row = (id, top, title, nodes) => {
    const N = nodes.length, LOOP = N * STEP, on = 100 / N, gap = (W - 2 * EDGE) / N, w = Math.min(200, gap - 20), d = (k) => `animation-delay: ${k * STEP}s`;
    const css = `
.pill${id} { fill: ${SURFACE}; stroke: ${INK}; stroke-width: 1.5; animation: pill${id} ${LOOP}s infinite; }
.pilltext${id} { animation: pilltext${id} ${LOOP}s infinite; }
.sample${id} { opacity: 0.28; animation: sample${id} ${LOOP}s infinite; }
.arrow${id} { stroke: ${LINE}; stroke-width: 2.5; stroke-dasharray: 5 5; fill: none; animation: arrow${id} ${LOOP}s infinite linear; }
.mark${id} { fill: ${LINE}; animation: mark${id} ${LOOP}s infinite; }
@keyframes pill${id} { 0%, ${on - 1}% { fill: ${INK}; } ${on}%, 100% { fill: ${SURFACE}; } }
@keyframes pilltext${id} { 0%, ${on - 1}% { fill: ${BEIGE}; } ${on}%, 100% { fill: ${INK}; } }
@keyframes sample${id} { 0% { opacity: 0.28; } 2%, ${on}% { opacity: 1; } ${on + 4}%, 100% { opacity: 0.28; } }
@keyframes arrow${id} { 0%, ${on - 7}% { stroke: ${LINE}; stroke-dashoffset: 0; } ${on - 6}% { stroke: ${INK}; stroke-dashoffset: 0; } ${on + 2}% { stroke: ${INK}; stroke-dashoffset: -40; } ${on + 3}%, 100% { stroke: ${LINE}; stroke-dashoffset: -40; } }
@keyframes mark${id} { 0%, 5% { fill: ${LINE}; } 9%, 100% { fill: ${INK}; } }
@media (prefers-reduced-motion: reduce) { .mark${id} { fill: ${INK}; } }`;
    let s = `\n<text class="flow" x="${EDGE + 10}" y="${top + 4}">${title}</text>`;
    nodes.forEach(([name, role, sample, note], k) => {
      const x = EDGE + gap * (k + 0.5);
      s += `\n<rect class="pill${id} still" style="${d(k)}" x="${x - w / 2}" y="${top + 28}" width="${w}" height="56" rx="28"/>
<text class="name pilltext${id}" style="${d(k)}" x="${x}" y="${top + 63}"${N > 5 ? ' font-size="17"' : ""}>${name}</text>
<text class="role" x="${x}" y="${top + 110}">${role}</text>
<g class="sample${id} still" style="${d(k)}">${sample(x, top + 134, w, d(k))}<text class="small mid" x="${x}" y="${top + 292}">${note}</text></g>`;
      if (k < N - 1) s += `\n<path class="arrow${id}" style="${d(k)}" d="M${x + w / 2 + 2} ${top + 56} H${x + gap - w / 2 - 9}"/><path d="M${x + gap - w / 2 - 11} ${top + 50} l7 6 l-7 6" fill="none" stroke="${GREY}" stroke-width="2"/>`;
    });
    return { css, s };
  };
  const voice = (lines) => (x, y) => bars(x, y + 36, 15, H) + said(x, y + 100, lines.map((t, i, a) => (i ? "" : "“") + t + (i === a.length - 1 ? "”" : "")), 15);
  const words = (lines, more, dashed) => (x, y, w) => card(x, y, w - 8, 128, dashed) + said(x, y + 34, lines) + (more ? `<text class="small mid" x="${x}" y="${y + 112}">${more}</text>` : "");
  const spoken = (lines) => (x, y, w) => card(x, y, w - 8, 128) + said(x, y + 30, lines, 15) + bars(x, y + 104, 11, [6, 12, 18, 10, 20, 14, 8]);
  // Sarvam 105B: a page of the paper with the sentences it chose marked
  const page = (x, y, w, delay) => { const px = x - 75, widths = [150, 136, 144, 120, 150, 150]; return `<rect x="${px - 14}" y="${y}" width="178" height="128" rx="8" fill="${SURFACE}" stroke="${INK}" stroke-width="1.5"/>` + widths.map((v, i) => i === 3 || i === 4 ? `<rect class="markA" style="${delay}" x="${px}" y="${y + 16 + i * 18}" width="${v}" height="9" rx="2"/>` : `<rect x="${px}" y="${y + 16 + i * 18}" width="${v}" height="7" rx="2" fill="${LINE}"/>`).join(""); };
  // Sarvam Prism: how likely it holds each of the eight steps to be covered. Between the two lines it is not sure.
  const ODDS = [0.45, 0.67, 0.29, 0.28, 0.54, 0.47, 0.13, 0.66], YES = [1, 2, 8];
  const odds = (x, y, w) => { const left = x - 72, h = 96, base = y + 112; return card(x, y, w - 8, 128) + [0.25, 0.75].map((v) => `<path d="M${left - 6} ${base - v * h} H${left + 150}" stroke="${GREY}" stroke-width="1" stroke-dasharray="3 4"/>`).join("") + ODDS.map((v, i) => `<rect x="${left + i * 18.5}" y="${base - v * h}" width="11" height="${v * h}" rx="2" fill="${v >= 0.75 || v <= 0.25 ? INK : LINE}" stroke="${INK}" stroke-width="1"/>`).join(""); };
  // Sarvam 105B again: a plain yes or no for the steps Prism was not sure of
  const marks = (x, y, w, delay) => card(x, y, w - 8, 128) + ODDS.map((_, i) => { const cx = x - 66 + i * 18.8, yes = YES.includes(i + 1); return `<rect ${yes ? `class="markB" style="${delay}"` : `fill="${SURFACE}"`} x="${cx - 6.5}" y="${y + 38}" width="13" height="13" rx="3" stroke="${INK}" stroke-width="1.3"/><text class="small mid" x="${cx}" y="${y + 74}">${i + 1}</text>`; }).join("") + `<text class="small mid" x="${x}" y="${y + 106}">filled: covered</text>`;
  const A = row("A", 46, "Ask a paper out loud", [
    ["You", "ask out loud", voice(["इस paper में FastPitch,", "Glow-TTS से बेहतर क्यों है?"]), "a question about the paper"],
    ["Dictate", "hears it: speech to text", words(["इस पेपर में FastPitch", "ग्लो टीटीएस से बेहतर क्यों?"], "language found: hi-IN", true), "given the paper's own names"],
    ["Sarvam 105B", "finds the authors' sentences", page, "their own words, page 4"],
    ["Mayura", "puts one in your language", words(["इसके अलावा, हर vocoder", "के लिए, FastPitch …"], "technical words stay English"), "the same sentence, in Hindi"],
    ["Bulbul", "says it back: text to speech", spoken(["इस पेपर में FastPitch को", "Glow-TTS से बेहतर माना …"]), "spoken in Hindi"],
  ]);
  const B = row("B", 402, "Explain a paper back", [
    ["You", "say it in your own words", voice(["पहले हर शब्द numbers", "की list बन जाता है …"]), "after walking the model"],
    ["Dictate", "hears it", words(["पहले हर शब्द नंबर्स की", "लिस्ट बन जाता है, …"], "language found: hi-IN", true), "as it heard them"],
    ["Sarvam Translate", "puts it into English", words(["First, each word", "becomes a list of", "numbers, then …"]), "the same, in English"],
    ["Sarvam Prism", "marks all 8 steps at once", odds, "0.3 s: sure of 1 step of 8"],
    ["Sarvam 105B", "decides the unsure steps", marks, "5 s: steps 1, 2 and 8"],
    ["Bulbul", "says the result", spoken(["आपने 8 में से 3 steps", "cover कर लिए।"]), "spoken in Hindi"],
  ]);
  let s = head(W, 800, "Two flows. Asking a paper out loud: Dictate hears the question, Sarvam 105B finds the sentences the authors wrote, Mayura puts one into your language, Bulbul says the answer back. Explaining a paper back: Dictate hears you, Sarvam Translate puts it into English, Sarvam Prism marks all eight steps at once, Sarvam 105B decides the steps Prism was unsure of, Bulbul says the result. Sarvam 105B and Sarvam Prism are called through Token Factory. Saaras hears a command said on any page. Language Identification reads the language of a typed question.", `
.flow { font-family: Georgia, "Times New Roman", serif; font-size: 23px; }
.bar { fill: ${INK}; transform-box: fill-box; transform-origin: center; animation: bar 0.9s infinite ease-in-out alternate; }
@keyframes bar { from { transform: scaleY(0.35); } to { transform: scaleY(1); } }${A.css}${B.css}`);
  s += A.s + `\n<path d="M${EDGE + 10} 372 H${W - EDGE - 10}" stroke="${LINE}" stroke-width="1.5"/>` + B.s;
  s += `\n<text class="small mid" x="600" y="744">Sarvam 105B and Sarvam Prism are called through Token Factory. Saaras hears a command said on any page. Language Identification reads a typed question's language.</text>`;
  s += `\n<text class="small mid" x="600" y="768">Every question, transcript, sentence and mark here is real output from 26 December 2026.</text>\n</svg>\n`;
  writeFileSync(out + "/flow.svg", s);
}

// ---------- 2. The architecture: browser, our server, Sarvam ----------
{
  const N = 7, STEP = 3, LOOP = N * STEP, cols = [40, 455, 870], W = 290;
  const win = (k) => `animation-delay: ${k * STEP}s`;
  const pct = (100 / N).toFixed(2);
  let s = head(1200, 600, "The browser sends the question and the paper's text to our server. The server asks Dictate, Sarvam 105B, Mayura and Bulbul, and holds the API key. The browser never talks to Sarvam.", `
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
  s += box(2, 110, "Dictate", "speech to text", [1]) + box(2, 206, "Sarvam 105B", "picks sentences by number", [2]) + box(2, 302, "Mayura", "translation", [3]) + box(2, 414, "Bulbul", "text to speech, streamed", [5]) + `\n<text class="sub" x="${cols[2] + W / 2}" y="386">explaining back adds Sarvam Translate</text><text class="sub" x="${cols[2] + W / 2}" y="403">and Sarvam Prism, through /api/back</text>`;
  const L = cols[0] + W - 20, SL = cols[1] + 20, SR = cols[1] + W - 20, VL = cols[2] + 20;
  const wire = (k, d, back = false) => `\n<path class="wire still${back ? " back" : ""}" style="${win(k)}" d="${d}"/>`;
  s += wire(0, `M${L} 237 H${L + 60} V285 H${SL}`) + wire(1, `M${SR} 272 H${SR + 62} V141 H${VL}`) + wire(2, `M${SR} 285 H${SR + 62} V237 H${VL}`) + wire(3, `M${SR} 298 H${SR + 62} V333 H${VL}`) + wire(4, `M${L} 333 H${L + 60} V300 H${SL}`, true)
    + wire(5, `M${L} 432 H${SL}`) + wire(5, `M${SR} 432 H${VL}`) + wire(6, `M${L} 458 H${SL}`, true) + wire(6, `M${SR} 458 H${VL}`, true);
  ["You ask. The question and the paper's text go to our server.", "Dictate turns the speech into words and finds the language.", "Sarvam 105B reads the numbered sentences and answers with numbers.", "Mayura puts the best sentence into your language.", "The page shows those sentences word for word, with their pages.", "The player asks for the voice, with a link only our server can sign.", "Bulbul's sound is passed on while it is still being made."]
    .forEach((t, k) => { s += `\n<text class="cap moving" style="${win(k)}" x="600" y="552">${k + 1}. ${t}</text>`; });
  s += `\n<text class="all still" x="600" y="552">The browser never talks to Sarvam. Every call goes through our server.</text>`;
  s += `\n</svg>\n`;
  writeFileSync(out + "/architecture.svg", s);
}
console.log("written");
