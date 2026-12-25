import { defineConfig } from "vitest/config";

// Several tests train small models, and take far longer than the usual 5 seconds on a busy machine.
export default defineConfig({ test: { testTimeout: 60_000 } });
