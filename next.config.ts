import type { NextConfig } from "next";
// The translator is large, so browsers keep it. Its address changes with VERSION in lib/translator.ts.
export default { headers: async () => [{ source: "/live/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }] } satisfies NextConfig;
