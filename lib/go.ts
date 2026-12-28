import { sayLink, typedIn, written } from "./ask.ts";
import { put } from "./hear.ts";
import { PATHS } from "./path.ts";
import { explains, measured, stops, type Pick } from "./play.ts";
import { PLAYS } from "./plays.ts";
import { STOPS } from "./scene.ts";

// Tried on 27 December 2026 with Sarvam 105B. When the line began "Next step:", "next step" was answered with the line under it, the previous step, 5 times in 6,
// and "अगला स्टेप" went backwards 3 times in 3. Worded like this, with the Hindi words in the line, 20 commands in six languages chose right 20 times in 20.
const NEXT = "Go to the next step: move forward, continue, carry on, walk on (agla, aage, अगला, आगे)",
  BACK = "Go to the previous step: go back one step (pichhla, peeche, पिछला, पीछे)";
/** What nobody means two ways, in English, Hindi and Hindi in Latin letters. Anything longer or less sure goes to the model. */
const PLAIN: [string[], string][] = [
  [
    [
      "next",
      "forward",
      "continue",
      "carry on",
      "on",
      "walk on",
      "ahead",
      "agla",
      "aage",
      "aage badho",
      "aage chalo",
      "अगला",
      "आगे",
      "आगे बढ़ो",
      "आगे चलो",
    ],
    NEXT,
  ],
  [
    [
      "previous",
      "back",
      "back one",
      "backward",
      "pichhla",
      "pichla",
      "peeche",
      "peeche jao",
      "wapas",
      "पिछला",
      "पीछे",
      "पीछे जाओ",
      "वापस",
      "वापस जाओ",
    ],
    BACK,
  ],
];
import { identify, LANGUAGES, listen, think, type Language, type Message } from "./sarvam.ts";

/** What the page does after someone spoke to the site: open a place, change the language, show a step, set the model, or ask the open paper. */
export type Act = {
  go?: string;
  tongue?: Language;
  at?: string;
  pick?: Pick;
  mode?: "change";
  /** The steps to read aloud after this one, each when the one before has been heard. */ tour?: string[];
  /** A question for the open paper, as it was heard. */ ask?: string;
};
/** Where the speaker is: the page, and on a paper's page its settings and the step being shown. */
export type Here = { page: string; pick?: Pick; at?: string };
type Can = {
  /** As the model reads it. */ say: string;
  act: Act;
  /** Said back in English, before it is put into the speaker's language. */ reply?: string;
  /** A step of this paper that is read aloud in place of a reply. */ hear?:
    { paper: string; part: string } | { walk: string; part: string };
};

const PAGES = [
  ["/", "the home page"],
  ["/papers", "all papers: the library of every paper, as a list and on a globe"],
  ["/path", "the paths: reading orders for beginners"],
  ["/your-paper", "your own paper: search for any paper or upload a PDF to study"],
  [
    "/progress",
    "your progress and your study plan: the papers you have walked and explained back, a date for each paper still to walk, and the papers to say again",
  ],
  ["/glossary", "the glossary of terms"],
  ["/about", "the about page: who built this and how sure each number is"],
];

/** A small surprise: greet the site, or ask what it is made of, and it names the four models it runs on, in the speaker's language. */
const NAMASTE: Can = {
  say: "Namaste: a greeting or thanks, such as hello, hi, namaste or thank you, or asking who made this site or which AI models it runs on",
  act: {},
  reply:
    "Namaste. Four Sarvam models are working for you here. Saaras hears you. Sarvam 105B chooses what to do. Mayura puts the reply into your language. Bulbul speaks it. This site was built for the Sarvam Year-End Hackathon.",
};

/**
 * Everything a voice can do from where the speaker is. The model only chooses a line of this list by its number,
 * so whatever is said, nothing else can happen and no address or setting comes from the model.
 */
