// Measures three ways of marking an explanation said back, on explanations whose right marks we wrote down by hand:
// Sarvam 105B reasoning its way to a yes or no for each step, Sarvam Prism giving each step a probability,
// and the two together as the site uses them (lib/mark.ts): Prism first, 105B only for the steps Prism is unsure of.
//   node --env-file=.env scripts/try-back.ts
import { readFileSync } from "node:fs";
import { mark } from "../lib/mark.ts";
import { decide, think, translate } from "../lib/sarvam.ts";

const play = JSON.parse(readFileSync(new URL("../papers/attention-is-all-you-need/play.json", import.meta.url), "utf8"));
const parts: { name: string; say: string }[] = play.parts.filter((p: { name?: string }) => p.name);
// Each explanation, then the steps (counted from 1) it really gives the main idea of.
const TRIALS: [string, number[], "hi-IN"?][] = [
  [
    "First each word is turned into a list of numbers and a position pattern is added so it knows the order. Then every word looks at all the other words to see which ones matter, with several heads doing this at once. After that each word processes what it gathered on its own, and these two steps repeat over many layers. The other half writes the German one word at a time, starting from what it has written so far. Those written words can only look at earlier words, not future ones. Each German word also looks over at the whole English sentence to decide what to translate. What the reading side understood is passed to every layer of the writing side. Finally it gives every word in its vocabulary a score, picks a likely one, adds it and repeats.",
    [1, 2, 3, 4, 5, 6, 7, 8],
  ],
  [
    "The words in the sentence look at each other to work out which other words are important to them, using many heads at the same time. At the end the model picks the most likely next word and adds it to the translation, then does it again.",
    [2, 8],
  ],
  ["The sentence is turned into numbers, with something added so the model knows word order.", [1]],
  ["It has an encoder and a decoder with attention, feed forward, masking and softmax.", []],
  [
    "The model reads the sentence one word after another from left to right, remembering the earlier words in a hidden memory, like a recurrent network. It never looks at all the words at once.",
    [],
  ],
  [
    "The writer part produces German one word at a time from the words already written, and it is not allowed to peek at words that come later because they don't exist yet.",
    [4, 5],
  ],
  [
    "While writing, each German word looks across at the full English sentence to find what to translate next. The reading half's understanding is given to every layer of the writing half.",
    [6, 7],
  ],
  [
    "Pehle har word numbers ki list ban jata hai aur usme position ka pattern add hota hai. Phir saare words ek doosre ko dekhte hain ki kaun important hai.",
    [1, 2],
    "hi-IN",
  ],
  ["It is a very big model trained on lots of data with many GPUs and it gets a good BLEU score.", []],
  ["Each word thinks by itself about what it heard from the others, and then looking and thinking repeat layer after layer.", [3]],
  [
    "so basically words pay attention to each other, like every word checks all the other words to see who is relevant. then at the very end it guesses the next word from all the words it knows and keeps going.",
    [2, 8],
  ],
  [
    "The German words can look at all the words, including the ones that come later, so it knows the future. Each word is turned into numbers first.",
    [1],
  ],
  ["हर शब्द बाकी सभी शब्दों को देखता है कि कौन ज़रूरी है। आख़िर में मॉडल अगला शब्द चुनता है और उसे अनुवाद में जोड़ देता है।", [2, 8], "hi-IN"],
  [
    "It writes the translation one word at a time. To pick the next one it gives every word it knows a chance and adds a likely one.",
    [4, 8],
  ],
];

const reasoned = async (meant: string) => {
  const reply = await think(
    [
      {
        role: "system",
        content: `A beginner has walked through the research paper "${play.title}" and now explains it back in their own words, in English or an Indian language. You get the steps of the walk, numbered, and what they said.
Go through the steps one at a time. For each step write one line: its number, then yes if their explanation gives the main idea of that step, in any words and any language, even if a detail is left out, or no if it does not mention that idea or says something wrong about it. Using the step's name without saying what it does is a no. Write nothing else.`,
      },
      { role: "user", content: `Steps:\n${parts.map((p, i) => `${i + 1}. ${p.name}: ${p.say}`).join("\n")}\n\nWhat they said: ${meant}` },
    ],
    true,
  );
  const yes = new Set(
    [...reply.matchAll(/^\D{0,8}(\d+)\D{0,8}\b(yes|no)\b/gim)].filter((m) => m[2].toLowerCase() === "yes").map((m) => +m[1]),
  );
  return parts.map((_, i) => (yes.has(i + 1) ? 1 : 0));
};
const decided = async (meant: string) => {
  const got = await decide(
    `A beginner explains the research paper "${play.title}" back in their own words:\n${meant}`,
    Object.fromEntries(
      parts.map((p, i) => [
        `s${i + 1}`,
        {
          instructions: `Does the beginner's explanation give the main idea of this step of the model? The step: ${p.name}. ${p.say}`,
          criteria: {
            true: "The explanation says what this step does, in any words, even if a detail is left out.",
            false:
              "The explanation does not mention this idea, says something wrong about it, or only names it without saying what it does.",
          },
        },
      ]),
    ),
  );
  return parts.map((_, i) => got[`s${i + 1}`]);
};

