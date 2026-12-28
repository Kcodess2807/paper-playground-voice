// Takes the picture of every playground for the papers page, from a running site: node scripts/shoot-cards.mjs http://localhost:3000 [papers…]
import { mkdirSync, readdirSync, existsSync } from "node:fs";
import { chromium } from "playwright";
const [base, ...only] = process.argv.slice(2),
  slugs = only.length ? only : readdirSync("papers").filter((s) => existsSync(`papers/${s}/play.json`));
mkdirSync("public/cards", { recursive: true });
const browser = await chromium.launch({ channel: "msedge", args: ["--use-gl=angle", "--use-angle=swiftshader"] });
await Promise.all(
  [0, 1, 2].map(async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 1240 }, reducedMotion: "reduce" });
    for (let slug; (slug = slugs.shift());) {
      await page.goto(`${base}/play/${slug}`, { waitUntil: "load" });
      await page.addStyleTag({ content: ".bar, .play-card, .tags, nextjs-portal { visibility: hidden !important; }" });
      await page.waitForTimeout(2600);
      const png = await page.screenshot({ clip: { x: 0, y: 58, width: 900, height: 562 } });
      // The browser itself turns it into a small WebP.
      const url = await page.evaluate(async (b64) => {
        const i = new Image();
        i.src = `data:image/png;base64,${b64}`;
        await i.decode();
        const c = document.createElement("canvas");
        c.width = 640;
        c.height = 400;
        const g = c.getContext("2d");
        g.imageSmoothingQuality = "high";
        g.drawImage(i, 0, 0, 640, 400);
        return c.toDataURL("image/webp", 0.82);
      }, png.toString("base64"));
      const { writeFileSync } = await import("node:fs");
      writeFileSync(`public/cards/${slug}.webp`, Buffer.from(url.split(",")[1], "base64"));
      console.log(slug);
    }
  }),
);
await browser.close();
