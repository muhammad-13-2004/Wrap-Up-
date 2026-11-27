import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createSupabaseAdminClient, SECRET_KEY_MISSING } from "@/lib/supabase/admin";
import { dedupeBatch, filterAgainstExisting, REPOST_WINDOW_MS } from "./dedupe";
import { fetchFeed } from "./fetch-feed";
import { normalizeItem, type NormalizedArticle, type RejectReason } from "./normalize";
import { parseFeed } from "./parse-feed";
import { SOURCES, type SourceConfig } from "./sources";

export const NEWS_TABLES_MISSING =
  "The news tables don't exist yet. Run supabase/migrations/20261127000003_news.sql in the Supabase SQL Editor.";

const CONCURRENCY = 4;
/** A run older than this still marked "running" is assumed to have crashed. */
const STALE_RUN_MS = 15 * 60 * 1000;
/** Minimum gap between runs, so the endpoint can't be used to hammer publishers. */
export const MIN_RUN_INTERVAL_MS = 2 * 60 * 1000;

type SourceRow = {
  id: string;
  slug: string;
  etag: string | null;
  last_modified: string | null;
  consecutive_failures: number;
};

export type SourceReport = {
  slug: string;
  status: "ok" | "not_modified" | "failed";
  items: number;
  inserted: number;
  duplicates: number;
  rejected: Partial<Record<RejectReason, number>>;
  error?: string;
};

export type IngestionSummary =
  | {
      ok: true;
      runId: string;
      status: "succeeded" | "partial" | "failed";
      durationMs: number;
      sourcesOk: number;
      sourcesFailed: number;
      itemsSeen: number;
      inserted: number;
      duplicates: number;
      rejected: number;
      sources: SourceReport[];
    }
  | { ok: false; reason: "not_configured" | "already_running" | "too_soon" | "error"; message: string };

function log(event: string, data: Record<string, unknown>) {
  console.info(`[ingest] ${event}`, JSON.stringify(data));
}