export function can(here: Here): Can[] {
  // Someone who cannot see the screen, or is new, asks where they are. The answer names the place and a few things that work from it.
  const help = (where: string, say: string): Can => ({
    say: "Help: tell me where I am and what I can say here",
    act: {},
    reply: `${where} You can say: ${say}.`,
  });
  const places: Can[] = [
    ...PAGES.map(([go, name]) => ({ say: `Open ${name}`, act: { go }, reply: `Opening ${name.split(":")[0]}.` })),
    // A paper is asked for by its model's name far more often than by its title, and "GPT-3" is nowhere in "Language Models are Few-Shot Learners". The short name goes in the line.
    ...PLAYS.map((p) => ({
      say: `Open the paper "${p.title}" (${p.year}${bare(p.title).includes(bare(p.slug)) ? "" : `, known as ${p.slug}`}): ${p.plain}`,
      act: { go: `/play/${p.slug}` },
      reply: `Opening ${p.title}: ${p.plain}.`,
    })),
    ...PATHS.map((w) => ({ say: `Open the path "${w.title}"`, act: { go: `/path/${w.slug}` }, reply: `Opening the path: ${w.title}.` })),
    ...(Object.keys(LANGUAGES) as Language[]).map((code) => ({
      say: `Show the site's menus and buttons in ${LANGUAGES[code]}`,
      act: { tongue: code },
      reply: `Menus and buttons are now in ${LANGUAGES[code]}. The papers stay in English.`,
    })),
  ];
  // A walk inside a model: its steps are numbered from 0.
  const inside = here.page.replace(/\/$/, ""),
    steps = STOPS[inside];
  if (steps) {
    const i = Math.min(steps - 1, Math.max(0, Math.floor(+(here.at ?? 0)) || 0)),
      walk = inside.split("/")[2];
    const to = (n: number, say: string): Can => ({ say, act: { at: String(n) }, hear: { walk, part: String(n) } });
    return [
      i < steps - 1 ? to(i + 1, NEXT) : { say: NEXT, act: {}, reply: "That was the last step of this walk." },
      ...(i > 0 ? [to(i - 1, BACK)] : []),
      to(i, "Explain this step, or repeat it: read the step they are on aloud"),
      to(0, "Start over: go to the first step of the walk"),
      {
        ...to(i, "Walk me through it: read every step aloud from here, one after another, as a guided tour"),
        act: { at: String(i), tour: Array.from({ length: steps - 1 - i }, (_, k) => String(i + 1 + k)) },
      },
      help(`You are inside a model, at step ${i + 1} of ${steps}.`, "next step, explain this step, or walk me through it"),
      ...places,
      NAMASTE,
    ];
  }
  const play = PLAYS.find((p) => here.page.replace(/\/$/, "") === `/play/${p.slug}`);
  if (!play)
    return [
      ...places,
      NAMASTE,
      help(
        `You are on ${PAGES.find(([go]) => go === (here.page.replace(/\/$/, "") || "/"))?.[1].split(":")[0] ?? "Paper Playground"}.`,
        "open the Transformer paper, show the paths, or switch to Hindi",
      ),
    ];
  // What this paper's page can do comes first in the list: it is what someone looking at it most often means.
  const all: Can[] = [];

  // Only settings this paper offers are taken from the page.
  const pick: Pick = {
    ...play.start,
    ...Object.fromEntries(
      play.knobs.flatMap((k) => (k.options.some(([v]) => v === here.pick?.[k.key]) ? [[k.key, here.pick![k.key]]] : [])),
    ),
  };
  const trip = stops(play, pick),
    i = play.parts.some((p) => p.id === here.at) ? trip.indexOf(explains(play, here.at!)) : -1;
  const main = play.measures[0],
    base = measured(play, play.start)!,
    source = play.by ? "The study" : "The paper";
  const example =
    play.knobs[0] && `set ${play.knobs[0].name} to ${play.knobs[0].options.find(([v]) => v !== pick[play.knobs[0].key])?.[1]}`;
  const settings = play.knobs.length
    ? `You can change ${play.knobs.map((k) => k.name).join(", ")}. Say, for example: ${example}.`
    : "This paper has no settings to change.";
  const step = (id: string, say: string): Can => ({ say, act: { at: id }, hear: { paper: play.slug, part: id } });

  if (i < 0)
    all.push(step(trip[0], "Show only the first step of the walk and read it aloud, then wait. Also when they say: explain this step"));
  else {
    all.push(
      i < trip.length - 1 ? step(trip[i + 1], NEXT) : { say: NEXT, act: { mode: "change" }, reply: `That was the last step. ${settings}` },
    );
    if (i > 0) all.push(step(trip[i - 1], BACK));
    all.push(
      step(trip[i], "Explain this step, or repeat it: read the step they are on aloud"),
      step(trip[0], "Start over: go to the first step of the walk"),
    );
  }
  const from = Math.max(i, 0);
  all.push({
    say: "Walk me through this paper: start the walk and read the whole of it aloud, every step one after another, as a guided tour",
    act: { at: trip[from], tour: trip.slice(from + 1) },
    hear: { paper: play.slug, part: trip[from] },
  });
  // The title stands in quotation marks in a sentence of its own. Tried on 25 December 2026: without them Mayura translated "Attention Is All You Need" as words, or dropped the number of steps.
  all.push(
    help(
      `This is the paper "${play.title}".${i < 0 ? "" : ` You are at step ${i + 1} of ${trip.length}.`}`,
      [
        i < 0 ? "start the walk" : "next step",
        "walk me through it",
        ...(example ? [example] : []),
        ...(play.arxiv ? ["or ask a question about the paper"] : []),
      ].join(", "),
    ),
  );
  all.push({ say: "Show the settings of this model that can be changed", act: { mode: "change" }, reply: settings });
  for (const k of play.knobs)
    for (const [value, label] of k.options)
      if (value !== pick[k.key]) {
        const next = { ...pick, [k.key]: value },
          now = measured(play, next)?.values[main.key],
          gap = now === undefined ? 0 : now - base.values[main.key];
        const result =
          now === undefined
            ? `${source} gives no result for this version.`
            : `${main.name}: ${now} ${main.unit}, ${gap ? `${+Math.abs(gap).toFixed(2)} ${gap > 0 ? "higher" : "lower"} than` : "exactly the same as"} the original.`;
        all.push({
          say: `Set ${k.name}${k.hint ? ` (${k.hint})` : ""} to ${label}`,
          act: { pick: next },
          reply: `${k.name}: ${label}. ${result}${now !== undefined && k.why && value !== play.start[k.key] ? ` ${k.why.say}` : ""}`,
        });
      }
  if (play.knobs.some((k) => pick[k.key] !== play.start[k.key]))
    all.push({
      say: "Undo every change and go back to the paper's own design",
      act: { pick: play.start },
      reply: `Back to the paper's own design. ${main.name}: ${base.values[main.key]} ${main.unit}.`,
    });
  if (play.arxiv) all.push({ say: "Answer a question about this paper, or explain something in it", act: { ask: "?" } });
  return [...all, ...places, NAMASTE];
}

