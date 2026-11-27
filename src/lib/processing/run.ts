import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAiLimits, getEmbeddingProvider, getLanguageProvider } from "@/lib/ai";
import type { EmbeddingProvider, LanguageProvider } from "@/lib/ai/types";
import { createSupabaseAdminClient, SECRET_KEY_MISSING } from "@/lib/supabase/admin";
import { decideCluster, CLUSTER_RULES, type Candidate } from "./cluster";
import type { PromptArticle } from "./prompts";
import { AiBudget, checkSameEvent, summarizeStory, type CallLog } from "./summarize";
import { addToCentroid, fromPgVector, toPgVector } from "./vector";

/**
 * One processing pass:
 *   1. embed the interest catalogue once (for Stage 6 matching),
 *   2. embed a limited batch of pending articles,
 *   3. group each article into an existing or new story,
 *   4. summarise up to `maxSummaries` stories with the LLM.
 * Every AI call is logged to ai_calls and counted against per-run and
 * per-day caps. Readers can never trigger this.
 */

export const STORIES_TABLES_MISSING =
  "The story tables don't exist yet. Run supabase/migrations/20261127000004_stories.sql in the Supabase SQL Editor.";
const STALE_RUN_MS = 15 * 60 * 1000;
/** Summaries in flight at once (Groq free-tier friendly). */
const SUMMARY_CONCURRENCY = 2;

/** Groq list prices for openai/gpt-oss-20b (USD per million tokens), overridable. */
function prices() {
  const n = (k: string, d: number) => (Number.isFinite(Number(process.env[k])) && process.env[k] ? Number(process.env[k]) : d);
  return { input: n("AI_PRICE_INPUT_PER_M", 0.075), output: n("AI_PRICE_OUTPUT_PER_M", 0.3) };
}

export type ProcessOptions = {
  trigger: "cron" | "manual";
  articleLimit?: number;
  sourceSlugs?: string[];
  /** Stories to (re)summarise first, e.g. after a prompt change. */
  storyIds?: string[];
  maxSummaries?: number;
};

type ArticleRow = {
  id: string;
  publisher: string;
  title: string;
  description: string | null;
  language: "en" | "ur";
  geography: "pakistan" | "global";
  published_at: string;
  image_url: string | null;
  embedding: unknown;
};

type StoryReport = { id: string; headline: string; sources: number; publishers: string[]; status: string; note?: string };

export type ProcessSummary =
  | {
      ok: true;
      runId: string;
      status: "succeeded" | "partial" | "failed";
      durationMs: number;
      articles: number;
      embedded: number;
      storiesCreated: number;
      storiesJoined: number;
      sameEventChecks: { checked: number; same: number; different: number; skipped: number };
      summaries: { done: number; failed: number; notAttempted: number };
      aiCalls: number;
      inputTokens: number;
      outputTokens: number;
      estimatedCostUsd: number;
      budget: { perRun: number; remainingToday: number };
      decisions: { article: string; action: string; similarity: number | null; story: string; reason?: string }[];
      stories: StoryReport[];
      errors: string[];
    }
  | { ok: false; reason: "not_configured" | "already_running" | "error"; message: string };

const ref = (i: number) => `A${i + 1}`;

function toPrompt(rows: Pick<ArticleRow, "publisher" | "title" | "description" | "published_at" | "language">[]): PromptArticle[] {
  return rows.map((r, i) => ({
    ref: ref(i),
    publisher: r.publisher,
    title: r.title,
    description: r.description,
    publishedAt: new Date(r.published_at).toISOString().slice(0, 16).replace("T", " ") + " UTC",
    language: r.language,
  }));
}

async function storyMembers(db: SupabaseClient, storyId: string, limit: number) {
  const { data, error } = await db
    .from("story_sources")
    .select("news_articles(id, publisher, title, description, published_at, language, image_url)")
    .eq("story_id", storyId)
    .limit(50);
  if (error) throw new Error(`Couldn't load story sources: ${error.message}`);
  type Member = { id: string; publisher: string; title: string; description: string | null; published_at: string; language: "en" | "ur"; image_url: string | null };
  const members = (data ?? []).map((r) => r.news_articles as unknown as Member).filter(Boolean);
  members.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
  return { all: members, recent: members.slice(0, limit) };
}

