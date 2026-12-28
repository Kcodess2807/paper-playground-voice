import arxiv from "../data/arxiv-monthly.json";
import journey from "../data/journey.json";
import { cat } from "./cat";
import { graphLayout, type Layout, paperLayout, random, resnetLayout, transformer, type Vec } from "./layouts";

/** Where every point goes for one figure. `data` holds shade, size, phase (-1 for none), then brightness for a picture or the part number for a model. */
export type Formation = { position: Float32Array; data: Float32Array; width: number; height: number; image: boolean };

const months = arxiv.months as [string, number][];
export const TOTAL_PAPERS = months.reduce((sum, [, n]) => sum + n, 0);
const PEAK = Math.max(...months.map(([, n]) => n));
/** The arXiv figure is drawn on this frame, then stretched to the window, so page labels can line up with it. */
export const FLOOD = { width: 16, height: 6 };

const blank = (n: number) => ({ position: new Float32Array(n * 3), data: new Float32Array(n * 4) });
const turn = ([x, y, z]: Vec, yaw: number, pitch: number): Vec => {
  const a = x * Math.cos(yaw) + z * Math.sin(yaw),
    b = z * Math.cos(yaw) - x * Math.sin(yaw);
  return [a, y * Math.cos(pitch) - b * Math.sin(pitch), y * Math.sin(pitch) + b * Math.cos(pitch)];
};

/** Spreads points evenly over block surfaces and along rods. */
function sample({ blocks, rods }: Layout, count: number, yaw = 0, pitch = 0, curl = 0): Formation {
  const { position, data } = blank(count);
  const weights = [
    ...blocks.map((b) => (b.round ? 4 * b.w * b.w * (0.6 + b.shade) : 2 * (b.w * b.h + b.h * b.d + b.w * b.d)) ** 0.62),
    ...rods.map((r) => Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1], r.to[2] - r.from[2]) * (0.35 + r.shade * 0.6)),
  ];
  const total = weights.reduce((a, b) => a + b, 0);
  const at: Vec[] = [];
  let item = 0,
    passed = weights[0],
    used = 0;
  for (let i = 0; i < count; i++) {
    while (((i + 0.5) / count) * total > passed && item < weights.length - 1) {
      passed += weights[++item];
      used = 0;
    }
    // A low-discrepancy sequence gives an even, printed look instead of random speckle.
    const u = (++used * 0.7548776662) % 1,
      v = (used * 0.569840291) % 1;
    let p: Vec,
      shade: number,
      size = 1,
      phase = -1,
      edge = 0,
      part = 0;
    const b = blocks[item];
    if (b) {
      if (b.round) {
        const h = u * 2 - 1,
          ring = Math.sqrt(1 - h * h),
          angle = v * 2 * Math.PI;
        p = [b.x + ring * Math.cos(angle) * b.w * 0.5, b.y + h * b.w * 0.5, b.z + ring * Math.sin(angle) * b.w * 0.5];
      } else {
        // Outlines plus the two faces turned towards the viewer, so stacked parts stay readable.
        const turnTo = (used * 0.6180339887) % 1,
          low = v < 0.5 ? -0.5 : 0.5,
          xy = b.w * b.h,
          yz = b.h * b.d;
        let q: Vec;
        if (turnTo < 0.42) {
          const along = u * (b.w + b.h + b.d);
          q =
            along < b.w
              ? [along / b.w - 0.5, low, 0.5]
              : along < b.w + b.d
                ? [-0.5, low, (along - b.w) / b.d - 0.5]
                : [used % 3 ? -0.5 : 0.5, (along - b.w - b.d) / b.h - 0.5, used % 3 === 1 ? -0.5 : 0.5];
          edge = 0.3;
        } else q = (turnTo - 0.42) / 0.58 < xy / (xy + yz) ? [u - 0.5, v - 0.5, 0.5] : [-0.5, u - 0.5, v - 0.5];
        p = [b.x + q[0] * b.w, b.y + q[1] * b.h, b.z + q[2] * b.d];
      }
      shade = Math.min(1, b.shade + edge);
      phase = b.phase ?? -1;
      part = b.part ?? 0;
    } else {
      const r = rods[item - blocks.length],
        t = u,
        k = 4 * t * (1 - t) * 0.5,
        bend = r.bend ?? [0, 0, 0];
      p = [0, 1, 2].map((j) => r.from[j] + (r.to[j] - r.from[j]) * t + bend[j] * k) as Vec;
      shade = r.shade;
      part = r.part ?? 0;
      size = 0.9;
      if (r.phase) phase = r.phase[0] + (r.phase[1] - r.phase[0]) * t;
    }
    if (curl) p[2] += curl * (p[0] * p[0] * 0.05 + p[1] * p[1] * 0.018);
    at.push(turn(p, yaw, pitch));
    data.set([shade, size, phase === -1 ? -1 : Math.min(1, Math.max(0, phase)), part], i * 4);
  }
  const box = [0, 1, 2].map((j) => {
    let lo = Infinity,
      hi = -Infinity;
    for (const p of at) {
      lo = Math.min(lo, p[j]);
      hi = Math.max(hi, p[j]);
    }
    return [lo, hi];
  });
  at.forEach((p, i) =>
    position.set(
      p.map((v, j) => v - (box[j][0] + box[j][1]) / 2),
      i * 3,
    ),
  );
  return { position, data, width: box[0][1] - box[0][0], height: box[1][1] - box[1][0], image: false };
}

