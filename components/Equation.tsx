import type { ReactNode } from "react";
import { signal } from "../lib/layouts";

/** Real maths, so it can be selected, scaled and read aloud. `T` marks a symbol that can be explained. */
type Mark = (symbol: string, children: ReactNode) => ReactNode;
const sub = (a: string, b: ReactNode) => (
  <msub>
    <mi>{a}</mi>
    {b}
  </msub>
);
const alphaBar = (
  <msub>
    <mover accent="true">
      <mi>α</mi>
      <mo>¯</mo>
    </mover>
    <mi>t</mi>
  </msub>
);
const level = (name: string, l: ReactNode) => (
  <msup>
    <mi>{name}</mi>
    <mrow>
      <mo stretchy="false">(</mo>
      {l}
      <mo stretchy="false">)</mo>
    </mrow>
  </msup>
);
const scale = (
  <msup>
    <mover accent="true">
      <mi>D</mi>
      <mo>~</mo>
    </mover>
    <mrow>
      <mo>−</mo>
      <mfrac>
        <mn>1</mn>
        <mn>2</mn>
      </mfrac>
    </mrow>
  </msup>
);

const EQUATIONS = {
  diffusion: (T: Mark) => (
    <>
      {T("q", <mi>q</mi>)}
      <mo>(</mo>
      {T("xt", sub("x", <mi>t</mi>))}
      <mo>|</mo>
      {T("x0", sub("x", <mn>0</mn>))}
      <mo>)</mo>
      <mo>=</mo>
      {T("N", <mi mathvariant="normal">𝒩</mi>)}
      <mo>(</mo>
      {T("xt", sub("x", <mi>t</mi>))}
      <mo>;</mo>
      {T(
        "kept",
        <>
          <msqrt>{alphaBar}</msqrt>
          {sub("x", <mn>0</mn>)}
        </>,
      )}
      <mo>,</mo>
      {T(
        "noise",
        <>
          <mo>(</mo>
          <mn>1</mn>
          <mo>−</mo>
          {alphaBar}
          <mo>)</mo>
          <mi mathvariant="normal">𝐈</mi>
        </>,
      )}
      <mo>)</mo>
    </>
  ),
  resnet: (T: Mark) => (
    <>
      {T("y", <mi>y</mi>)}
      <mo>=</mo>
      {T("F", <mi mathvariant="normal">ℱ</mi>)}
      <mo>(</mo>
      {T("x", <mi>x</mi>)}
      <mo>,</mo>
      {T(
        "W",
        <>
          <mo>{"{"}</mo>
          {sub("W", <mi>i</mi>)}
          <mo>{"}"}</mo>
        </>,
      )}
      <mo>)</mo>
      {T(
        "skip",
        <>
          <mo form="infix">+</mo>
          <mi>x</mi>
        </>,
      )}
    </>
  ),
  graph: (T: Mark) => (
    <>
      {T(
        "next",
        level(
          "H",
          <>
            <mi>l</mi>
            <mo>+</mo>
            <mn>1</mn>
          </>,
        ),
      )}
      <mo>=</mo>
      {T("sigma", <mi>σ</mi>)}
      <mo>(</mo>
      {T("D", scale)}
      {T(
        "A",
        <mover accent="true">
          <mi>A</mi>
          <mo>~</mo>
        </mover>,
      )}
      {T("D", scale)}
      {T("H", level("H", <mi>l</mi>))}
      {T("W", level("W", <mi>l</mi>))}
      <mo>)</mo>
    </>
  ),
  transformer: (T: Mark) => (
    <>
      <mtext>Attention</mtext>
      <mo>(</mo>
      {T("Q", <mi>Q</mi>)}
      <mo>,</mo>
      {T("K", <mi>K</mi>)}
      <mo>,</mo>
      {T("V", <mi>V</mi>)}
      <mo>)</mo>
      <mo>=</mo>
      {T("softmax", <mtext>softmax</mtext>)}
      <mo>(</mo>
      <mfrac>
        {T(
          "match",
          <>
            <mi>Q</mi>
            <msup>
              <mi>K</mi>
              <mi>T</mi>
            </msup>
          </>,
        )}
        {T(
          "dk",
          <msqrt>
            <msub>
              <mi>d</mi>
              <mi>k</mi>
            </msub>
          </msqrt>,
        )}
      </mfrac>
      <mo>)</mo>
      {T("V", <mi>V</mi>)}
    </>
  ),
};
export type EquationId = keyof typeof EQUATIONS;

/** What to pick out in the figure: numbered parts (see lib/layouts.ts), or one ingredient of the noisy picture. */
export type Focus = { parts?: number[]; show?: "clean" | "kept" | "noise" };
export type Symbol = Focus & { id: string; name: string; text: string };

