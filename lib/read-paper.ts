/** Finds the kind of model and its settings in a paper's own words. Plain rules, no AI: every value keeps the sentence and page it came from. */
export type Kind =
  | "transformer"
  | "convolutional"
  | "unet"
  | "diffusion"
  | "graph"
  | "gan"
  | "recurrent"
  | "autoencoder"
  | "agent"
  | "network"
  | "experts"
  | "words"
  | "trying"
  | "memory"
  | "ring"
  | "leader"
  | "balance"
  | "cache"
  | "pack"
  | "split"
  | "search"
  | "copies"
  | "order"
  | "batch"
  | "shrink";
export type Setting = "layers" | "heads" | "width" | "steps";
export type Found = { value: number; page: number; quote: string };
export type Reading = {
  title: string;
  kind?: Kind;
  /** Where the kind is named, and how often. */ why?: { page: number; quote: string; times: number };
  /** Most likely first. */ found: Record<Setting, Found[]>;
  shortcuts: boolean;
  parts: "encoder" | "decoder" | "both";
  patches: boolean;
};

export const KINDS: Record<Kind, RegExp> = {
  transformer: /\btransformers?\b|self-attention/gi,
  convolutional: /convolutional (?:neural )?net\w*|\bconvnets?\b|\bCNNs?\b|residual (?:net|learning|block)\w*|\bresnets?\b/gi,
  unet: /\bu-?net\b|up-?convolution|contracting path/gi,
  diffusion: /\bdiffusion (?:probabilistic |generative )?(?:model|process)\w*|\bdenoising diffusion|\bDDPMs?\b/gi,
  graph: /graph (?:convolution|neural|attention)\w*|\bGCNs?\b|\bGNNs?\b|message passing/gi,
  gan: /generative adversarial|adversarial net\w*|\bdiscriminat(?:or|ive model)\b|\bGANs?\b/gi,
  recurrent: /\bLSTMs?\b|\bGRUs?\b|recurrent (?:neural )?net\w*|\bRNNs?\b/gi,
  autoencoder: /auto-?encod(?:er|ing)\w*|\bVAEs?\b/gi,
  agent:
    /\b(?:LLM|language|autonomous|generative|web|software|embodied|AI)[- ]agents?\b|\bagentic\b|multi-agent|\bagents?\b(?= (?:can|must|observes?|acts?|receives?|takes?|interacts?|learns?|to))|\btool (?:use|calls?|calling)\b/gi,
  network: /multi-?layer(?:ed)? perceptrons?|\bback-?propagat\w*|multi-?layer(?:ed)? (?:neural |feed-?forward )net\w*/gi,
  experts: /mixtures?[- ]of[- ](?:local |sparse )?experts?|\bMoEs?\b|local experts|expert (?:networks?|layers?|routing)/gi,
  words: /\bword (?:vectors?|embeddings?|representations?)|\bword2vec\b|\bGloVe\b|skip-?gram/gi,
  trying: /reinforcement learning|\bQ-(?:learning|networks?|function)|\bDQNs?\b|policy (?:gradient|optimization)\w*|actor-critic/gi,
  memory: /\bHopfield\b|associative memor\w*|content-addressable/gi,
  ring: /consistent hashing|hash(?:ing)? ring|distributed hash tables?|\bDHTs?\b|virtual nodes/gi,
  leader: /\bPaxos\b|\bRaft\b|leader election|consensus (?:algorithm|protocol)s?|replicated (?:log|state machine)s?|\bquorums?\b/gi,
  balance: /load[- ]balanc\w+|tail latenc\w+|\bqueue(?:ing)? (?:delay|length|theory)|hedged requests?/gi,
  cache: /\bmemcached?\b|cache (?:hit|miss)\w*|\bcaching (?:layer|tier|system)s?|\bLRU\b|web cach\w+/gi,
  pack: /cluster (?:manager|management|scheduler|scheduling)\w*|\bbin[- ]packing\b|\bKubernetes\b|resource offers?|job scheduler/gi,
  split: /\bMapReduce\b|map and reduce|data-?parallel|resilient distributed datasets?|\bRDDs?\b|\bdataflow\b/gi,
  copies: /re-?replicat\w+|chunk ?servers?|replication factor|mean time (?:between|to) (?:failures?|repair)|\bMTBF\b|chaos engineering/gi,
  search: /nearest[- ]neighbou?r (?:search|retrieval)|vector (?:search|database|index)\w*|similarity search|inverted (?:file|index)/gi,
  order:
    /\bBLAS\b|matrix[- ](?:matrix )?multipl\w+|cache[- ](?:oblivious|blocking|efficient)|loop (?:tiling|interchange|nests?|transformations?)|\bGEMM\b|auto-?tun\w+/gi,
  batch:
    /(?:adaptive|dynamic|continuous) batching|batch(?:ing)? (?:size|quer\w+|requests?)|(?:model|inference|prediction)[- ]serving|serving systems?/gi,
  shrink: /\bquantiz\w+|\bprun(?:e|ed|ing)\b|model compression|low[- ]precision|binar(?:y|ized) (?:weights?|neural)|\bint8\b/gi,
};
export const KIND_NAMES: Record<Kind, string> = {
  transformer: "Transformer",
  convolutional: "Convolutional network",
  unet: "U-Net",
  diffusion: "Diffusion model",
  graph: "Graph network",
  gan: "Generative adversarial network",
  recurrent: "Recurrent network",
  autoencoder: "Autoencoder",
  agent: "Agent",
  network: "Plain neural network",
  experts: "Mixture of experts",
  words: "Word map",
  trying: "Learner by trial and error",
  memory: "Memory network",
  ring: "Hash ring",
  leader: "Leader election",
  balance: "Load balancer",
  cache: "Cache",
  pack: "Job scheduler",
  split: "Split-up job",
  search: "Nearest-note search",
  copies: "Spare copies",
  order: "Matrix multiply",
  batch: "Batching server",
  shrink: "Shrunk network",
};
export const USES: Record<Kind, Setting[]> = {
  transformer: ["layers", "heads", "width"],
  convolutional: ["layers"],
  unet: [],
  diffusion: ["steps"],
  graph: ["layers"],
  gan: [],
  recurrent: ["layers", "width"],
  autoencoder: [],
  agent: [],
  network: ["layers"],
  experts: [],
  words: ["width"],
  trying: [],
  memory: [],
  ring: [],
  leader: [],
  balance: [],
  cache: [],
  pack: [],
  split: [],
  search: [],
  copies: [],
  order: [],
  batch: [],
  shrink: [],
};
const LIMIT: Record<Setting, [number, number]> = { layers: [1, 1500], heads: [1, 128], width: [8, 65536], steps: [10, 10000] };

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"],
  NUM = `(\\d+(?:,\\d{3})*|${WORDS.slice(1).join("|")})`;
