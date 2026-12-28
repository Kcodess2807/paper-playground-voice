import type { PostHog } from "posthog-js";

/**
 * PostHog, which counts page views and a few named actions (see About, "What stays on your device").
 * It never records what is typed, said, clicked or shown, and every address is cut at its ? and #, as in components/Visits.tsx.
 * A random number kept in this browser tells one visitor from another. There is no cookie and no sign-in.
 * Nothing loads without NEXT_PUBLIC_POSTHOG_KEY, or in a browser that asks not to be tracked.
 */
let ready: Promise<PostHog> | undefined;

export function startCounting() {
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key || ready) return;
  ready = import("posthog-js").then(({ default: posthog }) => {
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
      capture_pageview: "history_change",
      capture_pageleave: true,
      person_profiles: "identified_only",
      persistence: "localStorage",
      respect_dnt: true,
      // Set here, so that a switch in PostHog's dashboard cannot turn any of them on.
      autocapture: false,
      disable_session_recording: true,
      capture_dead_clicks: false,
      enable_heatmaps: false,
      disable_surveys: true,
      before_send: (e) => {
        for (const set of [e?.properties, e?.$set, e?.$set_once]) if (set) tidy(set);
        return e;
      },
    });
    return posthog;
  });
  ready.catch(() => {});
}

/** Cuts every address in what is about to be sent at its ? and #, which can hold a search, or the settings and the question a link carries. */
export function tidy(set: Record<string, unknown>) {
  for (const k in set) {
    const v = set[k];
    if (typeof v === "string" && /^https?:\/\//.test(v)) set[k] = v.split(/[?#]/)[0];
  }
  return set;
}

/** Counts one named action. Say what kind it was, never what the visitor wrote or said. */
export const count = (
  what: "question_asked" | "explained_back" | "own_paper_opened" | "walk_started" | "walk_finished" | "paper_saved" | "answer_failed",
  more?: Record<string, string | number | boolean>,
) => {
  ready?.then(
    (p) => p.capture(what, more),
    () => {},
  );
};

const told = new Set<string>();
/** Counts a walk once when its first step is left behind, and once when its last is reached, however often a visitor goes back and forth. */
export const walkedTo = (paper: string, step: number, steps: number) => {
  for (const [what, yes] of [
    ["walk_started", step > 0],
    ["walk_finished", step > 0 && step === steps - 1],
  ] as const)
    if (yes && !told.has(what + paper)) {
      told.add(what + paper);
      count(what, { paper });
    }
};
