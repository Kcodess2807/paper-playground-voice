/** The languages the site can be shown and heard in, each under its own name. A test checks this against the list Bulbul speaks. */
export const TONGUES = {
  "en-IN": "English",
  "hi-IN": "हिन्दी",
  "bn-IN": "বাংলা",
  "gu-IN": "ગુજરાતી",
  "kn-IN": "ಕನ್ನಡ",
  "ml-IN": "മലയാളം",
  "mr-IN": "मराठी",
  "od-IN": "ଓଡ଼ିଆ",
  "pa-IN": "ਪੰਜਾਬੀ",
  "ta-IN": "தமிழ்",
  "te-IN": "తెలుగు",
};
export type Tongue = keyof typeof TONGUES;
/** The code a browser uses for a language: Sarvam writes Odia as "od", the web writes "or". */
export const html = (code: string) => code.slice(0, 2).replace("od", "or");
/** The first of the browser's own languages that we have, when it is not English. */
export const spoken = (theirs: readonly string[]) =>
  (Object.keys(TONGUES) as Tongue[]).find((code) => code !== "en-IN" && theirs.some((t) => t.toLowerCase().split("-")[0] === html(code)));

// One choice for the whole site: the menus and buttons, and the voice that reads a step. The name of the key is older than the menus.
const KEY = "hear";
export const chosen = () => {
  try {
    const kept = localStorage.getItem(KEY);
    return kept && kept in TONGUES ? (kept as Tongue) : undefined;
  } catch {
    return undefined;
  }
};
export const choose = (code: Tongue) => {
  try {
    localStorage.setItem(KEY, code);
  } catch {
    /* A browser may keep nothing. */
  }
  dispatchEvent(new CustomEvent("tongue", { detail: code }));
};

/** What is left alone: code, sums, pictures, and anything already marked as being in a language of its own or as the paper's words. */
export const KEPT = "script, style, code, pre, math, svg, canvas, select, datalist, [data-keep], [lang]:not(html):not([data-put])";
/** The English an element shows, as the list of words to translate has it. */
export const said = (text: string) => text.replace(/\s+/g, " ").trim();
const shapes = new WeakMap<object, Map<string, string>>();
/** A piece of English in the chosen language. A sentence that differs from a known one only in its numbers borrows that one's translation and keeps its own numbers: the count of papers in a dot depends on the size of the screen. */
export function worded(words: Record<string, string>, text: string) {
  const hit = words[text];
  if (hit !== undefined || !/\d/.test(text)) return hit;
  let known = shapes.get(words);
  if (!known)
    shapes.set(
      words,
      (known = new Map(
        Object.keys(words)
          .filter((k) => /\d/.test(k))
          .map((k) => [k.replace(/\d+/g, "#"), k]),
      )),
    );
  const like = known.get(text.replace(/\d+/g, "#"));
  if (!like) return undefined;
  // Only when the translation shows the same numbers in the same order. One that spells a number out, or moves it, is left alone.
  const theirs = like.match(/\d+/g)!,
    ours = text.match(/\d+/g)!;
  if ((words[like].match(/\d+/g) ?? []).join() !== theirs.join()) return undefined;
  let i = 0;
  return words[like].replace(/\d+/g, () => ours[i++]);
}