const number = (s: string) => {
  const w = WORDS.indexOf(s.toLowerCase());
  return w > 0 ? w : +s.replace(/,/g, "");
};
/** Clearest wording first. A match here beats a passing mention further down the list. */
const RULES: Record<Setting, string[]> = {
  layers: [
    `\\b(?:stack|composed|consists?) of (?:a stack of )?(?:[NL] ?= ?${NUM} (?:identical )?|${NUM} (?:identical |transformer |encoder |decoder |stacked ))(?:layers|blocks)`,
    `\\b[NL] ?= ?${NUM}\\b(?= identical| layers|,? ?[HAhd] ?=)`,
    `\\b(?:has|have|with|use|uses|used|using|train|consider)(?: an?)? (?:total of )?${NUM}[- ](?:hidden |weight |convolutional |stacked |transformer |LSTM )?layers?\\b`,
    `(?<![×x] ?)\\b${NUM}[- ](?:weight |convolutional |hidden )?layers?\\b`,
  ],
  heads: [
    `\\b[hA] ?= ?${NUM}\\b(?= parallel| attention| heads|[ ).,;])`,
    `\\b(?:with|use|uses|using|has|employ) ${NUM} (?:self-attention |attention |parallel )?heads`,
    `(?<!of )\\b${NUM} (?:self-attention |attention )?heads\\b`,
  ],
  width: [
    `\\bd ?_?\\{?model\\}? ?= ?${NUM}`,
    `\\b[HD] ?= ?${NUM}\\b`,
    `hidden (?:size|dimension|state)s?(?: of| is| ?=|:)? ?${NUM}`,
    `\\b${NUM}[- ](?:dimensional (?:hidden|embedding|latent|word)|hidden units|cells|units)`,
    `latent[^.]{0,30}dimension(?:s|ality)?(?: of| is| ?=) ?${NUM}`,
  ],
  steps: [`\\bT ?= ?${NUM}\\b`, `\\b${NUM} (?:diffusion |denoising |noise |sampling |time)(?:steps|step)\\b`],
};
/** Someone else's model, or only part of this one. */
const PASSING = /\b(?:last|first|after|top|every|previous|sum all|next|layers? \d+ of)\s*$/i;

