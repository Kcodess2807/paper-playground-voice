// Opens every paper's 3D page in a real browser and fails if one throws or shows the error page: node scripts/check-pages.mjs http://localhost:3000 [papers…]
// The file checks cannot see this: on 25 December 2026 two papers passed them all and still crashed the page, because their many shortcuts overran a drawing buffer.
import { existsSync, readdirSync } from "node:fs";
import { chromium } from "playwright";
const [base, ...only] = process.argv.slice(2),
  slugs = only.length ? only : readdirSync("papers").filter((s) => existsSync(`papers/${s}/play.json`));
const browser = await chromium.launch({ channel: "msedge", args: ["--use-gl=angle", "--use-angle=swiftshader"] });
let bad = 0;
await Promise.all(
  [0, 1, 2].map(async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    let thrown = [];
    page.on("pageerror", (e) => thrown.push(e.message.slice(0, 160)));
    for (let slug; (slug = slugs.shift());) {
      thrown = [];
      await page.goto(`${base}/play/${slug}`, { waitUntil: "load" });
      await page.waitForTimeout(2500);
      // The walk is opened too, since that is where the model is looked at from close by.
      const start = page.locator(".play-card .go .button").first();
      if (await start.count()) {
        await start.click();
        await page.waitForTimeout(1200);
      }
      const broken = (await page.locator("canvas").count()) === 0 || (await page.getByText("This page couldn’t load").count()) > 0;
      if (broken || thrown.length) {
        bad++;
        console.log(slug, "FAILED", broken ? "no model on the page" : "", thrown[0] ?? "");
      }
    }
    await page.close();
  }),
);
await browser.close();
console.log(bad ? `${bad} pages failed` : "every page opened");
process.exit(bad ? 1 : 0);