export function order(heard: string, list: Can[], open?: string): Message[] {
  return [
    {
      role: "system",
      content: `A visitor is speaking to Paper Playground, a website where a beginner opens a famous AI research paper as a 3D model, walks through it step by step, changes its settings and asks it questions. They may speak English, an Indian language, or a mix of the two.${open ? ` The paper "${open}" is open in front of them.` : ""}
You get what they said, then a numbered list of everything their words can do right now.
Reply with one line and nothing else: the number of the one line they asked for, then a full stop, then that line copied exactly. People call a paper by its model's common name, such as Transformer, ResNet, BERT, GPT-3, LoRA or diffusion: choose the paper that introduced that model. A path is a reading order of several papers: when they ask for a path, or to understand a whole subject such as ChatGPT, choose a line that opens a path, not a paper. When a paper is open and they ask to be walked through it, to hear the whole paper, or to have it read or explained step by step, choose the line that walks them through it. When they ask to explain or repeat "this step", choose the line that reads a step aloud. Any other question about the paper, or a request to explain one named thing in it, is the line that answers a question. Reply 0 when no line is what they asked for: never choose a line only because it is the nearest.`,
    },
    { role: "user", content: `They said: ${heard}\n\n${list.map((c, i) => `${i + 1}. ${c.say}`).join("\n")}` },
  ];
}
const bare = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
/**
 * The line the model chose, or -1 when it chose none. It copies the line as well as its number, and the copy decides:
 * tried on 25 December 2026, Sarvam 105B often copied the right line beside the number of a neighbouring one.
 * A copy that is cut short or partly translated still counts when at least half its words are in the numbered line. Other words choose nothing.
 */
