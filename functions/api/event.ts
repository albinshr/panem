interface Env {
  METRICS: AnalyticsEngineDataset;
}

const EVENTS = new Set([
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
]);
const MAX_BODY = 1024;
const MAX_PATH = 200;
const MAX_HOST = 64;

const empty = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  if (request.headers.get("sec-fetch-site") === "cross-site") return empty(403);
  const origin = request.headers.get("origin");
  if (origin) {
    try {
      if (new URL(origin).host !== new URL(request.url).host) return empty(403);
    } catch {
      return empty(403);
    }
  }

  const len = Number(request.headers.get("content-length") ?? "0");
  if (len > MAX_BODY) return empty(413);

  const text = await request.text();
  if (text.length > MAX_BODY) return empty(413);

  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return empty(400);
  }
  if (typeof body !== "object" || body === null) return empty(400);
  const { event, path, referrer } = body as Record<string, unknown>;

  if (typeof event !== "string" || !EVENTS.has(event)) return empty(400);
  if (typeof path !== "string" || !path.startsWith("/") || path.length > MAX_PATH) return empty(400);

  let refHost = "";
  if (typeof referrer === "string" && referrer) {
    try {
      refHost = new URL(referrer).hostname.toLowerCase().slice(0, MAX_HOST);
    } catch {
      /* ignore bad referrer */
    }
  }

  const country = typeof request.cf?.country === "string" ? request.cf.country : "";

  // No IP, cookies or user agent are stored.
  env.METRICS.writeDataPoint({ blobs: [event, path, refHost, country], doubles: [1], indexes: [event] });
  return empty(204);
};
