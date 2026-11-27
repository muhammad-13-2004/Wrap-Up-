/**
 * Fetches one feed politely: identifies itself, sends conditional headers so
 * unchanged feeds cost nothing, times out, caps the download size and retries
 * once on transient failures.
 */

export const USER_AGENT = "WrapUpBot/0.1 (RSS reader; links back to publishers)";
const ACCEPT = "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.9, */*;q=0.5";

export type FetchOutcome =
  | { kind: "ok"; body: string; etag: string | null; lastModified: string | null }
  | { kind: "not_modified" }
  | { kind: "error"; message: string; retryable: boolean };

type Options = { timeoutMs?: number; maxBytes?: number; retries?: number };

async function readCapped(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new Error(`Feed is larger than ${Math.round(maxBytes / 1_000_000)} MB`);
    }
    chunks.push(value);
  }
  return new TextDecoder("utf-8").decode(Buffer.concat(chunks));
}

async function attempt(
  url: string,
  validators: { etag: string | null; lastModified: string | null },
  timeoutMs: number,
  maxBytes: number,
): Promise<FetchOutcome> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { "User-Agent": USER_AGENT, Accept: ACCEPT };
    if (validators.etag) headers["If-None-Match"] = validators.etag;
    if (validators.lastModified) headers["If-Modified-Since"] = validators.lastModified;

    const res = await fetch(url, { headers, redirect: "follow", signal: controller.signal, cache: "no-store" });
    if (res.status === 304) return { kind: "not_modified" };
    if (!res.ok) {
      return { kind: "error", message: `HTTP ${res.status}`, retryable: res.status === 429 || res.status >= 500 };
    }
    const body = await readCapped(res, maxBytes);
    if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(body.slice(0, 4000))) {
      return { kind: "error", message: "Response is not an RSS or Atom feed", retryable: false };
    }
    return {
      kind: "ok",
      body,
      etag: res.headers.get("etag"),
      lastModified: res.headers.get("last-modified"),
    };
  } catch (error) {
    const aborted = error instanceof Error && error.name === "AbortError";
    const message = aborted ? `Timed out after ${timeoutMs / 1000}s` : error instanceof Error ? error.message : String(error);
    return { kind: "error", message, retryable: true };
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchFeed(
  url: string,
  validators: { etag: string | null; lastModified: string | null },
  { timeoutMs = 10_000, maxBytes = 3_000_000, retries = 1 }: Options = {},
): Promise<FetchOutcome> {
  let outcome = await attempt(url, validators, timeoutMs, maxBytes);
  for (let i = 0; i < retries && outcome.kind === "error" && outcome.retryable; i++) {
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    outcome = await attempt(url, validators, timeoutMs, maxBytes);
  }
  return outcome;
}
