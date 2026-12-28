"use client";
import dynamic from "next/dynamic";
import type { Level } from "../lib/levels";
const loading = () => (
  <main className="walk" id="main">
    <p className="walk-wait">Opening the model…</p>
  </main>
);
/** The walks draw on canvases, so they only run in the browser. Each page loads only its own recordings. */
const page = (load: () => Promise<{ default: import("../lib/scene").Walk }>) =>
  dynamic(
    async () => {
      const [{ default: Walk }, { default: walk }] = await Promise.all([import("./Walk"), load()]);
      return ({ more }: { more?: Level[] }) => <Walk walk={walk} more={more} />;
    },
    { ssr: false, loading },
  );
const PAGES = {
  "residual-network": page(() => import("../lib/walk-resnet")),
  transformer: page(() => import("../lib/walk-transformer")),
  diffusion: page(() => import("../lib/walk-diffusion")),
  graph: page(() => import("../lib/walk-graph")),
};
export default function WalkLoader({ id, more }: { id: keyof typeof PAGES; more?: Level[] }) {
  const Page = PAGES[id];
  return <Page more={more} />;
}