const bars = [0.3, 0.4, 0.5, 0.6, 0.7],
  right = { reasoned: 0, decided: Object.fromEntries(bars.map((b) => [b, 0])) },
  took = { reasoned: 0, decided: 0, both: 0 };
let pairs = 0,
  failed = 0,
  both = 0,
  second = 0;
// node --env-file=.env scripts/try-back.ts hindi: is an explanation in Hindi marked better as it was said, or put into English first?
// The English trial explanations are put into Hindi by Mayura, one real spoken one is added, and each is marked three ways.
if (process.argv[2] === "hindi") {
  const spoken: [string, number[]] = [
    "पहले हर शब्द नंबर्स की लिस्ट बन जाता है, फिर हर शब्द बाकी सब शब्दों को एक साथ देखता है और आखिर में model अगला शब्द चुनता है।",
    [1, 2, 8],
  ];
  const other = async (text: string) =>
    (
      await (
        await fetch("https://api.sarvam.ai/translate", {
          method: "POST",
          headers: { "api-subscription-key": process.env.SARVAM_API_KEY!, "Content-Type": "application/json" },
          body: JSON.stringify({ input: text, source_language_code: "hi-IN", target_language_code: "en-IN", model: "sarvam-translate:v1" }),
          signal: AbortSignal.timeout(20_000),
        })
      ).json()
    ).translated_text as string;
  const score = { said: 0, mayura: 0, translate: 0 };
  let marks = 0,
    lost = 0;
  for (const [english, truth] of [...TRIALS.filter(([, , from]) => !from), spoken] as [string, number[]][]) {
    const hindi = english === spoken[0] ? english : await translate(english, "hi-IN");
    const ways = {
      said: hindi,
      mayura: await translate(hindi, "en-IN", "hi-IN").catch(() => hindi),
      translate: await other(hindi).catch(() => hindi),
    };
    const got = Object.fromEntries(
      await Promise.all(
        Object.entries(ways).map(async ([k, text]) => [
          k,
          await mark(play.title, parts, text, { decide, think }).catch(() => [] as number[]),
        ]),
      ),
    ) as Record<keyof typeof score, number[]>;
    marks += parts.length;
    for (const k of Object.keys(score) as (keyof typeof score)[])
      score[k] += parts.filter((_, i) => got[k].includes(i) === truth.includes(i + 1)).length;
    if (ways.mayura.length < ways.translate.length * 0.7) lost++;
    console.log(
      `truth ${truth.join("") || "-"} | said ${got.said.map((i) => i + 1).join("") || "-"} | Mayura ${got.mayura.map((i) => i + 1).join("") || "-"} | Sarvam Translate ${got.translate.map((i) => i + 1).join("") || "-"}\n  ${hindi.slice(0, 110)}\n  M: ${ways.mayura.slice(0, 110)}\n  T: ${ways.translate.slice(0, 110)}`,
    );
  }
  console.log(
    `\n${marks} step marks right: as said in Hindi ${score.said}, English by Mayura ${score.mayura}, English by Sarvam Translate ${score.translate}. Mayura's English was under 70% of the other's length ${lost} times.`,
  );
  process.exit(0);
}
for (const [said, truth, from] of TRIALS) {
  const meant = from ? await translate(said, "en-IN", from) : said;
  let t = Date.now();
  const a = await reasoned(meant).catch((e: Error) => {
    failed++;
    console.log(`  105B failed: ${e.message.slice(0, 80)}`);
    return parts.map(() => -1);
  });
  took.reasoned += Date.now() - t;
  t = Date.now();
  const b = await decided(meant);
  took.decided += Date.now() - t;
  t = Date.now();
  let called = false;
  const c = await mark(play.title, parts, meant, {
    decide,
    think: (...args) => {
      called = true;
      return think(...args);
    },
  });
  took.both += Date.now() - t;
  if (called) second++;
  parts.forEach((_, i) => {
    const is = truth.includes(i + 1) ? 1 : 0;
    pairs++;
    if (a[i] === is) right.reasoned++;
    if ((c.includes(i) ? 1 : 0) === is) both++;
    for (const bar of bars) if ((b[i] >= bar ? 1 : 0) === is) right.decided[bar]++;
  });
  console.log(
    `${said.slice(0, 46).padEnd(46)} truth ${truth.join("") || "-"}`.padEnd(64),
    `| 105B ${a[0] < 0 ? "failed" : a.map((v, i) => (v ? i + 1 : "")).join("") || "-"}`.padEnd(16),
    `| Prism ${b.map((v) => v.toFixed(2)).join(" ")}`,
    `| together ${c.map((i) => i + 1).join("") || "-"}${called ? "" : " (Prism alone)"}`,
  );
}
console.log(
  `\n${pairs} step marks. Sarvam 105B, reasoning: ${right.reasoned} right, ${failed} of ${TRIALS.length} explanations got no answer at all, ${(took.reasoned / TRIALS.length / 1000).toFixed(1)} s each.`,
);
console.log(
  `Sarvam Prism: ${bars.map((b) => `${right.decided[b]} right at ${b}`).join(", ")}; ${(took.decided / TRIALS.length / 1000).toFixed(1)} s each.`,
);
console.log(
  `Together: ${both} right, ${(took.both / TRIALS.length / 1000).toFixed(1)} s each; 105B was needed for ${second} of ${TRIALS.length} explanations.`,
);
