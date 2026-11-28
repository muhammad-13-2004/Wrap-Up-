import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SetupError } from "@/lib/auth/dal";
import type { EditionSource, EditionStory } from "@/lib/editions/service";
import { getInterestCatalog } from "@/lib/preferences/queries";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { isStoryId, PAGE_SIZE, prefixTsquery, type StoryFilters } from "./filters";

/**
 * Story reads for Discover, Search, the story page and Saved. Story data is
 * public (it comes from public reporting), so those reads use the cookie-less
 * client and are cached under the "stories" tag. Saved stories are per reader
 * and always use the reader's own client (RLS).
 */

export const DISCOVER_MISSING =
  "The Stage 7 database functions don't exist yet. Run supabase/migrations/20261128000006_discover.sql in the Supabase SQL Editor.";

function isMissing(code?: string) {
  return code === "PGRST205" || code === "42P01" || code === "PGRST202" || code === "42883";
}

function fail(error: { code?: string; message: string }, what: string): never {
  if (isMissing(error.code)) throw new SetupError(DISCOVER_MISSING);
  throw new Error(`${what}: ${error.message}`);
}

export type StorySourceDetail = EditionSource & {
  description: string | null;
  publishedAt: string;
};

export type StoryDetail = Omit<EditionStory, "sources"> & {
  topics: string[];
  languages: string[];
  firstPublishedAt: string;
  sourceCount: number;
  publisherCount: number;
  summarizedSourceCount: number;
  aiModel: string | null;
  processedAt: string | null;
  sources: StorySourceDetail[];
};

const CARD_FIELDS =
  "id, headline, summary_en, summary_ur, what_happened, why_it_matters, key_takeaways, unknowns, reported_claims, category, geography, importance, status, lead_image_url, last_published_at, story_sources(news_articles(publisher, url, language, title))";

const DETAIL_FIELDS =
  "id, headline, summary_en, summary_ur, what_happened, why_it_matters, key_takeaways, unknowns, reported_claims, category, topics, languages, geography, importance, status, lead_image_url, first_published_at, last_published_at, source_count, publisher_count, summarized_source_count, ai_model, processed_at, story_sources(news_articles(publisher, url, language, title, description, published_at))";

type CardRow = {
  id: string;
  headline: string;
  summary_en: string | null;
  summary_ur: string | null;
  what_happened: string[] | null;
  why_it_matters: string | null;
  key_takeaways: string[] | null;
  unknowns: string[] | null;
  reported_claims: { claim: string; attributed_to: string }[] | null;
  category: string | null;
  geography: "pakistan" | "global";
  importance: number | null;
  status: string;
  lead_image_url: string | null;
  last_published_at: string;
  story_sources: { news_articles: (EditionSource & { description?: string | null; published_at?: string }) | null }[];
};

type DetailRow = CardRow & {
  topics: string[] | null;
  languages: string[] | null;
  first_published_at: string;
  source_count: number;
  publisher_count: number;
  summarized_source_count: number;
  ai_model: string | null;
  processed_at: string | null;
};

async function topicNames() {
  const catalog = await getInterestCatalog();
  return Object.fromEntries(catalog.map((t) => [t.slug, t.name])) as Record<string, string>;
}

function toCard(row: CardRow, names: Record<string, string>): EditionStory {
  const sources = (row.story_sources ?? [])
    .map((s) => s.news_articles)
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({ publisher: s.publisher, url: s.url, language: s.language, title: s.title }));
  const urdu = sources.find((s) => s.language === "ur");
  return {
    id: row.id,
    headline: row.headline,
    headlineUr: urdu?.title ?? null,
    headlineUrSource: urdu?.publisher ?? null,
    summaryEn: row.summary_en,
    summaryUr: row.summary_ur,
    whatHappened: row.what_happened ?? [],
    whyItMatters: row.why_it_matters,
    keyTakeaways: row.key_takeaways ?? [],
    unknowns: row.unknowns ?? [],
    reportedClaims: row.reported_claims ?? [],
    category: row.category,
    categoryName: row.category ? (names[row.category] ?? null) : null,
    geography: row.geography,
    importance: row.importance,
    processed: row.status === "processed",
    imageUrl: row.lead_image_url,
    lastPublishedAt: row.last_published_at,
    sources,
    reasons: [],
  };
}

function toDetail(row: DetailRow, names: Record<string, string>): StoryDetail {
  const card = toCard(row, names);
  const sources: StorySourceDetail[] = (row.story_sources ?? [])
    .map((s) => s.news_articles)
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({
      publisher: s.publisher,
      url: s.url,
      language: s.language,
      title: s.title,
      description: s.description ?? null,
      publishedAt: s.published_at ?? row.last_published_at,
    }))
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
  return {
    ...card,
    sources,
    topics: row.topics ?? [],
    languages: row.languages ?? [],
    firstPublishedAt: row.first_published_at,
    sourceCount: row.source_count,
    publisherCount: row.publisher_count,
    summarizedSourceCount: row.summarized_source_count,
    aiModel: row.ai_model,
    processedAt: row.processed_at,
  };
}

export type BrowseResult = { stories: EditionStory[]; hasMore: boolean };

/**
 * Discover and Search. `interests` are the reader's followed slugs, used only
 * to order "most relevant" when there's no search text.
 */
