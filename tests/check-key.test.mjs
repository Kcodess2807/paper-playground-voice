import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { findKeys } from "../scripts/check-key.mjs";

// Built from pieces so this file does not itself look like a key.
const fake = "sk_" + "ab12cd34" + "_" + "Zx9".repeat(8);

test("finds a key by its shape and by its value, and leaves local env files alone", () => {
  const dir = mkdtempSync(join(tmpdir(), "key-"));
  mkdirSync(join(dir, "lib"));
  mkdirSync(join(dir, "node_modules"));
  writeFileSync(join(dir, "clean.ts"), "const a = 1;");
  writeFileSync(join(dir, ".env"), `SARVAM_API_KEY=${fake}`);
  writeFileSync(join(dir, "node_modules", "x.js"), fake);
  expect(findKeys(dir, "")).toEqual([]);

  writeFileSync(join(dir, "lib", "leak.ts"), `const key = "${fake}";`);
  writeFileSync(join(dir, ".env.example"), "SARVAM_API_KEY=odd-shaped-secret");
  expect(findKeys(dir, "")).toEqual([join(dir, "lib", "leak.ts")]);
  expect(findKeys(dir, "odd-shaped-secret").sort()).toEqual([join(dir, ".env.example"), join(dir, "lib", "leak.ts")].sort());
});
