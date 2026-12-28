import type { HTMLAttributes, ReactNode } from "react";

// React renders MathML but its types leave it out.
type M = HTMLAttributes<Element> & {
  children?: ReactNode;
  mathvariant?: string;
  stretchy?: string;
  accent?: string;
  form?: string;
  display?: string;
};
type Tags = "math" | "mi" | "mo" | "mn" | "mtext" | "mrow" | "msub" | "msup" | "msqrt" | "mfrac" | "mover" | "munder";
declare module "react" {
  namespace JSX {
    interface IntrinsicElements extends Record<Tags, M> {}
  }
}
