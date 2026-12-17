export const METRIC_EVENTS = [
  "pageview",
  "share_copy",
  "share_native",
  "search",
  "map_click",
  "archive_error",
  "daily_question_answer",
  "passport_milestone",
  "arena_pick",
  "arena_started",
  "arena_finished",
  "arena_share_copy",
  "record_open_after_arena",
  "reaping_started",
  "reaping_solved",
] as const;

export type MetricEvent = (typeof METRIC_EVENTS)[number];

/** Sends an anonymous event to /api/event. No-op in dev or when Do Not Track is on. */
export function track(event: MetricEvent, props?: { path?: string }): void {
  if (import.meta.env.DEV) return;
  if (typeof navigator === "undefined" || navigator.doNotTrack === "1") return;
  const body = JSON.stringify({
    event,
    path: (props?.path ?? location.pathname).slice(0, 200),
    referrer: referrerOrigin(),
  });
  try {
    navigator.sendBeacon("/api/event", new Blob([body], { type: "application/json" }));
  } catch {
    /* metrics must never break the page */
  }
}

function referrerOrigin(): string {
  try {
    return document.referrer ? new URL(document.referrer).origin : "";
  } catch {
    return "";
  }
}
