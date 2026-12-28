/** Where the site lives, and where its code is public. Mistakes are reported there, as an issue anyone can read. */
export const SITE = "https://pgpaper.arushk.tech",
  REPO = "https://github.com/Kcodess2807/paper-playground-voice";
/** A prepared report about one page. */
export const report = (path: string) =>
  `${REPO}/issues/new?title=${encodeURIComponent(`Problem on ${path}`)}&body=${encodeURIComponent(`Page: ${SITE}${path}\n\nWhat is wrong? If the paper says otherwise, where?\n`)}`;
/** A prepared request for the next paper to get a walk of its own. Read by the same person, in the same public list. */
export const REQUEST = `${REPO}/issues/new?title=${encodeURIComponent("Paper request: ")}&body=${encodeURIComponent("Which paper should get a 3D walk next? Give its title or its arXiv link.\n\nWhat do you want to understand about it?\n")}`;

/** A day as the site writes it, "26 December 2026", from "2026-12-26". The same on the server and in any browser. */
export const day = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** What every value on the site is marked with. */
export const LABELS = [
  ["From the paper", "A result the authors report, with the table it came from."],
  ["Scaled-down run", "A result from a small version of the model that we trained."],
  ["Part switched off", "What happened when we disabled a part of a trained model."],
  ["Calculated", "Worked out from the paper's own equation or rule."],
  ["Estimate", "A trend drawn between measured points. Never presented as a result."],
  ["No data", "We have no measurement for these settings, so we show no number."],
];

/** Who built this, and where to write to them. */
export const MAKER = "https://arushk.tech",
  MAIL = "arushkarnatak1881@gmail.com";
