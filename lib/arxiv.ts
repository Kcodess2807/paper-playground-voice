import { type Kind, readPaper } from "./read-paper";

/** Finding papers on arXiv. Titles, authors and summaries there are free to show (CC0). The papers themselves are not ours to serve, so a visitor's browser fetches those from arXiv directly. */
export type Listed = { id: string; title: string; authors: string; year: string; about: string; kind?: Kind };

const NUMBER = /(?:^|arxiv\.org\/(?:abs|pdf|html)\/|arxiv:\s*)(\d{4}\.\d{4,5}|[a-z-]+(?:\.[a-z]{2})?\/\d{7})(?:v\d+)?(?:\.pdf)?\/?$/i;
/** What to ask arXiv for: one paper by its number or link, or words found together in a title or anywhere in the record. */
export function ask(q: string) {
  const id = NUMBER.exec(q.trim())?.[1];
  if (id) return new URLSearchParams({ id_list: id, max_results: "1" });
  const words = q.match(/[\p{L}\p{N}]+/gu)?.slice(0, 16);
  if (!words) return undefined;
  return new URLSearchParams({
    search_query: `(ti:"${words.join(" ")}" OR (${words.map((w) => `all:${w}`).join(" AND ")})) AND (cat:cs.* OR cat:stat.ML OR cat:eess.*)`,
    max_results: "40",
    sortBy: "relevance",
  });
}

const SIGNS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (s = "") =>
  s
    .replace(/<[^>]*>/g, "")
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) =>
      name ? (SIGNS[name] ?? all) : String.fromCodePoint(Math.min(0x10ffff, parseInt(hex ?? dec, hex ? 16 : 10))),
    )
    .replace(/\s+/g, " ")
    .trim();
