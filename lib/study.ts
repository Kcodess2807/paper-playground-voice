import { clean, type Kind, KINDS, sentence } from "./read-paper";

/** A study sheet for any paper, made from its own words by plain rules. Nothing here is written by an AI: every line is the paper's text, a count of it, or a fixed explanation of a standard term. */
export type Study = {
  pages: number;
  /** The first sentence under each figure and table we could read. */
  figures: { name: string; text: string; page: number }[];
  /** The paper's own summary, word for word. */
  abstract?: string;
  /** Its numbered sections, in order. */
  outline: { n: number; name: string; page: number }[];
  /** Every kind of model or system it talks about, most mentioned first, with the first sentence that names it. */
  ideas: { kind: Kind; times: number; page: number; quote: string }[];
  /** Standard terms it uses, most used first. */
  terms: { term: string; plain: string; times: number; kind?: Kind }[];
};

/** A term as papers write it, how to find it, what it means in plain words, and the working model that shows it. */
export const GLOSSARY: [string, RegExp, string, Kind?][] = [
  ["Self-attention", /self-attention/gi, "Every word looks at every other word to decide which ones matter to it.", "transformer"],
  [
    "Attention head",
    /attention heads?|multi-head/gi,
    "One of several lookers working side by side, each free to watch for something different.",
    "transformer",
  ],
  [
    "Positional encoding",
    /positional (?:encoding|embedding)s?/gi,
    "Numbers added to each word that say where in the sentence it stands.",
    "transformer",
  ],
  ["Token", /\btokens?\b/gi, "A piece of text the model reads as one unit: a word, part of a word, or a letter.", "transformer"],
  ["Softmax", /\bsoftmax\b/gi, "Turns a list of scores into shares that add up to one.", "transformer"],
  ["Encoder", /\bencoders?\b/gi, "The part that reads the input and turns it into numbers."],
  ["Decoder", /\bdecoders?\b/gi, "The part that turns numbers back into an output."],
  [
    "Embedding",
    /\bembeddings?\b/gi,
    "A list of numbers that stands for a word or thing, placed so that similar things sit close together.",
    "words",
  ],
  [
    "Residual connection",
    /(?:residual|skip|shortcut) connections?/gi,
    "A shortcut that carries a layer's input past it, so that deep stacks still learn.",
    "convolutional",
  ],
  ["Convolution", /\bconvolutions?\b|\bconvolutional\b/gi, "Sliding one small pattern detector over the whole picture.", "convolutional"],
  [
    "Pooling",
    /\b(?:max|average)[- ]pooling\b|\bdownsampl\w+/gi,
    "Shrinking the picture so that later layers see larger shapes.",
    "convolutional",
  ],
  [
    "Backpropagation",
    /back-?propagat\w+/gi,
    "Working out, from the output backwards, how much each number is to blame for the error.",
    "network",
  ],
  [
    "Gradient descent",
    /gradient descent|\bSGD\b/g,
    "Nudging every number in the model a little in the direction that lowers its error, again and again.",
    "network",
  ],
  ["Overfitting", /\bover-?fit\w*/gi, "Learning the practice examples by heart and doing worse on new ones.", "network"],
  ["Hyperparameter", /hyper-?parameters?/gi, "A setting chosen before training, such as the number of layers.", "network"],
  ["Epoch", /\bepochs?\b/gi, "One pass through all the practice examples.", "network"],
  ["Dropout", /\bdropout\b/gi, "Switching off random parts during practice, so the model cannot lean on any one of them."],
  ["Normalization", /(?:batch|layer) normali[sz]ation/gi, "Rescaling the numbers that flow between layers, so training stays steady."],
  ["Fine-tuning", /\bfine-?tun\w+/gi, "More training of an already trained model, on a smaller and more special task.", "shrink"],
  ["Latent", /\blatents?\b/gi, "The short list of numbers a model squeezes its input into.", "autoencoder"],
  ["Generator", /\bgenerators?\b/gi, "The network that makes new examples.", "gan"],
  ["Discriminator", /\bdiscriminators?\b/gi, "The network that tries to tell real examples from made ones.", "gan"],
  ["Denoising", /\bdenois\w+/gi, "Removing noise step by step until a picture appears.", "diffusion"],
  ["Hidden state", /hidden states?/gi, "What a network carries forward from the words it has already read.", "recurrent"],
  ["Message passing", /message passing/gi, "Each point in a graph updates itself from what its neighbours say.", "graph"],
  ["Reward", /\brewards?\b/gi, "The score a learner gets for what it did. It learns to collect more.", "trying"],
  ["Prompt", /\bprompt(?:s|ing)?\b/gi, "The text given to a language model to tell it what to do.", "agent"],
  ["Tool use", /\btool (?:use|calls?|calling)\b/gi, "The model asks a program to do something for it, such as a search.", "agent"],
  ["Nearest neighbour", /nearest[- ]neighbou?rs?/gi, "The stored items most like the one you asked about.", "search"],
  ["Quantization", /\bquantiz\w+/gi, "Storing each number with fewer bits.", "shrink"],
  ["Pruning", /\bprun(?:e|ed|ing)\b/gi, "Cutting the connections that matter least.", "shrink"],
  ["Latency", /\blatenc(?:y|ies)\b/gi, "How long one request waits for its answer.", "batch"],
  ["Throughput", /\bthroughput\b/gi, "How many requests are answered in a given time.", "batch"],
  ["Cache", /\bcach(?:e|es|ed|ing)\b/gi, "A small fast memory that holds answers likely to be asked for again.", "cache"],
  ["Load balancing", /load[- ]balanc\w+/gi, "Spreading incoming work across servers so that none is swamped.", "balance"],
  ["Scheduler", /\bschedul(?:er|ers|ing)\b/gi, "The part that decides which machine runs which job.", "pack"],
  ["Straggler", /\bstragglers?\b/gi, "A slow worker that holds up a job the others have finished.", "split"],
  [
    "Replication",
    /\breplicat\w+|\breplicas?\b/gi,
    "Keeping the same data on several machines, so that one failure loses nothing.",
    "copies",
  ],
  ["Fault tolerance", /fault[- ]toleran\w+/gi, "Carrying on correctly when some machines fail.", "copies"],
  ["Leader", /\bleaders?\b/gi, "The one server the others follow, so they never disagree about the order of changes.", "leader"],
  [
    "Quorum",
    /\bquorums?\b|majority of (?:the )?(?:servers|nodes|replicas|cluster)/gi,
    "More than half of the servers. A decision counts only once that many agree.",
    "leader",
  ],
];

