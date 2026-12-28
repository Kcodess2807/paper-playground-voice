import { answer, type Answer, translator, VERSION } from "./translator";
export type Ask = { text: string; off: number[]; /** Also say what it writes with every head on. */ usual: boolean };
export type Tell = { loaded: number } | { answer: Answer; usual?: string } | { failed: string };
const tell = (t: Tell) => postMessage(t);
/** Browsers may refuse to keep so large a file by themselves, so it is put away on purpose. Without a store it is simply fetched again. */
const NAME = `translator-${VERSION}`,
  FILE = `/live/translator.bin?v=${VERSION}`;
const weights = async () => {
  const store = await caches.open(NAME).catch(() => undefined),
    kept = await store?.match(FILE).catch(() => undefined);
  if (kept) return kept.arrayBuffer();
  const bin = await fetch(FILE);
  if (!bin.ok) throw new Error("not found");
  const parts: Uint8Array[] = [];
  let got = 0,
    said = 0;
  const r = bin.body!.getReader();
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    if (got - said > 5e5) {
      said = got;
      tell({ loaded: Math.min(0.99, got / 42131328) });
    }
  }
  const whole = new Uint8Array(got);
  let at = 0;
  for (const p of parts) {
    whole.set(p, at);
    at += p.length;
  }
  store
    ?.put(FILE, new Response(whole))
    .then(async () => {
      for (const n of await caches.keys()) if (n.startsWith("translator-") && n !== NAME) await caches.delete(n);
    })
    .catch(() => {});
  return whole.buffer;
};
const ready = (async () => {
  const [bin, book] = await Promise.all([weights(), fetch(`/live/translator.json?v=${VERSION}`)]);
  if (!book.ok) throw new Error("not found");
  const words = await book.json(),
    net = translator(bin, words);
  tell({ loaded: 1 });
  return { net, words: words.words as string[] };
})();
ready.catch((e) => tell({ failed: String(e?.message ?? e) }));
onmessage = async ({ data: { text, off, usual } }: MessageEvent<Ask>) => {
  try {
    const { net, words } = await ready,
      ids = net.cut(text),
      go = (gone: number[]) => answer(text, ids, net.say(ids, new Set(gone)), words);
    const whole = usual ? go([]).german : undefined;
    tell({ answer: go(off), usual: whole });
  } catch (e) {
    tell({ failed: String(e) });
  }
};