/** The heading of a reference list: the word, then an entry that opens with a name or a key in brackets, such as "[1]" or "[Bahdanau et al.2015]". */
const REFERENCES = /\b(?:References|REFERENCES|Bibliography)\b(?=[ .]*(?:\[|[A-Z]))/;
/** Words split over two lines are joined, and the reference list is dropped. */
export function clean(pages: string[]) {
  const text = pages.map((p) => p.replace(/([a-z])-\n([a-z])/g, "$1$2").replace(/\s+/g, " "));
  const end = text.findLastIndex((p, i) => i > 0 && REFERENCES.test(p));
  if (end < 0) return { text, body: text };
  const cut = text[end].search(REFERENCES);
  return { text, body: [...text.slice(0, end), text[end].slice(0, cut)] };
}
export function sentence(page: string, at: number, length: number) {
  const before = page.slice(Math.max(0, at - 160), at),
    after = page.slice(at + length, at + length + 120);
  const start = Math.max(...[...before.matchAll(/[.?!] (?=[A-Z])/g)].map((m) => m.index + 2), 0),
    stop = after.search(/[.?!](?: |$)/);
  const cutFront = !start && at > 160,
    cutBack = stop < 0 && after.length === 120;
  return `${cutFront ? "…" : ""}${before.slice(cutFront ? before.indexOf(" ") + 1 : start)}${page.slice(at, at + length)}${stop < 0 ? (cutBack ? after.slice(0, after.lastIndexOf(" ")) + "…" : after) : after.slice(0, stop + 1)}`.trim();
}
/** "Layers | Hidden size | MLP size | Heads", then a row of numbers. */
function table(page: string, n: number): Partial<Record<Setting, Found>> {
  const head = /\bLayers\b[^.\d]{0,80}?\bHeads\b/i.exec(page);
  if (!head) return {};
  const columns = [...head[0].matchAll(/layers|hidden size|width|MLP(?: size)?|heads/gi)].map((m) => m[0].toLowerCase());
  const after = page.slice(head.index + head[0].length, head.index + head[0].length + 160),
    row = new RegExp(`(?:^|\\s)((?:\\d[\\d,]* ){${columns.length}})`).exec(after + " ");
  if (!row) return {};
  const values = row[1].trim().split(" ").map(number),
    at = (name: RegExp) => values[columns.findIndex((c) => name.test(c))],
    quote = `${head[0]} … ${after.slice(0, row.index + row[0].length).trim()}`;
  return Object.fromEntries(
    (
      [
        ["layers", /layers/],
        ["heads", /heads/],
        ["width", /hidden|width/],
      ] as const
    )
      .filter(([, r]) => at(r))
      .map(([k, r]) => [k, { value: at(r), page: n, quote }]),
  );
}

export function readPaper(pages: string[], name = "Your paper"): Reading {
  const { body } = clean(pages),
    front = body.slice(0, 2).join(" ");
  // The first two pages say what a paper is about; later pages mostly mention other people's models.
  const title = (/^[\s\S]{0,300}/.exec(pages[0] ?? "")?.[0] ?? "").toLowerCase();
  const scores = (Object.keys(KINDS) as Kind[])
    .map((kind) => {
      const count = (s: string) => s.match(KINDS[kind])?.length ?? 0;
      return {
        kind,
        times: body.reduce((n, p) => n + count(p), 0),
        score: count(title) * 8 + count(front) * 3 + body.reduce((n, p) => n + count(p), 0),
      };
    })
    .sort((a, b) => b.score - a.score);
  const best = scores[0],
    kind = best.score >= 12 ? best.kind : undefined;
  let why: Reading["why"];
  if (kind) {
    const said = body.flatMap((p, i) =>
      [...p.matchAll(KINDS[kind])].map((m) => ({ page: i + 1, quote: sentence(p, m.index, m[0].length) })),
    );
    // The first mention is often the title, run together with the authors' names. A later sentence reads better.
    why = {
      ...(said.find(
        (s) => !/[@∗†‡]|University|arXiv/.test(s.quote) && s.quote.length > 50 && s.quote.endsWith(".") && !s.quote.startsWith("…"),
      ) ?? said[0]),
      times: best.times,
    };
  }

  const tables = body.map((p, i) => table(p, i + 1)).find((t) => Object.keys(t).length);
  const found = Object.fromEntries(
    (Object.keys(RULES) as Setting[]).map((setting) => {
      const seen = new Map<number, Found & { rank: number; times: number }>();
      if (tables?.[setting]) seen.set(tables[setting].value, { ...tables[setting], rank: 0.5, times: 1 });
      RULES[setting].forEach((rule, rank) =>
        body.forEach((page, i) => {
          for (const m of page.matchAll(new RegExp(rule, setting === "width" || setting === "heads" || setting === "steps" ? "g" : "gi"))) {
            const said = m.slice(1).find(Boolean)!,
              value = number(said),
              [low, high] = LIMIT[setting];
            if (!(value >= low && value <= high) || PASSING.test(page.slice(0, m.index + m[0].indexOf(said)).slice(-20))) continue;
            const old = seen.get(value);
            if (old) old.times++;
            else seen.set(value, { value, page: i + 1, quote: sentence(page, m.index, m[0].length), rank, times: 1 });
          }
        }),
      );
      return [
        setting,
        [...seen.values()]
          .filter((f) => setting !== "layers" || kind !== "convolutional" || f.value > 4)
          .sort((a, b) => a.rank - b.rank || (a.rank < 1.5 ? 0 : b.times - a.times))
          .slice(0, 6)
          .map(({ value, page, quote }) => ({ value, page, quote })),
      ];
    }),
  ) as Reading["found"];

  const all = body.join(" "),
    has = (r: RegExp) => all.match(r)?.length ?? 0;
  const both = has(/encoder-decoder|encoder and decoder|\bthe decoder\b/gi),
    one = has(/bidirectional|encoder-only|transformer encoder/gi),
    causal = has(/decoder-only|autoregressive language model|\bGPT\b|language models are/gi);
  return {
    title: name,
    kind,
    why,
    found,
    shortcuts: has(/residual (?:connection|learning|net|block)|shortcut connection|skip connection/gi) > 1,
    parts: both >= Math.max(one, causal) ? "both" : one >= causal ? "encoder" : "decoder",
    patches: has(/image patch|\bpatches\b/gi) > 3,
  };
}
/**
 * The names a paper uses more than once that a listener would not know how to spell: a capital, a digit or a plus sign inside
 * the word, as in "IndicBERT", "wav2vec", "HiFi-GAN", "chrF++" and "BLEU". The commonest come first. Dictate is given them.
 */
export function names(texts: string[], most = 80) {
  const seen = new Map<string, number>();
  for (const text of texts)
    for (const [word] of text.matchAll(/\b[A-Za-z]+[A-Z0-9+][\w+-]*(?<!-)/g))
      if (word.length >= 3 && word.length <= 30) seen.set(word, (seen.get(word) ?? 0) + 1);
  return [...seen]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, most)
    .map(([word]) => word);
}
/** The page about a landmark paper for the kinds that have one. Kept here so small components need not load the pages' text. */
export const PAPERS: Partial<Record<Kind, string>> = {
  transformer: "attention-is-all-you-need",
  convolutional: "deep-residual-learning",
  graph: "graph-networks",
  agent: "react",
};