async function pool<T, R>(items: T[], limit: number, worker: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

async function syncSources(db: SupabaseClient): Promise<Map<string, SourceRow>> {
  const rows = SOURCES.map((s) => ({
    slug: s.slug,
    publisher: s.publisher,
    name: s.name,
    homepage_url: s.homepageUrl,
    feed_url: s.feedUrl,
    language: s.language,
    geography: s.geography,
    category_hint: s.categoryHint,
    enabled: s.enabled,
    disabled_reason: s.enabled ? null : (s.disabledReason ?? null),
  }));
  const { data, error } = await db
    .from("news_sources")
    .upsert(rows, { onConflict: "slug" })
    .select("id, slug, etag, last_modified, consecutive_failures");
  if (error) throw new Error(`Couldn't sync sources: ${error.message}`);
  return new Map((data as SourceRow[]).map((r) => [r.slug, r]));
}

async function existingFor(db: SupabaseClient, sourceId: string, articles: NormalizedArticle[]) {
  const urls = new Set<string>();
  for (let i = 0; i < articles.length; i += 100) {
    const chunk = articles.slice(i, i + 100).map((a) => a.url);
    const { data, error } = await db.from("news_articles").select("url").in("url", chunk);
    if (error) throw new Error(`Duplicate check failed: ${error.message}`);
    for (const row of data ?? []) urls.add(row.url as string);
  }

  const oldest = Math.min(...articles.map((a) => a.publishedAt.getTime())) - REPOST_WINDOW_MS;
  const { data, error } = await db
    .from("news_articles")
    .select("title_fingerprint, published_at")
    .eq("source_id", sourceId)
    .gte("published_at", new Date(oldest).toISOString());
  if (error) throw new Error(`Duplicate check failed: ${error.message}`);
  const recentFingerprints = new Map<string, number>();
  for (const row of data ?? []) recentFingerprints.set(row.title_fingerprint as string, Date.parse(row.published_at as string));

  return { urls, recentFingerprints };
}

async function processSource(db: SupabaseClient, source: SourceConfig, row: SourceRow, now: Date): Promise<SourceReport> {
  const report: SourceReport = { slug: source.slug, status: "ok", items: 0, inserted: 0, duplicates: 0, rejected: {} };
  const outcome = await fetchFeed(source.feedUrl, { etag: row.etag, lastModified: row.last_modified });

  if (outcome.kind === "error") {
    report.status = "failed";
    report.error = outcome.message;
    await db
      .from("news_sources")
      .update({ last_fetched_at: now.toISOString(), consecutive_failures: row.consecutive_failures + 1, last_error: outcome.message.slice(0, 500) })
      .eq("id", row.id);
    return report;
  }

  if (outcome.kind === "not_modified") {
    report.status = "not_modified";
    await db
      .from("news_sources")
      .update({ last_fetched_at: now.toISOString(), last_success_at: now.toISOString(), consecutive_failures: 0, last_error: null })
      .eq("id", row.id);
    return report;
  }

  try {
    const items = await parseFeed(outcome.body);
    report.items = items.length;

    const accepted: NormalizedArticle[] = [];
    for (const item of items) {
      const result = normalizeItem(item, source, now);
      if (result.ok) accepted.push(result.article);
      else report.rejected[result.reason] = (report.rejected[result.reason] ?? 0) + 1;
    }

    const batch = dedupeBatch(accepted);
    report.duplicates += batch.duplicates;

    if (batch.unique.length > 0) {
      const existing = await existingFor(db, row.id, batch.unique);
      const { fresh, duplicates } = filterAgainstExisting(batch.unique, existing);
      report.duplicates += duplicates;

      if (fresh.length > 0) {
        const { data, error } = await db
          .from("news_articles")
          .upsert(
            fresh.map((a) => ({
              source_id: row.id,
              publisher: source.publisher,
              url: a.url,
              guid: a.guid,
              title: a.title,
              description: a.description,
              image_url: a.imageUrl,
              author: a.author,
              feed_categories: a.feedCategories,
              language: a.language,
              geography: a.geography,
              category_hint: a.categoryHint,
              published_at: a.publishedAt.toISOString(),
              title_fingerprint: a.titleFingerprint,
            })),
            // Another source may have stored the same URL moments ago.
            { onConflict: "url", ignoreDuplicates: true },
          )
          .select("id");
        if (error) throw new Error(`Insert failed: ${error.message}`);
        report.inserted = data?.length ?? 0;
        report.duplicates += fresh.length - report.inserted;
      }
    }

    await db
      .from("news_sources")
      .update({
        etag: outcome.etag,
        last_modified: outcome.lastModified,
        last_fetched_at: now.toISOString(),
        last_success_at: now.toISOString(),
        consecutive_failures: 0,
        last_error: null,
      })
      .eq("id", row.id);
    return report;
  } catch (error) {
    report.status = "failed";
    report.error = error instanceof Error ? error.message : String(error);
    await db
      .from("news_sources")
      .update({ last_fetched_at: now.toISOString(), consecutive_failures: row.consecutive_failures + 1, last_error: report.error.slice(0, 500) })
      .eq("id", row.id);
    return report;
  }
}

/** Runs one full ingestion pass. Safe to call concurrently: only one run proceeds. */
export async function runIngestion(trigger: "cron" | "manual"): Promise<IngestionSummary> {
  const db = createSupabaseAdminClient();
  if (!db) return { ok: false, reason: "not_configured", message: SECRET_KEY_MISSING };

  const started = Date.now();
  const now = new Date(started);

  // Clear runs that crashed without finishing, then enforce the minimum gap.
  await db
    .from("ingestion_runs")
    .update({ status: "failed", finished_at: now.toISOString(), error: "Timed out (marked stale)" })
    .eq("status", "running")
    .lt("started_at", new Date(started - STALE_RUN_MS).toISOString());

  const { data: last } = await db
    .from("ingestion_runs")
    .select("started_at")
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (last && started - Date.parse(last.started_at as string) < MIN_RUN_INTERVAL_MS) {
    return { ok: false, reason: "too_soon", message: "The last run started less than 2 minutes ago." };
  }

  const { data: run, error: runError } = await db
    .from("ingestion_runs")
    .insert({ trigger, status: "running" })
    .select("id")
    .single();
  if (runError) {
    if (runError.code === "23505") return { ok: false, reason: "already_running", message: "An ingestion run is already in progress." };
    if (runError.code === "PGRST205" || runError.code === "42P01") {
      return { ok: false, reason: "not_configured", message: NEWS_TABLES_MISSING };
    }
    return { ok: false, reason: "error", message: `Couldn't start a run: ${runError.message}` };
  }
  const runId = run.id as string;
  log("start", { runId, trigger });

  try {
    const rows = await syncSources(db);
    const enabled = SOURCES.filter((s) => s.enabled && rows.has(s.slug));
    const reports = await pool(enabled, CONCURRENCY, (source) => processSource(db, source, rows.get(source.slug)!, now));

    const failed = reports.filter((r) => r.status === "failed");
    for (const r of failed) log("source_failed", { runId, slug: r.slug, error: r.error });

    const totals = reports.reduce(
      (acc, r) => ({
        itemsSeen: acc.itemsSeen + r.items,
        inserted: acc.inserted + r.inserted,
        duplicates: acc.duplicates + r.duplicates,
        rejected: acc.rejected + Object.values(r.rejected).reduce((a, b) => a + (b ?? 0), 0),
      }),
      { itemsSeen: 0, inserted: 0, duplicates: 0, rejected: 0 },
    );
    const status: "succeeded" | "partial" | "failed" =
      failed.length === 0 ? "succeeded" : failed.length === reports.length ? "failed" : "partial";

    await db
      .from("ingestion_runs")
      .update({
        status,
        finished_at: new Date().toISOString(),
        sources_ok: reports.length - failed.length,
        sources_failed: failed.length,
        items_seen: totals.itemsSeen,
        inserted: totals.inserted,
        duplicates: totals.duplicates,
        rejected: totals.rejected,
        details: reports,
      })
      .eq("id", runId);

    const summary = {
      ok: true as const,
      runId,
      status,
      durationMs: Date.now() - started,
      sourcesOk: reports.length - failed.length,
      sourcesFailed: failed.length,
      ...totals,
      sources: reports,
    };
    log("finish", { runId, status, durationMs: summary.durationMs, ...totals, sourcesFailed: failed.length });
    return summary;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await db
      .from("ingestion_runs")
      .update({ status: "failed", finished_at: new Date().toISOString(), error: message.slice(0, 1000) })
      .eq("id", runId);
    log("error", { runId, message });
    return { ok: false, reason: "error", message };
  }
}
