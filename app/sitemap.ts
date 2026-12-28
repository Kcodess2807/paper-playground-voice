import type { MetadataRoute } from "next";
import { DEEPER_PAPERS, PATHS } from "../lib/path";
import { PLAYS } from "../lib/plays";
import { SITE } from "../lib/site";
import { STUDIES } from "../lib/studies";

/** Every page a search engine should know about. */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    "",
    "/papers",
    "/path",
    "/your-paper",
    "/try/translator",
    "/glossary",
    "/about",
    ...PATHS.map((p) => `/path/${p.slug}`),
    ...PLAYS.map((p) => `/play/${p.slug}`),
    ...STUDIES.map((s) => `/papers/${s.slug}`),
    ...DEEPER_PAPERS.map((s) => `/deeper/${s}`),
    ...["residual-network", "transformer", "diffusion", "graph"].map((m) => `/inside/${m}`),
  ].map((path) => ({ url: SITE + path }));
}
