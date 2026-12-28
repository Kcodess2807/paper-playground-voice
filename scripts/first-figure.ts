// Draws the two figures the front page can open with, as still pictures (one for a wide window, one for a phone) shown until the 3D is ready: node scripts/first-figure.ts
// The same points, sizes and ink as components/Field.tsx, so the live figure takes over without a jump. Run it again when either formation changes.
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { createServer } from "vite";
// Vite reads the code and the data files it imports, as it does for the tests.
const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: "custom", logLevel: "error" }),
  { formation } = (await vite.ssrLoadModule("/lib/formations.ts")) as typeof import("../lib/formations");
const browser = await chromium.launch({ channel: "msedge" }),
  page = await browser.newPage();
// The camera stands before the middle of the window and the figure to one side of it, so parts that come forward also slide outward.
// ponytail: drawn for a window twice as wide as it is high. In another shape the live figure takes over leaning a little more or less.
const ROOM = 1.2,
  WINDOWS = {
    wide: { side: 0.245 * 2, up: 0, fill: 0.8, across: 0.4 * 2, tall: 900 },
    tall: { side: 0, up: 0.245, fill: 0.29, across: 0.9 * 0.5, tall: 560 },
  };
for (const [name, figure] of [
  ["paper", "paper"],
  ["photo", "resnet/34/on"],
])
  for (const [shape, v] of Object.entries(WINDOWS)) {
    const f = formation(figure, 32400),
      s = Math.min(v.fill / f.height, v.across / f.width),
      H = Math.round(v.tall * Math.min(1, (s * f.height) / v.fill) * ROOM),
      W = Math.round(((H * f.width) / f.height) * (name === "paper" ? 1.2 : 1)); // The leaning page needs more room at its sides, and has it.
    const url = await page.evaluate(
      ({ at, data, h, W, H, s, side, up, ROOM }) => {
        const c = Object.assign(document.createElement("canvas"), { width: W, height: H }),
          g = c.getContext("2d")!,
          k = H / h / ROOM;
        g.fillStyle = "#1B1A18";
        for (let i = 0; i * 3 < at.length; i++) {
          const near = 1 / (1 - (at[i * 3 + 2] * s) / 2),
            x = (at[i * 3] + side / s) * near - side / s,
            y = (at[i * 3 + 1] + up / s) * near - up / s;
          g.globalAlpha = Math.min(1, data[i * 4] * 0.95);
          g.beginPath();
          g.arc(W / 2 + x * k, H / 2 - y * k, Math.max(0.5, data[i * 4 + 1] * 0.0306 * 0.42 * k * near), 0, 7);
          g.fill();
        }
        return c.toDataURL("image/webp", 0.3);
      },
      { at: [...f.position], data: [...f.data], h: f.height, W, H, s, side: v.side, up: v.up, ROOM },
    );
    const file = Buffer.from(url.split(",")[1], "base64");
    writeFileSync(`public/story/first-${name}-${shape}.webp`, file);
    console.log(name, shape, `${W}x${H}`, Math.round(file.length / 1024), "KB");
  }
process.exit(0); // Vite keeps watching the files otherwise.
