import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Fixed-window rate limits.
 *
 * Counts live in Supabase (`rate_limit_hit`, migration 0007) so every server
 * instance shares them. If that isn't available (migration not run, no
 * secret key, database hiccup) it falls back to a per-instance memory
 * counter: weaker, but never blocks real readers because of our own outage.
 *
 * Keys are hashed, so raw IP addresses and emails are never stored.
 */

export type LimitRule = { name: string; limit: number; windowSec: number };

/** The limits used across the app, in one place. */
export const LIMITS = {
  signIn: { name: "sign-in", limit: 10, windowSec: 10 * 60 },
  signUp: { name: "sign-up", limit: 5, windowSec: 60 * 60 },
  emailLink: { name: "email-link", limit: 5, windowSec: 60 * 60 },
  passwordUpdate: { name: "password-update", limit: 10, windowSec: 60 * 60 },
  suggest: { name: "suggest", limit: 90, windowSec: 60 },
  save: { name: "save", limit: 120, windowSec: 60 },
  preferences: { name: "preferences", limit: 40, windowSec: 60 },
  editionApi: { name: "edition-api", limit: 60, windowSec: 60 },
  // Backs up the editions table's own refresh cap, which a reader could reset
  // on their own row through the database API.
  editionRefresh: { name: "edition-refresh", limit: 25, windowSec: 24 * 60 * 60 },
} as const satisfies Record<string, LimitRule>;

export type LimitResult = { ok: true } | { ok: false; retryAfterSec: number; message: string };

// --- Memory fallback --------------------------------------------------------
const memory = new Map<string, { start: number; count: number }>();

export function memoryHit(key: string, windowSec: number, now = Date.now()) {
  const entry = memory.get(key);
  if (!entry || now - entry.start >= windowSec * 1000) {
    memory.set(key, { start: now, count: 1 });
    if (memory.size > 5000) {
      for (const [k, v] of memory) if (now - v.start >= windowSec * 1000) memory.delete(k);
    }
    return { hits: 1, resetsAt: now + windowSec * 1000 };
  }
  entry.count += 1;
  return { hits: entry.count, resetsAt: entry.start + windowSec * 1000 };
}

export function resetMemoryLimits() {
  memory.clear();
}

// --- Keys -------------------------------------------------------------------
function salt() {
  return process.env.RATE_LIMIT_SALT?.trim() || process.env.CRON_SECRET?.trim() || "wrapup";
}

/** Hashed, namespaced key: "sign-in:3f9a…". */
export function limitKey(rule: Pick<LimitRule, "name">, ...parts: (string | null | undefined)[]) {
  const id = parts.map((p) => (p ?? "").toLowerCase().trim()).join("|");
  return `${rule.name}:${createHash("sha256").update(`${salt()}|${id}`).digest("hex").slice(0, 32)}`;
}

/** The caller's IP as the platform reports it (Vercel sets x-forwarded-for). */
export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || "unknown";
}

let warned = false;

/** Counts one attempt against `rule` for `key`, and says whether it's allowed. */
export async function rateLimit(rule: LimitRule, key: string): Promise<LimitResult> {
  let hits: number;
  let resetsAt: number;

  const admin = createSupabaseAdminClient();
  const fromDb = admin
    ? await admin
        .rpc("rate_limit_hit", { p_key: key, p_window_seconds: rule.windowSec })
        .single<{ hits: number; resets_at: string }>()
    : null;

  if (fromDb && !fromDb.error && fromDb.data) {
    hits = fromDb.data.hits;
    resetsAt = Date.parse(fromDb.data.resets_at);
  } else {
    if (!warned) {
      warned = true;
      console.warn("[rate-limit] using per-instance memory limits:", fromDb?.error?.message ?? "no SUPABASE_SECRET_KEY");
    }
    ({ hits, resetsAt } = memoryHit(key, rule.windowSec));
  }

  if (hits <= rule.limit) return { ok: true };
  const retryAfterSec = Math.max(1, Math.ceil((resetsAt - Date.now()) / 1000));
  const wait = retryAfterSec >= 120 ? `${Math.ceil(retryAfterSec / 60)} minutes` : `${retryAfterSec} seconds`;
  return { ok: false, retryAfterSec, message: `Too many attempts. Please wait ${wait} and try again.` };
}
