// Fails if a Sarvam API key is in any file that git could commit: npm run check-key
// It also runs before every build.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// launch-video is ignored by git too, and holds gigabytes of video that took minutes to read through.
const SKIP = /^(node_modules|\.next|\.git|\.vercel|launch-video)$/;
const LOCAL_ENV = /^\.env(\..+)?$/; // git ignores these; .env.example is the exception
const KEY_SHAPE = /sk_[a-z0-9]{8}_[A-Za-z0-9]{24}/;

export function findKeys(dir, secret = process.env.SARVAM_API_KEY) {
  const hits = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.test(name) || (LOCAL_ENV.test(name) && name !== ".env.example")) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) hits.push(...findKeys(path, secret));
    else {
      const text = readFileSync(path, "utf8");
      if (KEY_SHAPE.test(text) || (secret && text.includes(secret))) hits.push(path);
    }
  }
  return hits;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hits = findKeys(process.cwd());
  if (hits.length) {
    console.error(`A Sarvam API key is in:\n${hits.join("\n")}\nRemove it, then replace the key in the Sarvam dashboard.`);
    process.exit(1);
  }
  console.log("No API key in the project files.");
}