const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
/** Numbered headings that follow one another: 1, 2, 3 or I, II, III. A line counts only if it carries the next number, or the one after when a heading could not be read. That keeps out table rows and reference lists. */
function outline(pages: string[]) {
  const out: Study["outline"] = [];
  let dotted: boolean | undefined;
  pages.forEach((p, i) => {
    for (const raw of p.split("\n")) {
      // Small capitals come out of a PDF as "I NTRODUCTION".
      const m = /^(\d{1,2}|[IVX]{1,4})(\.?)\s+([A-Z][A-Za-z0-9 ,:&'’()/?+-]{2,70})$/.exec(
        raw.trim().replace(/\b([A-Z]) (?=[A-Z]{2})/g, "$1"),
      );
      if (!m) continue;
      const n = /^\d/.test(m[1]) ? +m[1] : ROMAN.indexOf(m[1]) + 1,
        name = m[3].trim();
      const next = (out.at(-1)?.n ?? 0) + 1,
        caps = name === name.toUpperCase();
      // A paper writes all its headings one way, "3 Method" or "3. Method". Numbered steps of a proof are written the other way.
      if (
        (dotted ?? !!m[2]) !== !!m[2] ||
        (n !== next && (n !== next + 1 || !out.length)) ||
        (caps && /(?:^| )[A-Z](?: |$)/.test(name)) ||
        name.split(" ").length > 9 ||
        /[,:&(/-]$/.test(name) ||
        (name.match(/\(/g)?.length ?? 0) !== (name.match(/\)/g)?.length ?? 0)
      )
        continue;
      out.push({ n, name: caps ? name[0] + name.slice(1).toLowerCase() : name, page: i + 1 });
      dotted = !!m[2];
    }
  });
  return out.length > 2 ? out : [];
}
/** The words between "Abstract" and the first heading after it. */
function abstract(text: string[]) {
  const front = text.slice(0, 2).join(" "),
    from = /\bAbstract\b\s*[:.—–-]?\s*/i.exec(front);
  if (!from) return undefined;
  const rest = front.slice(from.index + from[0].length, from.index + from[0].length + 3200),
    stop = rest.search(
      /\s(?:(?:1|I)\.?\s+(?:Introduction|INTRODUCTION)|Keywords|Index Terms|CCS Concepts|Categories and Subject)\b|\s[∗†‡*]\s?[A-Z]/,
    );
  const body = (stop < 0 ? rest : rest.slice(0, stop)).trim(),
    end = Math.max(body.lastIndexOf(". "), body.endsWith(".") ? body.length - 1 : -1);
  return stop >= 0 && end > 200 ? body.slice(0, end + 1) : undefined;
}
/** The paper's own words under each figure and table: the first sentence, and the page it is on. A caption is a line that opens with "Figure 3:" or "Table 2."; only the first of each number counts, so a mention in the text is not taken twice. */
export function captions(pages: string[]) {
  const out: { name: string; text: string; page: number }[] = [],
    seen = new Set<string>();
  pages.forEach((p, i) => {
    const lines = p.split("\n");
    lines.forEach((raw, at) => {
      const m = /^(Figure|Fig\.|Table)\s?(\d{1,2})\s?[:.]\s+(\S.*)$/.exec(raw.trim());
      if (!m) return;
      const name = `${m[1] === "Table" ? "Table" : "Figure"} ${+m[2]}`;
      if (seen.has(name)) return;
      // A caption runs over several lines, and a word may be split at the end of one. A page number or the next caption ends it.
      const more = lines.slice(at + 1, at + 5).map((l) => l.trim()),
        cut = more.findIndex((l) => /^\d*$|^(?:Figure|Fig\.|Table|Algorithm)\s?\d/.test(l)),
        rest = cut < 0 ? more : more.slice(0, cut);
      const join = (a: string, b: string) => (a.endsWith("-") ? a.slice(0, -1) + b : `${a} ${b}`),
        open = (t: string) => (t.match(/\(/g)?.length ?? 0) > (t.match(/\)/g)?.length ?? 0);
      const whole = rest.reduce((t, l) => (/[.!?]$/.test(t) || t.length > 220 ? t : join(t, l)), m[3]),
        stop = whole.search(/(?<!\b(?:vs|al|Fig|Eq|Sec|e\.g|i\.e|cf|resp))[.!?](?= [A-Z(]|$)/);
      // With no full stop to end on, the caption is its first line, read on only to close a bracket.
      let first = stop > 5 ? whole.slice(0, stop + 1) : m[3];
      if (stop <= 5)
        for (const l of rest.slice(0, 2)) {
          if (!open(first) && !first.endsWith("-")) break;
          first = join(first, l);
        }
      if (first.length < 12 || !/[a-z]{3}/.test(first) || open(first)) return;
      seen.add(name);
      out.push({ name, text: first.length > 220 ? `${first.slice(0, first.lastIndexOf(" ", 220))}…` : first, page: i + 1 });
    });
  });
  return out;
}
export function study(pages: string[]): Study {
  const { text, body } = clean(pages),
    count = (r: RegExp) => body.reduce((n, p) => n + (p.match(r)?.length ?? 0), 0);
  const ideas = (Object.keys(KINDS) as Kind[])
    .flatMap((kind) => {
      const said = body.flatMap((p, i) =>
        [...p.matchAll(KINDS[kind])].map((m) => ({ page: i + 1, quote: sentence(p, m.index, m[0].length) })),
      );
      // The first mention is often the title, run together with the authors' names. A later sentence reads better.
      return said.length > 4
        ? [
            {
              kind,
              times: said.length,
              ...(said.find(
                (s) => !/[@∗†‡]|University|arXiv/.test(s.quote) && s.quote.length > 50 && s.quote.endsWith(".") && !s.quote.startsWith("…"),
              ) ?? said[0]),
            },
          ]
        : [];
    })
    .sort((a, b) => b.times - a.times)
    .slice(0, 6);
  const terms = GLOSSARY.map(([term, find, plain, kind]) => ({ term, plain, times: count(find), kind }))
    .filter((t) => t.times > 2)
    .sort((a, b) => b.times - a.times)
    .slice(0, 12);
  return { pages: pages.length, abstract: abstract(text), outline: outline(pages), figures: captions(pages), ideas, terms };
}
const bare = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
/** The papers on our globe that this one names in its reference list. A title counts when its first 46 letters appear there; very short titles are left out, because they match by accident. */
export function cited<P extends { title: string }>(pages: string[], papers: readonly P[]) {
  const { text, body } = clean(pages),
    all = text.join(" "),
    refs = bare(all.slice(body.join(" ").length)),
    own = bare(text[0] ?? "").slice(0, 400);
  return papers.filter((p) => {
    const t = bare(p.title).slice(0, 46);
    return t.length > 19 && refs.includes(t) && !own.includes(t);
  });
}