export function picked(reply: string, list: { say: string }[]) {
  const [, number, words] = /^\D*?(\d+)?[\s.:)-]*(.*)$/.exec(reply.trim().split("\n")[0]) ?? [],
    n = +(number ?? 0);
  const copy = bare(words ?? ""),
    numbered = n >= 1 && n <= list.length ? n - 1 : -1,
    exact = list.findIndex((c) => bare(c.say) === copy);
  if (!copy || exact >= 0) return copy ? exact : numbered;
  // The model sometimes copies only part of a line, or gives it the wrong number. If its words are a run of exactly one line, that is the line.
  const within = copy.split(" ").length > 2 ? list.flatMap((c, i) => (bare(c.say).includes(copy) ? [i] : [])) : [];
  if (within.length === 1) return within[0];
  if (numbered < 0) return -1;
  const said = copy.split(" "),
    line = bare(list[numbered].say).split(" ");
  return said.length > 1 && said.filter((w) => line.includes(w)).length * 2 >= said.length ? numbered : -1;
}

const NOTHING = "I did not catch a place or an action. You can say: open the Transformer paper, show the paths, or next step.";
/** Names Saaras should expect to hear. */
const NAMES = ["Transformer", "ResNet", "BERT", "GPT", "LoRA", "diffusion", "paper", "path", "glossary", "next step"];
export const numbers = (s: string) => (s.match(/\d+(?:\.\d+)?/g) ?? []).sort().join(" ");

/** Hears what someone said to the site, chooses the one thing it can do for them, and says it back in their language. */
/** What was said, or the same thing typed: a misheard command can be corrected by hand, and nobody has to speak to use the site this way. Typed words skip the listening model, and their language is told from their letters. */
export async function command(
  said: Blob | string,
  here: Here,
  ai: { listen: typeof listen; think: typeof think; put: typeof put; identify?: typeof identify } = { listen, think, put, identify },
  /** Told what to do before the reply has been put into the speaker's language, which is the slowest step. */ early?: (first: {
    heard: string;
    act: Act;
    language: Language;
  }) => void,
) {
  // Letters alone cannot tell Marathi from Hindi: a tester typed Marathi and was answered in Hindi. The model that names a language is asked, as it is for a typed question to a paper.
  const heard =
    typeof said === "string"
      ? { text: said, language: (ai.identify ? await typedIn(said, ai.identify) : written(said)) as string | null }
      : await ai.listen(said, NAMES);
  if (!heard.text?.trim()) throw new Error("No question was heard.");
  const list = can(here),
    open = PLAYS.find((p) => here.page.replace(/\/$/, "") === `/play/${p.slug}`);
  // The plainest commands are matched by rule: the model sent "next step" backwards often enough that it is not asked. It is also a second quicker.
  const plain = bare(heard.text)
      .replace(/^(please )?(go to |go |move |show |take me to )?(the )?/, "")
      .replace(/ (please|step|one|चरण|स्टेप|stage)$/, ""),
    sure = PLAIN.find(([words]) => words.includes(plain))?.[1];
  const did = ((sure && list.find((c) => c.say === sure)) ?? list[picked(await ai.think(order(heard.text, list, open?.title)), list)]) as
    Can | undefined;
  // The reply is in the language they spoke. A language Bulbul does not speak is answered in English. Asking for a language is answered in that one.
  const spoke: Language = did?.act.tongue ?? (heard.language && heard.language in LANGUAGES ? (heard.language as Language) : "en-IN");
  if (did?.hear)
    return {
      heard: heard.text,
      act: did.act,
      reply: "",
      language: spoke,
      say: `/api/hear?${new URLSearchParams({ ...did.hear, language: spoke })}`,
    };
  // The paper's own answer and its own language reply to a question, so nothing is said here.
  if (did?.act.ask) return { heard: heard.text, act: { ask: heard.text }, reply: "", language: spoke };
  const english = did?.reply ?? NOTHING;
  if (spoke !== "en-IN") early?.({ heard: heard.text, act: did?.act ?? {}, language: spoke });
  // ponytail: a translation that drops or changes a number, or spells it out in words, is not used and the reply is said in English. Have the numbers read by rule in each language if English replies turn out to be common.
  const reply = await ai.put(english, spoke).then(
      (t) => (numbers(t) === numbers(english) ? t : english),
      () => english,
    ),
    language: Language = reply === english ? "en-IN" : spoke;
  return { heard: heard.text, act: did?.act ?? {}, reply, language, say: sayLink(reply, language) };
}