export async function browseStories(filters: StoryFilters, interests: string[] = []): Promise<BrowseResult> {
  "use cache";
  cacheLife("minutes");
  cacheTag("stories");

  const db = createSupabasePublicClient();
  const { data, error } = await db
    .rpc("browse_stories", {
      p_query: filters.q,
      p_category: filters.category,
      p_topic: filters.topic,
      p_geography: filters.geography,
      p_language: filters.language,
      p_publisher: filters.publisher,
      p_interests: [...interests].sort(),
      p_sort: filters.sort,
      p_limit: PAGE_SIZE + 1,
      p_offset: (filters.page - 1) * PAGE_SIZE,
    })
    .select(CARD_FIELDS);
  if (error) fail(error, "Couldn't load stories");

  const names = await topicNames();
  const rows = (data ?? []) as unknown as CardRow[];
  return { stories: rows.slice(0, PAGE_SIZE).map((r) => toCard(r, names)), hasMore: rows.length > PAGE_SIZE };
}

export type LooseHeadline = {
  id: string;
  title: string;
  url: string;
  publisher: string;
  publishedAt: string;
  language: "en" | "ur";
};

/**
 * Articles that match a search but aren't grouped into a story yet (most
 * new articles wait for the next processing run). Shown on Search, clearly
 * labelled, linking to the publisher. Same filters, minus subtopic.
 */
export async function searchUngroupedHeadlines(filters: StoryFilters, limit = 12): Promise<LooseHeadline[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("articles");

  const tsq = prefixTsquery(filters.q);
  if (!tsq && !filters.publisher && !filters.category) return [];
  if (filters.topic) return []; // Subtopics only exist on summarised stories.

  const db = createSupabasePublicClient();
  let query = db
    .from("news_articles")
    .select("id, title, url, publisher, published_at, language")
    .neq("processing_status", "processed");
  if (tsq) query = query.textSearch("search", tsq, { config: "simple" });
  if (filters.publisher) query = query.eq("publisher", filters.publisher);
  if (filters.category) query = query.eq("category_hint", filters.category);
  if (filters.geography) query = query.eq("geography", filters.geography);
  if (filters.language) query = query.eq("language", filters.language);

  const { data, error } = await query.order("published_at", { ascending: false }).limit(limit);
  if (error) {
    console.warn("[search] headlines unavailable:", error.code, error.message);
    return [];
  }
  return (data ?? []).map((r) => ({
    id: r.id as string,
    title: r.title as string,
    url: r.url as string,
    publisher: r.publisher as string,
    publishedAt: r.published_at as string,
    language: r.language as "en" | "ur",
  }));
}

/** A few headlines for the search box while typing. */
export async function suggestStories(q: string) {
  "use cache";
  cacheLife("minutes");
  cacheTag("stories");

  const db = createSupabasePublicClient();
  const { data, error } = await db
    .rpc("browse_stories", { p_query: q.slice(0, 120), p_sort: "relevant", p_limit: 5, p_offset: 0 })
    .select("id, headline");
  if (error) fail(error, "Couldn't load suggestions");
  return (data ?? []) as unknown as { id: string; headline: string }[];
}

/** One story with every source covering it, or null if it doesn't exist. */
export async function getStory(id: string): Promise<StoryDetail | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("stories");

  if (!isStoryId(id)) return null;
  const db = createSupabasePublicClient();
  const { data, error } = await db.from("stories").select(DETAIL_FIELDS).eq("id", id).maybeSingle();
  if (error) fail(error, "Couldn't load this story");
  if (!data) return null;
  return toDetail(data as unknown as DetailRow, await topicNames());
}

/** Nearby stories by meaning, for the bottom of the story page. */
export async function getRelatedStories(id: string): Promise<EditionStory[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("stories");

  if (!isStoryId(id)) return [];
  const db = createSupabasePublicClient();
  const { data, error } = await db.rpc("related_stories", { p_story_id: id, p_count: 4 }).select(CARD_FIELDS);
  if (error) {
    // Related stories are a nice-to-have: never break the story page for them.
    console.warn("[stories] related unavailable:", error.code, error.message);
    return [];
  }
  const names = await topicNames();
  return ((data ?? []) as unknown as CardRow[]).map((r) => toCard(r, names));
}

// ---------------------------------------------------------------------------
// Saved stories (per reader, RLS)
// ---------------------------------------------------------------------------

/** Which of these stories the reader has saved. */
export async function getSavedIds(db: SupabaseClient, userId: string, storyIds: string[]): Promise<Set<string>> {
  if (storyIds.length === 0) return new Set();
  const { data, error } = await db.from("saved_stories").select("story_id").eq("user_id", userId).in("story_id", storyIds);
  if (error) fail(error, "Couldn't load your saved stories");
  return new Set((data ?? []).map((r) => r.story_id as string));
}

export type SavedStory = { story: EditionStory; savedAt: string };

export async function listSavedStories(
  db: SupabaseClient,
  userId: string,
  page = 1,
): Promise<{ items: SavedStory[]; hasMore: boolean; total: number }> {
  const from = (page - 1) * PAGE_SIZE;
  const { data, error, count } = await db
    .from("saved_stories")
    .select(`saved_at, stories(${CARD_FIELDS})`, { count: "exact" })
    .eq("user_id", userId)
    .order("saved_at", { ascending: false })
    .range(from, from + PAGE_SIZE - 1);
  if (error) fail(error, "Couldn't load your saved stories");

  const names = await topicNames();
  const rows = (data ?? []) as unknown as { saved_at: string; stories: CardRow | null }[];
  const items = rows
    .filter((r): r is { saved_at: string; stories: CardRow } => Boolean(r.stories))
    .map((r) => ({ story: toCard(r.stories, names), savedAt: r.saved_at }));
  const total = count ?? items.length;
  return { items, hasMore: from + rows.length < total, total };
}