function picture(count: number): Formation {
  const side = Math.floor(Math.sqrt(count)),
    { position, data } = blank(count);
  for (let i = 0; i < count; i++) {
    const x = (((i % side) + 0.5) / side) * 2 - 1,
      y = 1 - ((Math.floor(i / side) + 0.5) / side) * 2;
    position.set([x * 4.5, y * 4.5, 0], i * 3);
    data.set([1, 1, -1, cat(x, y)], i * 4);
  }
  return { position, data, width: 9, height: 9, image: true };
}

/** Puts the cat photo in front of a model, where its input goes. The photo's points come last, so they stay put when the model changes. */
function withPhoto(count: number, build: (n: number) => Formation): Formation {
  const side = Math.floor(Math.sqrt(count * 0.26)),
    n = count - side * side,
    model = build(n),
    { position, data } = blank(count);
  const size = 3.6,
    gap = 0.5,
    shift = (size + gap) / 2;
  position.set(model.position);
  data.set(model.data);
  for (let i = 0; i < n; i++) position[i * 3] += shift;
  for (let i = 0; i < side * side; i++) {
    const x = (((i % side) + 0.5) / side) * 2 - 1,
      y = 1 - ((Math.floor(i / side) + 0.5) / side) * 2,
      light = 0.5 + cat(x, y) / 2;
    position.set([-model.width / 2 - gap + shift - size / 2 + (x * size) / 2, (y * size) / 2, 0], (n + i) * 3);
    data.set([0.03 + 0.97 * (1 - light), 0.5 + 0.7 * (1 - light), -1, 0], (n + i) * 4);
  }
  return { ...model, position, data, width: model.width + size + gap, height: Math.max(model.height, size) };
}

/** The cat, then what five layers of a real network make of it, read like a page: left to right, top row first. */
function travels(count: number): Formation {
  const { position, data } = blank(count),
    side = Math.floor(Math.sqrt(count / 6)),
    size = 4.4,
    gap = 0.45,
    yaw = 0.3;
  const maps = journey.stops.map((s) => ({ side: s.side, map: Uint8Array.from(atob(s.map), (c) => c.charCodeAt(0)) }));
  let i = 0;
  for (let n = 0; n < 6; n++) {
    const middle = ((n % 3) - 1) * (size + gap),
      row = (n < 3 ? 0.5 : -0.5) * (size + gap);
    for (let k = 0; k < side * side; k++, i++) {
      const u = ((k % side) + 0.5) / side,
        v = (Math.floor(k / side) + 0.5) / side,
        m = maps[n - 1];
      const light = n ? m.map[Math.floor(v * m.side) * m.side + Math.floor(u * m.side)] / 255 : 0.5 + cat(u * 2 - 1, 1 - v * 2) / 2,
        out = (u - 0.5) * size;
      position.set([middle + out * Math.cos(yaw), row + (0.5 - v) * size, out * Math.sin(yaw)], i * 3);
      // The photo is printed as it looks. In the layers, more ink means a stronger response.
      const ink = n ? light ** 0.5 : 1 - light;
      data.set([0.04 + 0.9 * ink, 0.6 + 0.8 * ink, light > 0.12 ? n * 0.16 : -1, n ? 1 : 0], i * 4);
    }
  }
  // The few points left over hide behind the last sheet.
  for (; i < count; i++) {
    position.copyWithin(i * 3, (i - 1) * 3, i * 3);
    data.set([0, 0, -1, 0], i * 4);
  }
  return { position, data, width: size * 3 + gap * 2, height: size * 2 + gap, image: false };
}

/** Every dot stands for the same number of real arXiv submissions, placed in the month they arrived. */
function flood(count: number): Formation {
  const { position, data } = blank(count),
    { width, height } = FLOOD;
  let month = 0,
    passed = months[0][1];
  const rand = random(3);
  for (let i = 0; i < count; i++) {
    const paper = ((i + 0.5) / count) * TOTAL_PAPERS;
    while (paper > passed) passed += months[++month][1];
    const share = 1 - (passed - paper) / months[month][1];
    position.set(
      [((month + rand()) / months.length - 0.5) * width, (share * (months[month][1] / PEAK) - 0.5) * height, (rand() - 0.5) * 0.3],
      i * 3,
    );
    data.set([0.55 + 0.4 * (month / months.length), 0.72, -1, 0], i * 4);
  }
  return { position, data, width, height, image: false };
}

const cache = new Map<string, Formation>();
/** `key` is a figure and its settings, such as "resnet/34/on". */
export function formation(key: string, count: number): Formation {
  const id = `${key}@${count}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const [kind, a, b] = key.split("/");
  const made =
    kind === "cat"
      ? picture(count)
      : kind === "flood"
        ? flood(count)
        : key === "resnet/journey"
          ? travels(count)
          : kind === "resnet"
            ? withPhoto(count, (n) => sample(resnetLayout(+a, b === "on"), n, 0.62, 0.3))
            : kind === "graph"
              ? sample(graphLayout(+a), count, 0, 0.1)
              : kind === "transformer"
                ? sample(transformer(+a, +b), count, 0.5, 0.3)
                : sample(paperLayout(), count, -0.5, 0.16, 1);
  cache.set(id, made);
  return made;
}