async function embedInterests(db: SupabaseClient, emb: EmbeddingProvider, logCall: (purpose: "embed", ok: boolean, ms: number, error?: string) => Promise<void>) {
  const { data, error } = await db.from("interests").select("slug, parent_slug, name, description").is("embedding", null);
  if (error) throw new Error(`Couldn't read interests: ${error.message}`);
  if (!data?.length) return 0;
  const { data: parents } = await db.from("interests").select("slug, name").is("parent_slug", null);
  const parentName = new Map((parents ?? []).map((p) => [p.slug as string, p.name as string]));
  const texts = data.map((i) =>
    [i.name, i.parent_slug ? `(${parentName.get(i.parent_slug) ?? i.parent_slug})` : null, i.description].filter(Boolean).join(". "),
  );
  const started = Date.now();
  try {
    const vectors = await emb.embed(texts);
    await logCall("embed", true, Date.now() - started);
    await Promise.all(data.map((i, idx) => db.from("interests").update({ embedding: toPgVector(vectors[idx]) }).eq("slug", i.slug)));
    return data.length;
  } catch (e) {
    await logCall("embed", false, Date.now() - started, e instanceof Error ? e.message : String(e));
    throw e;
  }
}

export async function runProcessing(options: ProcessOptions): Promise<ProcessSummary> {
  const started = Date.now();
  const articleLimit = Math.min(Math.max(options.articleLimit ?? 25, 1), 100);
  const maxSummaries = Math.min(Math.max(options.maxSummaries ?? 10, 0), 50);

  const db = createSupabaseAdminClient();
  if (!db) return { ok: false, reason: "not_configured", message: SECRET_KEY_MISSING };
  const llmCfg = getLanguageProvider();
  if (!llmCfg.ok) return { ok: false, reason: "not_configured", message: llmCfg.error };
  const embCfg = getEmbeddingProvider();
  if (!embCfg.ok) return { ok: false, reason: "not_configured", message: embCfg.error };
  const llm: LanguageProvider = llmCfg.provider;
  const emb: EmbeddingProvider = embCfg.provider;

  // One run at a time; clear runs that crashed.
  await db
    .from("processing_runs")
    .update({ status: "failed", finished_at: new Date().toISOString(), error: "Timed out (marked stale)" })
    .eq("status", "running")
    .lt("started_at", new Date(started - STALE_RUN_MS).toISOString());
  const { data: run, error: runError } = await db.from("processing_runs").insert({ trigger: options.trigger }).select("id").single();
  if (runError) {
    if (runError.code === "23505") return { ok: false, reason: "already_running", message: "A processing run is already in progress." };
    if (runError.code === "PGRST205" || runError.code === "42P01") return { ok: false, reason: "not_configured", message: STORIES_TABLES_MISSING };
    return { ok: false, reason: "error", message: `Couldn't start a run: ${runError.message}` };
  }
  const runId = run.id as string;

  // Spending caps: per run, and what's left of today's allowance.
  const limits = getAiLimits();
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  const { count: usedToday } = await db
    .from("ai_calls")
    .select("id", { count: "exact", head: true })
    .neq("purpose", "embed")
    .gte("created_at", dayStart.toISOString());
  const remainingToday = Math.max(0, limits.perDay - (usedToday ?? 0));
  const budget = new AiBudget(Math.min(limits.perRun, remainingToday));

  const totals = { aiCalls: 0, inputTokens: 0, outputTokens: 0 };
  const errors: string[] = [];
  const decisions: Extract<ProcessSummary, { ok: true }>["decisions"] = [];
  const sameEvent = { checked: 0, same: 0, different: 0, skipped: 0 };
  let embedded = 0;
  let created = 0;
  let joined = 0;

  const logCall = async (purpose: "embed" | "summarize" | "same_event", ok: boolean, ms: number, error?: string, usage?: { inputTokens: number; outputTokens: number } | null) => {
    const isLlm = purpose !== "embed";
    if (isLlm) {
      totals.aiCalls++;
      totals.inputTokens += usage?.inputTokens ?? 0;
      totals.outputTokens += usage?.outputTokens ?? 0;
    }
    await db.from("ai_calls").insert({
      run_id: runId,
      purpose,
      provider: isLlm ? llm.name : emb.name,
      model: isLlm ? llm.model : emb.model,
      ok,
      input_tokens: usage?.inputTokens ?? null,
      output_tokens: usage?.outputTokens ?? null,
      duration_ms: ms,
      error: error?.slice(0, 500) ?? null,
    });
  };
  const onLlmCall = (log: CallLog) => {
    void logCall(log.purpose, log.ok, log.durationMs, log.error, log.usage);
  };

  try {
    await embedInterests(db, emb, (p, ok, ms, e) => logCall(p, ok, ms, e));

    // ---- Pick a limited batch of pending articles --------------------------
    let query = db
      .from("news_articles")
      .select("id, publisher, title, description, language, geography, published_at, image_url, embedding")
      .eq("processing_status", "pending")
      .order("published_at", { ascending: false })
      .limit(articleLimit);
    if (options.sourceSlugs?.length) {
      const { data: srcs } = await db.from("news_sources").select("id, slug").in("slug", options.sourceSlugs);
      const ids = (srcs ?? []).map((s) => s.id as string);
      if (ids.length === 0) throw new Error(`No sources match: ${options.sourceSlugs.join(", ")}`);
      query = query.in("source_id", ids);
    }
    const { data: picked, error: pickError } = await query;
    if (pickError) throw new Error(`Couldn't load pending articles: ${pickError.message}`);
    const articles = ((picked ?? []) as ArticleRow[]).sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at));

    // ---- Embed ---------------------------------------------------------------
    const vectors = new Map<string, number[]>();
    for (const a of articles) {
      const v = fromPgVector(a.embedding);
      if (v) vectors.set(a.id, v);
    }
    const missing = articles.filter((a) => !vectors.has(a.id));
    if (missing.length) {
      const t0 = Date.now();
      try {
        const out = await emb.embed(missing.map((a) => `${a.title}\n${a.description ?? ""}`.trim()));
        await logCall("embed", true, Date.now() - t0);
        await Promise.all(
          missing.map((a, i) => {
            vectors.set(a.id, out[i]);
            return db.from("news_articles").update({ embedding: toPgVector(out[i]) }).eq("id", a.id);
          }),
        );
        embedded = missing.length;
      } catch (e) {
        await logCall("embed", false, Date.now() - t0, e instanceof Error ? e.message : String(e));
        throw e;
      }
    }

    // ---- Cluster, oldest first so stories grow in order ----------------------
    const touched = new Set<string>();
    const processedIds: string[] = [];
    for (const article of articles) {
      const vec = vectors.get(article.id)!;
      const publishedAt = new Date(article.published_at);
      try {
        const since = new Date(publishedAt.getTime() - CLUSTER_RULES.maxGapHours * 3_600_000).toISOString();
        const { data: matches, error: matchError } = await db.rpc("match_stories", { p_embedding: toPgVector(vec), p_since: since, p_count: 5 });
        if (matchError) throw new Error(`match_stories failed: ${matchError.message}`);
        const rows = (matches ?? []) as { id: string; similarity: number; headline: string; last_published_at: string }[];
        // Story languages, so English↔Urdu pairs can get the lower check threshold.
        const langById = new Map<string, string[]>();
        if (rows.length) {
          const { data: langs } = await db.from("stories").select("id, languages").in("id", rows.map((m) => m.id));
          for (const l of langs ?? []) langById.set(l.id as string, (l.languages as string[]) ?? []);
        }
        const candidates: Candidate[] = rows.map((m) => ({
          id: m.id,
          similarity: m.similarity,
          headline: m.headline,
          lastPublishedAt: new Date(m.last_published_at),
          languages: langById.get(m.id),
        }));

        let decision = decideCluster(candidates, publishedAt, article.language);
        let reason: string | undefined;

        if (decision.action === "verify") {
          const members = await storyMembers(db, decision.candidate.id, 3);
          const check = await checkSameEvent(llm, budget, toPrompt([article])[0], toPrompt(members.recent).map((p, i) => ({ ...p, ref: `S${i + 1}` })), onLlmCall);
          if (check.ok) {
            sameEvent.checked++;
            reason = check.reason;
            if (check.sameEvent) {
              sameEvent.same++;
              decision = { action: "join", storyId: decision.candidate.id, similarity: decision.candidate.similarity };
            } else {
              sameEvent.different++;
              decision = { action: "new", bestSimilarity: decision.candidate.similarity };
            }
          } else {
            // Without a verdict we don't merge: a separate story is the safe default.
            sameEvent.skipped++;
            reason = `not checked (${check.reason})`;
            decision = { action: "new", bestSimilarity: decision.candidate.similarity };
          }
        }

        if (decision.action === "join") {
          const storyId = decision.storyId;
          const { error: linkError } = await db.from("story_sources").insert({ story_id: storyId, article_id: article.id, similarity: decision.similarity });
          if (linkError) throw new Error(`Couldn't link article: ${linkError.message}`);
          const { data: story } = await db
            .from("stories")
            .select("source_count, embedding, languages, lead_image_url, first_published_at, last_published_at, headline")
            .eq("id", storyId)
            .single();
          const members = await storyMembers(db, storyId, 1);
          const centroid = addToCentroid(fromPgVector(story?.embedding) ?? vec, story?.source_count ?? 1, vec);
          await db
            .from("stories")
            .update({
              source_count: members.all.length,
              publisher_count: new Set(members.all.map((m) => m.publisher)).size,
              languages: Array.from(new Set([...(story?.languages ?? []), article.language])),
              lead_image_url: story?.lead_image_url ?? article.image_url,
              first_published_at: new Date(Math.min(Date.parse(story?.first_published_at ?? article.published_at), publishedAt.getTime())).toISOString(),
              last_published_at: new Date(Math.max(Date.parse(story?.last_published_at ?? article.published_at), publishedAt.getTime())).toISOString(),
              embedding: toPgVector(centroid),
            })
            .eq("id", storyId);
          joined++;
          touched.add(storyId);
          decisions.push({ article: article.title.slice(0, 90), action: "joined", similarity: Number(decision.similarity.toFixed(3)), story: story?.headline?.slice(0, 90) ?? storyId, reason });
        } else {
          const { data: story, error: storyError } = await db
            .from("stories")
            .insert({
              headline: article.title,
              geography: article.geography,
              languages: [article.language],
              source_count: 1,
              publisher_count: 1,
              lead_image_url: article.image_url,
              first_published_at: article.published_at,
              last_published_at: article.published_at,
              embedding: toPgVector(vec),
            })
            .select("id")
            .single();
          if (storyError) throw new Error(`Couldn't create story: ${storyError.message}`);
          await db.from("story_sources").insert({ story_id: story.id, article_id: article.id, similarity: 1 });
          created++;
          touched.add(story.id as string);
          decisions.push({
            article: article.title.slice(0, 90),
            action: "new story",
            similarity: decision.action === "new" && decision.bestSimilarity !== null ? Number(decision.bestSimilarity.toFixed(3)) : null,
            story: article.title.slice(0, 90),
            reason,
          });
        }
        processedIds.push(article.id);
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        errors.push(`${article.title.slice(0, 60)}: ${message}`);
        await db.from("news_articles").update({ processing_status: "failed", processing_error: message.slice(0, 500) }).eq("id", article.id);
      }
    }

    // One write for every article that clustered cleanly.
    for (let i = 0; i < processedIds.length; i += 100) {
      await db
        .from("news_articles")
        .update({ processing_status: "processed", processing_error: null })
        .in("id", processedIds.slice(i, i + 100));
    }

    // ---- Summaries -------------------------------------------------------------
    const { data: catalogRows } = await db.from("interests").select("slug, parent_slug, name").eq("is_active", true).order("sort_order");
    const categories = (catalogRows ?? []).filter((r) => !r.parent_slug).map((r) => ({ slug: r.slug as string, name: r.name as string }));
    const topics = (catalogRows ?? []).filter((r) => r.parent_slug).map((r) => ({ slug: r.slug as string, name: r.name as string, parent: r.parent_slug as string }));

    const requested = new Set(options.storyIds ?? []);
    const idFilter = [...touched, ...requested].join(",") || "00000000-0000-0000-0000-000000000000";
    const { data: queue } = await db
      .from("stories")
      .select("id, headline, status, source_count, summarized_source_count, last_published_at")
      .or(`status.in.(pending,failed),id.in.(${idFilter})`)
      .order("source_count", { ascending: false })
      .order("last_published_at", { ascending: false })
      .limit(100);
    const rank = (id: string) => (requested.has(id) ? 2 : touched.has(id) ? 1 : 0);
    const needsSummary = (queue ?? [])
      // Explicitly requested stories are always (re)summarised.
      .filter((s) => requested.has(s.id as string) || s.status !== "processed" || (s.source_count as number) >= (s.summarized_source_count as number) + 2)
      // Requested stories first, then ones touched in this run, then the backlog.
      .sort((a, b) => rank(b.id as string) - rank(a.id as string));

    const summaryStats = { done: 0, failed: 0, notAttempted: 0 };
    const storyReports: StoryReport[] = [];
    let stopAi = false;
    let summariesStarted = 0;
    const queueOf = [...needsSummary];

    // A few summaries at a time: the model call dominates, and the budget,
    // counters and stop flag are only touched synchronously between awaits.
    const summarizeNext = async (): Promise<void> => {
      for (;;) {
        const s = queueOf.shift();
        if (!s) return;
        if (stopAi || summariesStarted >= maxSummaries) {
          summaryStats.notAttempted++;
          continue;
        }
        summariesStarted++;
        await summarizeOne(s);
      }
    };

    const summarizeOne = async (s: (typeof needsSummary)[number]) => {
      const members = await storyMembers(db, s.id as string, 8);
      const prompt = toPrompt(members.recent);
      const result = await summarizeStory(llm, budget, prompt, { categories, topics }, onLlmCall);
      const publishers = Array.from(new Set(members.all.map((m) => m.publisher)));

      if (result.ok) {
        const st = result.story;
        await db
          .from("stories")
          .update({
            headline: st.headline,
            summary_en: st.summaryEn,
            summary_ur: st.summaryUr,
            what_happened: st.whatHappened,
            why_it_matters: st.whyItMatters,
            key_takeaways: st.keyTakeaways,
            reported_claims: st.reportedClaims.map((c) => ({ claim: c.claim, attributed_to: c.attributedTo })),
            unknowns: st.unknowns,
            category: st.category,
            topics: st.topics,
            geography: st.geography,
            importance: st.importance,
            summarized_source_count: members.all.length,
            status: "processed",
            ai_model: `${llm.name}:${llm.model}`,
            ai_error: null,
            processed_at: new Date().toISOString(),
          })
          .eq("id", s.id);
        summaryStats.done++;
        storyReports.push({ id: s.id as string, headline: st.headline, sources: members.all.length, publishers, status: "summarised" });
      } else {
        if (result.reason === "budget" || result.reason === "rate_limited") {
          stopAi = true;
          summaryStats.notAttempted++;
          if (result.reason === "rate_limited") errors.push(result.error);
          return;
        }
        summaryStats.failed++;
        await db
          .from("stories")
          .update({ status: s.status === "processed" ? "processed" : "failed", ai_error: result.error.slice(0, 500) })
          .eq("id", s.id);
        storyReports.push({ id: s.id as string, headline: s.headline as string, sources: members.all.length, publishers, status: "failed", note: result.error.slice(0, 160) });
      }
    };

    await Promise.all(Array.from({ length: SUMMARY_CONCURRENCY }, () => summarizeNext()));

    const p = prices();
    const estimatedCostUsd = Number(((totals.inputTokens * p.input + totals.outputTokens * p.output) / 1_000_000).toFixed(5));
    const status: "succeeded" | "partial" | "failed" = errors.length === 0 && summaryStats.failed === 0 ? "succeeded" : articles.length > 0 && errors.length >= articles.length ? "failed" : "partial";

    const summary: Extract<ProcessSummary, { ok: true }> = {
      ok: true,
      runId,
      status,
      durationMs: Date.now() - started,
      articles: articles.length,
      embedded,
      storiesCreated: created,
      storiesJoined: joined,
      sameEventChecks: sameEvent,
      summaries: summaryStats,
      aiCalls: totals.aiCalls,
      inputTokens: totals.inputTokens,
      outputTokens: totals.outputTokens,
      estimatedCostUsd,
      budget: { perRun: Math.min(limits.perRun, remainingToday), remainingToday: Math.max(0, remainingToday - budget.spent) },
      decisions,
      stories: storyReports,
      errors,
    };

    await db
      .from("processing_runs")
      .update({
        status,
        finished_at: new Date().toISOString(),
        articles: articles.length,
        stories_created: created,
        stories_joined: joined,
        summaries: summaryStats.done,
        ai_calls: totals.aiCalls,
        input_tokens: totals.inputTokens,
        output_tokens: totals.outputTokens,
        details: { sameEvent, summaries: summaryStats, decisions, errors, estimatedCostUsd },
      })
      .eq("id", runId);
    console.info("[process] finish", JSON.stringify({ runId, status, articles: articles.length, created, joined, summaries: summaryStats, ...totals, estimatedCostUsd }));
    return summary;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await db.from("processing_runs").update({ status: "failed", finished_at: new Date().toISOString(), error: message.slice(0, 1000) }).eq("id", runId);
    console.error("[process] error", JSON.stringify({ runId, message }));
    return { ok: false, reason: "error", message };
  }
}