/** Reads arXiv's answer. */
export function parse(xml: string): Listed[] {
  return xml
    .split("<entry>")
    .slice(1)
    .flatMap((e) => {
      const get = (tag: string) => plain(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`).exec(e)?.[1]),
        id = /<id>https?:\/\/arxiv\.org\/abs\/([\w./-]+?)(?:v\d+)?<\/id>/.exec(e)?.[1],
        title = get("title"),
        about = get("summary");
      if (!id || !title) return [];
      const names = [...e.matchAll(/<name>([\s\S]*?)<\/name>/g)].map((m) => plain(m[1]));
      return [
        {
          id,
          title,
          authors: names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(" and "),
          year: get("published").slice(0, 4),
          about,
          kind: readPaper([`${title}\n${about}`], title).kind,
        },
      ];
    });
}

/** Landmark papers, checked against arXiv on 23 December 2026. The last part is what people also call them. */
export const KNOWN: (Listed & { also: string })[] = (
  [
    ["1706.03762", "Attention Is All You Need", "Ashish Vaswani and 7 others", "2017", "transformer", "transformer self-attention"],
    [
      "1512.03385",
      "Deep Residual Learning for Image Recognition",
      "Kaiming He and 3 others",
      "2015",
      "convolutional",
      "resnet residual network cnn",
    ],
    ["1406.2661", "Generative Adversarial Networks", "Ian J. Goodfellow and 7 others", "2014", "gan", "gan gans"],
    ["2006.11239", "Denoising Diffusion Probabilistic Models", "Jonathan Ho and 2 others", "2020", "diffusion", "ddpm"],
    [
      "2210.03629",
      "ReAct: Synergizing Reasoning and Acting in Language Models",
      "Shunyu Yao and 6 others",
      "2022",
      "agent",
      "agent agents tools",
    ],
    [
      "1609.02907",
      "Semi-Supervised Classification with Graph Convolutional Networks",
      "Thomas N. Kipf and Max Welling",
      "2016",
      "graph",
      "gcn gnn graph neural network",
    ],
    [
      "1505.04597",
      "U-Net: Convolutional Networks for Biomedical Image Segmentation",
      "Olaf Ronneberger and 2 others",
      "2015",
      "unet",
      "unet segmentation",
    ],
    [
      "1312.6114",
      "Auto-Encoding Variational Bayes",
      "Diederik P Kingma and Max Welling",
      "2013",
      "autoencoder",
      "vae variational autoencoder",
    ],
    [
      "1409.3215",
      "Sequence to Sequence Learning with Neural Networks",
      "Ilya Sutskever and 2 others",
      "2014",
      "recurrent",
      "lstm rnn seq2seq recurrent",
    ],
    [
      "1810.04805",
      "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding",
      "Jacob Devlin and 3 others",
      "2018",
      "transformer",
      "bert",
    ],
    [
      "2005.14165",
      "Language Models are Few-Shot Learners",
      "Tom B. Brown and 30 others",
      "2020",
      "transformer",
      "gpt gpt-3 llm large language model",
    ],
    [
      "2010.11929",
      "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale",
      "Alexey Dosovitskiy and 11 others",
      "2020",
      "transformer",
      "vit vision transformer",
    ],
    [
      "1409.1556",
      "Very Deep Convolutional Networks for Large-Scale Image Recognition",
      "Karen Simonyan and Andrew Zisserman",
      "2014",
      "convolutional",
      "vgg cnn",
    ],
    [
      "1511.06434",
      "Unsupervised Representation Learning with Deep Convolutional Generative Adversarial Networks",
      "Alec Radford and 2 others",
      "2015",
      "gan",
      "dcgan gan",
    ],
    [
      "2112.10752",
      "High-Resolution Image Synthesis with Latent Diffusion Models",
      "Robin Rombach and 4 others",
      "2021",
      "diffusion",
      "stable diffusion image generation",
    ],
    ["1710.10903", "Graph Attention Networks", "Petar Veličković and 5 others", "2017", "graph", "gat gnn"],
    [
      "1412.3555",
      "Empirical Evaluation of Gated Recurrent Neural Networks on Sequence Modeling",
      "Junyoung Chung and 3 others",
      "2014",
      "recurrent",
      "gru lstm rnn",
    ],
    ["2111.06377", "Masked Autoencoders Are Scalable Vision Learners", "Kaiming He and 5 others", "2021", "autoencoder", "mae autoencoder"],
    [
      "2302.04761",
      "Toolformer: Language Models Can Teach Themselves to Use Tools",
      "Timo Schick and 7 others",
      "2023",
      "agent",
      "agent tools llm",
    ],
    [
      "2305.16291",
      "Voyager: An Open-Ended Embodied Agent with Large Language Models",
      "Guanzhi Wang and 7 others",
      "2023",
      "agent",
      "agent minecraft",
    ],
    [
      "1701.06538",
      "Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer",
      "Noam Shazeer and 6 others",
      "2017",
      "experts",
      "moe mixture of experts",
    ],
    [
      "1301.3781",
      "Efficient Estimation of Word Representations in Vector Space",
      "Tomas Mikolov and 3 others",
      "2013",
      "words",
      "word2vec word vectors embeddings skip-gram",
    ],
    [
      "1312.5602",
      "Playing Atari with Deep Reinforcement Learning",
      "Volodymyr Mnih and 6 others",
      "2013",
      "trying",
      "dqn atari reinforcement learning rl",
    ],
    ["2008.02217", "Hopfield Networks is All You Need", "Hubert Ramsauer and 15 others", "2020", "memory", "hopfield associative memory"],
  ] as const
).map(([id, title, authors, year, kind, also]) => ({ id, title, authors, year, kind, also, about: "" }));

const simple = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
export const landmarks = (q: string) => {
  const words = simple(q).split(" ");
  return KNOWN.filter((k) => {
    const all = ` ${simple(`${k.title} ${k.also} ${k.authors}`)} `;
    return words.every((w) => all.includes(` ${w} `));
  });
};
/** Landmark papers first, then exact titles, then arXiv's own order. */
export function rank(q: string, found: Listed[]) {
  const want = simple(q),
    at = (l: Listed) => {
      const t = simple(l.title);
      return t === want ? 0 : t.startsWith(want) ? 1 : 2;
    },
    first = landmarks(q),
    met = new Set(first.map((l) => l.id));
  const all = [
    ...first,
    ...found
      .filter((l) => !met.has(l.id))
      .map((l, i) => ({ l, i }))
      .sort((a, b) => at(a.l) - at(b.l) || a.i - b.i)
      .map(({ l }) => l),
  ];
  return all.sort((a, b) => +(at(b) === 0) - +(at(a) === 0)).slice(0, 12);
}
