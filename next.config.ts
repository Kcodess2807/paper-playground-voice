import type { NextConfig } from "next";
// The translator is large, so browsers keep it. Its address changes with VERSION in lib/translator.ts.
export default { headers: async () => [/* A greeting for anything that reads the headers. */ { source: "/:path*", headers: [{ key: "X-Namaste", value: "Built for the Sarvam Year-End Hackathon, December 2026. Programs: see /llms.txt" }] }, { source: "/live/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }] } satisfies NextConfig;
