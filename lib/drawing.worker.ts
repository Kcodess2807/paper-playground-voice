import { match, Network, type Setup } from "./drawing.ts";

export type Order = Setup & {
  rounds: number;
  shortcuts: boolean;
  seed: number;
  /** Shortest time to show the whole run in, so small networks can still be watched. */ show: number;
};
export type Frame = { picture: Float32Array; score: number; round: number; ms: number; work: number; done: boolean };

onmessage = async ({ data: o }: MessageEvent<Order>) => {
  const net = new Network(o, o.shortcuts, o.seed),
    start = performance.now();
  let ms = 0;
  for (let round = 0; round <= o.rounds; round++) {
    // Most of the change happens early, so show those rounds more often.
    if (round % (round < 100 ? 5 : 20) === 0 || round === o.rounds) {
      const picture = net.draw(),
        wait = start + (o.show * round) / o.rounds - performance.now();
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      postMessage({ picture, score: match(picture), round, ms, work: net.work, done: round === o.rounds } satisfies Frame);
    }
    if (round === o.rounds) break;
    const t = performance.now();
    net.train();
    ms += performance.now() - t;
  }
};
