import { PLAYS } from "./plays.ts";
import { translate, type Language } from "./sarvam.ts";

/** One step of a walk as it is read out: looked up in the paper's own file, so no other text can be translated or spoken. */
export function step(paper: string | null, part: string | null) {
  const found = PLAYS.find((p) => p.slug === paper)?.parts.find((x) => x.id === part && !x.like && x.say);
  // "224 × 224" is written for the eye. Said aloud it is "224 by 224".
  return found && `${found.name}. ${found.say}`.replaceAll("×", " by ");
}

const WALKS: Record<
  string,
  () => Promise<{
    default: { stops: (pick: Record<string, number>) => { heading: string; text: string }[]; start: Record<string, number> };
  }>
> = {
  "residual-network": () => import("./walk-resnet.ts"),
  transformer: () => import("./walk-transformer.ts"),
  diffusion: () => import("./walk-diffusion.ts"),
  graph: () => import("./walk-graph.ts"),
};
/** One step of a walk inside a model, by its number from 0. Like step, it is looked up here, so no other text can be spoken. */
export async function walkStep(model: string | null, part: string | null) {
  const load = WALKS[model ?? ""],
    n = /^\d{1,2}$/.test(part ?? "") ? +part! : -1;
  if (!Object.hasOwn(WALKS, model ?? "") || n < 0) return undefined;
  const { default: walk } = await load(),
    stop = walk.stops(walk.start)[n];
  return stop && `${stop.heading}${/[.?!]$/.test(stop.heading) ? "" : "."} ${stop.text}`.replaceAll("×", " by ");
}

// ponytail: translations are remembered in one server's memory, so each server makes them again. Keep them in a shared store, or make them when the site is built, if this costs too much.
const kept = new Map<string, Promise<string>>();
/** A step in the learner's language, made once by Mayura and spoken from then on. */
export function put(english: string, language: Language, ask = translate) {
  if (language === "en-IN") return Promise.resolve(english);
  const key = language + english;
  let made = kept.get(key);
  if (!made) {
    made = ask(english, language);
    made.catch(() => kept.delete(key));
    kept.set(key, made);
  }
  return made;
}

// ponytail: one language for each state, the one most people there speak. It is only ever offered, never switched to, because many people live away from where their language is spoken.
const STATES: Record<string, Language> = {
  MH: "mr-IN",
  WB: "bn-IN",
  TN: "ta-IN",
  PY: "ta-IN",
  KA: "kn-IN",
  KL: "ml-IN",
  GJ: "gu-IN",
  PB: "pa-IN",
  OD: "od-IN",
  OR: "od-IN",
  AP: "te-IN",
  TS: "te-IN",
  TG: "te-IN",
  UP: "hi-IN",
  MP: "hi-IN",
  BR: "hi-IN",
  RJ: "hi-IN",
  DL: "hi-IN",
  HR: "hi-IN",
  HP: "hi-IN",
  UK: "hi-IN",
  JH: "hi-IN",
  CG: "hi-IN",
  CT: "hi-IN",
  CH: "hi-IN",
};
/** The language to offer a visitor from this part of India, if we have one. */
export const near = (country: string | null, state: string | null) => (country === "IN" ? STATES[(state ?? "").toUpperCase()] : undefined);
