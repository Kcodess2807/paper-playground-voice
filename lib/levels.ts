import { DEEPER_PAPERS } from "./path";
import { PLAYS } from "./plays";
import { STUDIES } from "./studies";

/** One way to spend time with a paper. A paper has as many as we have built for it, always in this order. */
export type Level = { href: string; name: string; say: string };
/** The walks that follow one real example through a recorded model. */
const INSIDE: Record<string, string> = {
  "1512.03385": "/inside/residual-network",
  "1706.03762": "/inside/transformer",
  "2006.11239": "/inside/diffusion",
  "1609.02907": "/inside/graph",
};

/** Everything this site has for one paper, from the gentlest to the deepest, found by its arXiv number or its name here. Runs on the server: it reads every paper. */
export function levels(key: string): Level[] {
  const play = PLAYS.find((p) => p.arxiv === key || p.slug === key),
    arxiv = play?.arxiv ?? key,
    study = STUDIES.find((s) => s.cite === arxiv),
    kind = play?.live ?? study?.kind,
    inside = INSIDE[arxiv] ?? study?.walk;
  return [
    play && { href: `/play/${play.slug}`, name: "Walk through it", say: "Its parts in 3D, one at a time, then change them." },
    inside && { href: inside, name: "Follow one example", say: "One real input, carried through a real model." },
    play?.use && { href: play.use, name: "Break a real one", say: "A working model on your device, with parts to switch off." },
    kind && {
      href: `/your-paper#play=%22${kind}%22`,
      name: "Train a small one",
      say: "A tiny model of the same kind that learns while you watch.",
    },
    study && { href: `/papers/${study.slug}`, name: "Study it", say: "The problem, the maths, the limits and what to believe." },
    play &&
      DEEPER_PAPERS.includes(play.slug) && {
        href: `/deeper/${play.slug}`,
        name: "Equation and code",
        say: "The main equation, a short program, and what later papers found.",
      },
    play?.code && {
      href: play.code.url,
      name: "Get the authors' code",
      say: `The paper gives this link on page ${play.code.page}. We have not run it.`,
    },
    {
      href: play?.url ?? study?.url ?? `https://arxiv.org/abs/${arxiv}`,
      name: "Read the paper",
      say: "The original, now that you know your way around.",
    },
  ].filter((l): l is Level => !!l);
}
