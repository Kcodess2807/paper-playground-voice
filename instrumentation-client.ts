import { startCounting } from "./lib/count";

// Counting waits until the page has settled, so it never slows the first screen.
if ("requestIdleCallback" in window) requestIdleCallback(startCounting, { timeout: 4000 }); else setTimeout(startCounting, 2000);