export function symbols(id: EquationId, now: { step: number; heads: number }): Symbol[] {
  const kept = signal(now.step) * 100;
  return {
    resnet: [
      { id: "x", name: "x", text: "is what arrives at a block: the picture as the layers so far have described it.", parts: [3] },
      { id: "F", name: "ℱ", text: "is the work of the block's two layers. They only have to learn what to change.", parts: [1] },
      { id: "W", name: "Wᵢ", text: "are the numbers inside those layers. Training adjusts them.", parts: [1] },
      { id: "skip", name: "+ x", text: "is the shortcut. It carries the input past both layers and adds it back, unchanged.", parts: [2] },
      { id: "y", name: "y", text: "is what leaves the block and becomes the x of the next one.", parts: [3] },
    ],
    transformer: [
      { id: "Q", name: "Q", text: "holds the queries: what each word is looking for.", parts: [1] },
      {
        id: "K",
        name: "K",
        text: "holds the keys: what each word can be found by. The curves carry the encoder's keys to the decoder.",
        parts: [1, 3],
      },
      {
        id: "V",
        name: "V",
        text: "holds the values: what each word passes on once it is found. They travel along the same curves.",
        parts: [1, 3],
      },
      { id: "match", name: "QKᵀ", text: "compares every query with every key. A bigger number means a better match.", parts: [1] },
      {
        id: "dk",
        name: "√dₖ",
        text: `keeps those numbers from growing too large. Here dₖ is 512 ÷ ${now.heads} = ${512 / now.heads}, so more heads means smaller ones.`,
        parts: [1],
      },
      {
        id: "softmax",
        name: "softmax",
        text: "turns the matches into shares that add up to 1. This happens inside every attention head.",
        parts: [1],
      },
    ],
    graph: [
      { id: "H", name: "H⁽ˡ⁾", text: "is what every node knows before this layer.", parts: [1] },
      { id: "A", name: "Ã", text: "is the map of who is linked to whom. Each node also counts as its own neighbour.", parts: [2] },
      {
        id: "D",
        name: "D̃",
        text: "counts each node's links, so well-connected nodes don't drown out the rest. Bigger nodes have more links.",
        parts: [1],
      },
      { id: "W", name: "W⁽ˡ⁾", text: "holds the numbers this layer learns. Every node shares them. They are not drawn here." },
      { id: "sigma", name: "σ", text: "is a simple filter, such as keeping positive numbers and dropping the rest. It is not drawn here." },
      { id: "next", name: "H⁽ˡ⁺¹⁾", text: "is what every node knows after this layer, now including its neighbours' news.", parts: [1] },
    ],
    diffusion: [
      { id: "x0", name: "x₀", text: "is the clean picture, before any noise.", show: "clean" as const },
      { id: "xt", name: "xₜ", text: `is the picture after t steps of noise. Right now t is ${now.step.toLocaleString("en-GB")}.` },
      { id: "q", name: "q", text: "is the recipe for getting from the clean picture to the noisy one." },
      { id: "N", name: "𝒩", text: "is a bell curve: small random nudges are common, big ones are rare." },
      {
        id: "kept",
        name: "√ᾱₜ x₀",
        text: `is what remains of the original. Each pixel keeps ${kept.toFixed(kept < 10 ? 1 : 0)}% of its value.`,
        show: "kept" as const,
      },
      {
        id: "noise",
        name: "(1 − ᾱₜ)I",
        text: "sets how strong the random noise is. Here is the noise on its own.",
        show: "noise" as const,
      },
    ],
  }[id];
}

export function Equation({ id, active, onPick }: { id: EquationId; active?: string; onPick: (symbol: string) => void }) {
  const mark: Mark = (symbol, children) => (
    <mrow data-symbol={symbol} data-active={symbol === active || undefined}>
      {children}
    </mrow>
  );
  // Symbols are small, so a tap goes to the closest one.
  const pick = (e: React.MouseEvent<Element>) => {
    const away = (el: Element) => {
      const b = el.getBoundingClientRect();
      return Math.hypot(Math.max(b.left - e.clientX, 0, e.clientX - b.right), Math.max(b.top - e.clientY, 0, e.clientY - b.bottom));
    };
    const near = [...e.currentTarget.querySelectorAll("[data-symbol]")].sort((a, b) => away(a) - away(b))[0];
    if (away(near) < 24) onPick((near as HTMLElement).dataset.symbol!);
  };
  return <math onClick={pick}>{EQUATIONS[id](mark)}</math>;
}
