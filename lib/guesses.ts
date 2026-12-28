import { reached, signal, STEPS } from "./layouts";
import attention from "../data/attention.json";
import { findResnet } from "./results";

/** One question per paper. Answers are worked out from the same data as the page, so they cannot drift apart. */
export type Guess = { ask: string; options: string[]; answer: string };
const from = attention.looks[attention.words.indexOf("it")],
  share = (word: string) => from[attention.words.indexOf(word)];
const left = Math.round(signal(STEPS / 2) * 100);

export const GUESSES: Record<"resnet" | "transformer" | "graph" | "diffusion", Guess> = {
  resnet: {
    ask: "Without shortcuts, which network makes fewer mistakes?",
    options: ["18 layers", "34 layers"],
    answer: findResnet(18, false).error < findResnet(34, false).error ? "18 layers" : "34 layers",
  },
  transformer: {
    ask: "“The cat did not enter the house because it was tired.” What does “it” look at most?",
    options: ["The cat", "The house"],
    answer: share("cat") > share("house") ? "The cat" : "The house",
  },
  graph: {
    ask: `With one layer, a node hears from ${reached(1)} others. How many with two?`,
    options: ["7", `${reached(2)}`, "25"],
    answer: `${reached(2)}`,
  },
  diffusion: {
    ask: `At step ${STEPS / 2} of 1,000, how much of each pixel's original value is left?`,
    options: ["About 50%", `About ${left}%`, "About 5%"],
    answer: `About ${left}%`,
  },
};
