import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createSupabasePublicClient } from "@/lib/supabase/public";

export type Headline = {
  id: string;
  title: string;
  description: string | null;
  url: string;
  publisher: string;
  publishedAt: string;
  imageUrl: string | null;
  language: "en" | "ur";
  geography: "pakistan" | "global";
};

type Row = {
  id: string;
  title: string;
  description: string | null;
  url: string;
  publisher: string;
  published_at: string;
  image_url: string | null;
  language: "en" | "ur";
  geography: "pakistan" | "global";
};

const toHeadline = (r: Row): Headline => ({
  id: r.id,
  title: r.title,
  description: r.description,
  url: r.url,
  publisher: r.publisher,
  publishedAt: r.published_at,
  imageUrl: r.image_url,
  language: r.language,
  geography: r.geography,
});

/**
 * Picks a varied front page from the newest articles: at most two per
 * publisher, a lead with an image, a few Urdu headlines, nothing older than
 * the newest ingestion window. Pure, so it's easy to reason about.
 */
export function pickFrontPage(rows: Headline[], { english = 9, urdu = 3 } = {}) {
  const perPublisher = new Map<string, number>();
  const take = (h: Headline) => {
    const n = perPublisher.get(h.publisher) ?? 0;
    if (n >= 2) return false;
    perPublisher.set(h.publisher, n + 1);
    return true;
  };

  const en = rows.filter((r) => r.language === "en");
  const lead = en.find((r) => r.imageUrl && r.geography === "pakistan") ?? en.find((r) => r.imageUrl) ?? en[0] ?? null;
  if (lead) take(lead);

  const rest = en.filter((r) => r.id !== lead?.id && take(r)).slice(0, english - 1);
  const ur = rows.filter((r) => r.language === "ur" && take(r)).slice(0, urdu);
  return { lead, rest, urdu: ur };
}

export type StorySource = { publisher: string; url: string; language: "en" | "ur" };

export type StoryCard = {
  id: string;
  headline: string;
  summaryEn: string | null;
  summaryUr: string | null;
  category: string | null;
  geography: "pakistan" | "global";
  importance: number | null;
  sourceCount: number;
  publisherCount: number;
  imageUrl: string | null;
  lastPublishedAt: string;
  sources: StorySource[];
};

type StoryRow = {
  id: string;
  headline: string;
  summary_en: string | null;
  summary_ur: string | null;
  category: string | null;
  geography: "pakistan" | "global";
  importance: number | null;
  source_count: number;
  publisher_count: number;
  lead_image_url: string | null;
  last_published_at: string;
  story_sources: { news_articles: StorySource | null }[];
};

/**
 * Latest AI-summarised stories (last 48h), most important first. Public data,
 * cached and refreshed after processing runs (tag "stories").
 * Returns [] until stories exist, so the page can fall back to headlines.
 */
export async function getFrontPageStories(limit = 9): Promise<StoryCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("stories");

  if (!getSupabaseEnv()) return [];
  const supabase = createSupabasePublicClient();
  const since = new Date(Date.now() - 48 * 3_600_000).toISOString();
  const { data, error } = await supabase
    .from("stories")
    .select(
      "id, headline, summary_en, summary_ur, category, geography, importance, source_count, publisher_count, lead_image_url, last_published_at, story_sources(news_articles(publisher, url, language))",
    )
    .eq("status", "processed")
    .gte("last_published_at", since)
    .order("importance", { ascending: false, nullsFirst: false })
    .order("last_published_at", { ascending: false })
    .limit(limit);

  if (error) {
    console.warn("[news] stories unavailable:", error.code, error.message);
    return [];
  }
  return ((data ?? []) as unknown as StoryRow[]).map((r) => ({
    id: r.id,
    headline: r.headline,
    summaryEn: r.summary_en,
    summaryUr: r.summary_ur,
    category: r.category,
    geography: r.geography,
    importance: r.importance,
    sourceCount: r.source_count,
    publisherCount: r.publisher_count,
    imageUrl: r.lead_image_url,
    lastPublishedAt: r.last_published_at,
    sources: r.story_sources.map((s) => s.news_articles).filter((s): s is StorySource => Boolean(s)),
  }));
}

/**
 * Latest public headlines for the landing page. Cached for a few minutes and
 * refreshed when an ingestion run inserts new articles (tag "articles").
 * Returns [] when news isn't set up yet, so the page can say so honestly.
 */
export async function getLatestHeadlines(): Promise<Headline[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("articles");

  if (!getSupabaseEnv()) return [];
  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("news_articles")
    .select("id, title, description, url, publisher, published_at, image_url, language, geography")
    .order("published_at", { ascending: false })
    .limit(80);

  if (error) {
    console.warn("[news] headlines unavailable:", error.code, error.message);
    return [];
  }
  return ((data ?? []) as Row[]).map(toHeadline);
}
