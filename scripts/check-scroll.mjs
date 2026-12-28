// Checks how the front page scrolls, against a running site. At laptop and tablet sizes every section must fit the window, so it
// holds still with nothing under the bar. At every size a section must stay the current one until the next reaches the top of the
// window, be at its end by then, and the next must start at its top.
// Usage: node scripts/check-scroll.mjs http://localhost:3333 [language code, such as ta-IN, which only checks the hand-overs]
import { chromium } from "playwright";

const [site, code] = process.argv.slice(2);
if (!site) {
  console.error("Give the address of a running site.");
  process.exit(2);
}
const FIT = [
    [1920, 1078],
    [1920, 940],
    [1536, 862],
    [1536, 730],
    [1440, 900],
    [1366, 650],
    [1280, 720],
    [1280, 600],
    [1024, 768],
  ],
  FLOW = [
    [390, 844],
    [360, 640],
  ];
const browser = await chromium.launch({ channel: "msedge" }),
  context = await browser.newContext();
if (code)
  await context.addInitScript((c) => {
    try {
      localStorage.setItem("hear", c);
    } catch {
      /* nothing kept */
    }
  }, code);
// The page fetches a sample paper from arXiv ahead of time. On a slow day that outlasts the wait for a quiet network, and this check is about layout.
await context.route("https://arxiv.org/**", (r) => r.abort());
const page = await context.newPage();
page.setDefaultTimeout(8000);
const wrong = [];
for (const [w, h] of [...FIT, ...FLOW]) {
  await page.setViewportSize({ width: w, height: h });
  await page.goto(site + "/", { waitUntil: "networkidle" });
  await page.waitForTimeout(1200);
  // The results are taller than the question they replace.
  await page.evaluate(() => document.querySelectorAll(".guess footer .link").forEach((el) => el.click()));
  await page.waitForTimeout(500);
  const scenes = await page.evaluate(() =>
    [...document.querySelectorAll(".scene")].map((s) => ({
      id: s.dataset.section,
      top: Math.round(s.getBoundingClientRect().top + scrollY),
      over: s.querySelector(".pin").offsetHeight - innerHeight,
      next: s.nextElementSibling?.dataset.section,
    })),
  );
  if (!code && FIT.some(([a, b]) => a === w && b === h))
    for (const s of scenes) if (s.over > 0) wrong.push(`${w}x${h}: ${s.id} is ${s.over}px taller than the window`);
  const at = async (y) => {
    await page.evaluate((y) => scrollTo(0, y), y);
    await page.waitForTimeout(350);
    return page.evaluate(() => {
      const on = document.querySelector('.scene[data-on="true"]'),
        r = on?.querySelector(".pin").getBoundingClientRect();
      return { on: on?.dataset.section, top: Math.round(r?.top ?? 0), bottom: Math.round((r?.bottom ?? 0) - innerHeight) };
    });
  };
  for (const [i, a] of scenes.entries()) {
    const n = scenes[i + 1];
    if (!n || a.next !== n.id) continue; // other content sits between these two
    // The next one takes over once it is inside the top hundredth of the window.
    const before = await at(n.top - Math.ceil(h / 100) - 6),
      after = await at(n.top + 4);
    if (before.on !== a.id || Math.abs(before.bottom) > 1) wrong.push(`${w}x${h}: before ${n.id}, ${JSON.stringify(before)}`);
    if (after.on !== n.id || Math.abs(after.top - (n.over > 0 ? -4 : 0)) > 1) wrong.push(`${w}x${h}: at ${n.id}, ${JSON.stringify(after)}`);
  }
}
// Edge sometimes never answers the request to close, and the result is already known by now.
await Promise.race([browser.close(), new Promise((r) => setTimeout(r, 5000))]);
console.log(
  wrong.length
    ? wrong.join("\n")
    : `The front page scrolls as it should at ${FIT.length + FLOW.length} window sizes${code ? ` in ${code}` : ""}.`,
);
process.exit(wrong.length ? 1 : 0);
