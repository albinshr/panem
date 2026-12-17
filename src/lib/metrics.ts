export type MetricEvent = "pageview" | "share_copy" | "share_native" | "search" | "map_click" | "archive_error";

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
