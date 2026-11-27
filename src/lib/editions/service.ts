import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SetupError } from "@/lib/auth/dal";
import { planEdition, readingMinutes, type CandidateStory, type EditionPlan, type PickedStory } from "@/lib/personalization/rank";
import { getInterestCatalog, loadPreferences } from "@/lib/preferences/queries";
import type { UserPreferences } from "@/lib/preferences/types";

/**
 * Daily editions: built from already-processed stories (no AI calls), saved
 * once per reader per local day, and reused until their preferences change
 * or they refresh. Works with the reader's own client (RLS) or the admin
 * client for scheduled generation.
 */

export const EDITIONS_MISSING =
  "The editions tables don't exist yet. Run supabase/migrations/20261127000005_editions.sql in the Supabase SQL Editor.";

const CANDIDATE_WINDOW_H = 48;
/** Refresh limits: a short cool-down and a daily cap. */
export const REFRESH_COOLDOWN_MS = 2 * 60 * 1000;
const MAX_REFRESHES_PER_DAY = 20;

export type EditionSource = { publisher: string; url: string; language: "en" | "ur"; title: string };

export type EditionStory = {
  id: string;
  headline: string;
  /** Original Urdu headline from an Urdu source, when there is one (attributed). */
  headlineUr: string | null;
  headlineUrSource: string | null;
  summaryEn: string | null;
  summaryUr: string | null;
  whatHappened: string[];
  whyItMatters: string | null;
  keyTakeaways: string[];
  unknowns: string[];
  reportedClaims: { claim: string; attributed_to: string }[];
  category: string | null;
  categoryName: string | null;
  geography: "pakistan" | "global";
  importance: number | null;
  processed: boolean;
  imageUrl: string | null;
  lastPublishedAt: string;
  sources: EditionSource[];
  reasons: string[];
};

export type EditionSection = { key: string; kind: "topic" | "place"; title: string; stories: EditionStory[] };

export type EditionView = {
  id: string;
  date: string;
  generatedAt: string;
  language: "en" | "ur";
  readingDepth: UserPreferences["readingDepth"];
  readingMinutes: number;
  storyCount: number;
  sourceCount: number;
  lead: EditionStory | null;
  briefing: EditionStory[];
  sections: EditionSection[];
  mustKnow: EditionStory[];
  /** When the reader may refresh again (ISO), or null if they can now. */
  refreshAvailableAt: string | null;
};

export type EditionResult =
  | { ok: true; edition: EditionView; reused: boolean }
  | { ok: false; reason: "too_soon" | "limit" | "not_found"; message: string; retryAt?: string };

function isMissingTable(code?: string) {
  return code === "PGRST205" || code === "42P01" || code === "PGRST202";
}

function fail(error: { code?: string; message: string }, what: string): never {
  if (isMissingTable(error.code)) throw new SetupError(EDITIONS_MISSING);
  throw new Error(`${what}: ${error.message}`);
}

/** The reader's local calendar date, e.g. "2026-11-28". */
export function editionDate(timezone: string, now = new Date()) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  }
}

/** Changes whenever anything that affects the edition's content changes. */
export function preferencesHash(p: UserPreferences) {
  const key = JSON.stringify({
    interests: [...p.interests].sort(),
    coverage: p.coverage,
    region: p.region,
    language: p.language,
    readingDepth: p.readingDepth,
  });
  return createHash("sha256").update(key).digest("hex").slice(0, 32);
}

type StoryRow = {
  id: string;
  headline: string;
  summary_en: string | null;
  summary_ur: string | null;
  what_happened: string[];
  why_it_matters: string | null;
  key_takeaways: string[];
  unknowns: string[];
  reported_claims: { claim: string; attributed_to: string }[];
  category: string | null;
  geography: "pakistan" | "global";
  importance: number | null;
  status: string;
  lead_image_url: string | null;
  last_published_at: string;
  story_sources: { news_articles: EditionSource | null }[];
};

const STORY_FIELDS =
  "id, headline, summary_en, summary_ur, what_happened, why_it_matters, key_takeaways, unknowns, reported_claims, category, geography, importance, status, lead_image_url, last_published_at, story_sources(news_articles(publisher, url, language, title))";

async function catalogNames() {
  const catalog = await getInterestCatalog();
  return {
    topics: Object.fromEntries(catalog.map((t) => [t.slug, t.name])),
    subtopics: Object.fromEntries(catalog.flatMap((t) => t.subtopics.map((s) => [s.slug, s.name]))),
  };
}

function toEditionStory(row: StoryRow, reasons: string[], topicNames: Record<string, string>): EditionStory {
  const sources = row.story_sources.map((s) => s.news_articles).filter((s): s is EditionSource => Boolean(s));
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
    categoryName: row.category ? (topicNames[row.category] ?? null) : null,
    geography: row.geography,
    importance: row.importance,
    processed: row.status === "processed",
    imageUrl: row.lead_image_url,
    lastPublishedAt: row.last_published_at,
    sources,
    reasons,
  };
}

type EditionRow = {
  id: string;
  edition_date: string;
  generated_at: string;
  language: "en" | "ur";
  reading_depth: UserPreferences["readingDepth"];
  reading_minutes: number;
  story_count: number;
  source_count: number;
  preferences_hash: string;
  refresh_count: number;
};

async function loadView(db: SupabaseClient, edition: EditionRow): Promise<EditionView> {
  const { data: links, error } = await db
    .from("edition_stories")
    .select("story_id, section, section_key, position, reasons")
    .eq("edition_id", edition.id)
    .order("position");
  if (error) fail(error, "Couldn't load your edition");

  const ids = (links ?? []).map((l) => l.story_id as string);
  const rows = new Map<string, StoryRow>();
  if (ids.length) {
    const { data, error: storiesError } = await db.from("stories").select(STORY_FIELDS).in("id", ids);
    if (storiesError) fail(storiesError, "Couldn't load your stories");
    for (const r of (data ?? []) as unknown as StoryRow[]) rows.set(r.id, r);
  }
  const names = await catalogNames();

  const view: EditionView = {
    id: edition.id,
    date: edition.edition_date,
    generatedAt: edition.generated_at,
    language: edition.language,
    readingDepth: edition.reading_depth,
    readingMinutes: edition.reading_minutes,
    storyCount: edition.story_count,
    sourceCount: edition.source_count,
    lead: null,
    briefing: [],
    sections: [],
    mustKnow: [],
    refreshAvailableAt: null,
  };
  const cooldownEnds = Date.parse(edition.generated_at) + REFRESH_COOLDOWN_MS;
  if (cooldownEnds > Date.now()) view.refreshAvailableAt = new Date(cooldownEnds).toISOString();

  for (const link of links ?? []) {
    const row = rows.get(link.story_id as string);
    if (!row) continue; // Story was removed since the edition was built.
    const story = toEditionStory(row, (link.reasons as string[]) ?? [], names.topics);
    const key = link.section_key as string | null;
    switch (link.section) {
      case "lead":
        view.lead = story;
        break;
      case "briefing":
        view.briefing.push(story);
        break;
      case "must_know":
        view.mustKnow.push(story);
        break;
      default: {
        const kind = link.section as "topic" | "place";
        let section = view.sections.find((s) => s.key === key && s.kind === kind);
        if (!section) {
          const title =
            kind === "topic"
              ? `Your ${names.topics[key ?? ""] ?? key} briefing`
              : key === "pakistan"
                ? "Pakistan Today"
                : key === "global"
                  ? "Global Developments"
                  : "More from your sources";
          section = { key: key ?? kind, kind, title, stories: [] };
          view.sections.push(section);
        }
        section.stories.push(story);
      }
    }
  }
  return view;
}

function planRows(plan: EditionPlan) {
  const rows: { story_id: string; section: string; section_key: string | null; position: number; score: number; reasons: string[] }[] = [];
  const add = (p: PickedStory, section: string, key: string | null) =>
    rows.push({ story_id: p.story.id, section, section_key: key, position: rows.length, score: Number(p.score.toFixed(4)), reasons: p.reasons });
  if (plan.lead) add(plan.lead, "lead", null);
  plan.briefing.forEach((p) => add(p, "briefing", null));
  plan.sections.forEach((s) => s.stories.forEach((p) => add(p, s.kind, s.key)));
  plan.mustKnow.forEach((p) => add(p, "must_know", null));
  return rows;
}

async function buildAndSave(
  db: SupabaseClient,
  userId: string,
  prefs: UserPreferences,
  date: string,
  hash: string,
  trigger: "on_demand" | "scheduled" | "refresh",
  previousRefreshes: number,
) {
  const topics = await getInterestCatalog();
  const topicSlugs = new Set(topics.map((t) => t.slug));
  const reader = {
    topics: prefs.interests.filter((s) => topicSlugs.has(s)),
    subtopics: prefs.interests.filter((s) => !topicSlugs.has(s)),
    coverage: prefs.coverage,
    region: prefs.region,
    readingDepth: prefs.readingDepth,
  };

  const since = new Date(Date.now() - CANDIDATE_WINDOW_H * 3_600_000).toISOString();
  const { data: candidates, error } = await db.rpc("edition_candidates", { p_since: since, p_interest_slugs: prefs.interests, p_limit: 150 });
  if (error) fail(error, "Couldn't load stories for your edition");

  type CandidateRow = {
    id: string;
    headline: string;
    category: string | null;
    topics: string[] | null;
    geography: "pakistan" | "global";
    importance: number | null;
    source_count: number;
    lead_image_url: string | null;
    last_published_at: string;
    status: string;
    summary_en: string | null;
    interest_similarity: number | null;
  };
  const rows = (candidates ?? []) as CandidateRow[];

  // Publisher lists for diversity and "reported by N outlets".
  const publishers = new Map<string, string[]>();
  for (let i = 0; i < rows.length; i += 100) {
    const { data: links } = await db
      .from("story_sources")
      .select("story_id, news_articles(publisher)")
      .in("story_id", rows.slice(i, i + 100).map((r) => r.id));
    for (const l of links ?? []) {
      const pub = (l.news_articles as unknown as { publisher: string } | null)?.publisher;
      if (!pub) continue;
      const list = publishers.get(l.story_id as string) ?? [];
      if (!list.includes(pub)) list.push(pub);
      publishers.set(l.story_id as string, list);
    }
  }

  const stories: CandidateStory[] = rows.map((r) => ({
    id: r.id,
    category: r.category,
    topics: r.topics ?? [],
    geography: r.geography,
    importance: r.importance,
    sourceCount: r.source_count,
    publishers: publishers.get(r.id) ?? [],
    lastPublishedAt: new Date(r.last_published_at),
    interestSimilarity: r.interest_similarity,
    processed: r.status === "processed",
    hasImage: Boolean(r.lead_image_url),
    text: `${r.headline} ${r.summary_en ?? ""}`,
  }));

  const plan = planEdition(stories, reader, await catalogNames(), new Date());
  const links = planRows(plan);
  const included = links.map((l) => l.story_id);
  const sourceCount = new Set(included.flatMap((id) => publishers.get(id) ?? [])).size;

  const { data: edition, error: upsertError } = await db
    .from("editions")
    .upsert(
      {
        user_id: userId,
        edition_date: date,
        preferences_hash: hash,
        language: prefs.language,
        reading_depth: prefs.readingDepth,
        story_count: included.length,
        source_count: sourceCount,
        reading_minutes: readingMinutes(included.length, prefs.readingDepth),
        trigger,
        generated_at: new Date().toISOString(),
        refresh_count: trigger === "refresh" ? previousRefreshes + 1 : previousRefreshes,
      },
      { onConflict: "user_id,edition_date" },
    )
    .select("id, edition_date, generated_at, language, reading_depth, reading_minutes, story_count, source_count, preferences_hash, refresh_count")
    .single();
  if (upsertError) fail(upsertError, "Couldn't save your edition");

  const { error: clearError } = await db.from("edition_stories").delete().eq("edition_id", edition.id);
  if (clearError) fail(clearError, "Couldn't update your edition");
  if (links.length) {
    const { error: insertError } = await db.from("edition_stories").insert(links.map((l) => ({ ...l, edition_id: edition.id })));
    if (insertError) fail(insertError, "Couldn't save your edition's stories");
  }
  return edition as EditionRow;
}

/**
 * Today's edition for a reader.
 *   view:      reuse today's edition unless preferences changed
 *   refresh:   rebuild now (cool-down + daily cap)
 *   scheduled: build only if there isn't one for today yet
 */
export async function getTodayEdition(
  db: SupabaseClient,
  userId: string,
  mode: "view" | "refresh" | "scheduled" = "view",
): Promise<EditionResult> {
  const prefs = await loadPreferences(db, userId);
  const date = editionDate(prefs.timezone);
  const hash = preferencesHash(prefs);

  const { data: existing, error } = await db
    .from("editions")
    .select("id, edition_date, generated_at, language, reading_depth, reading_minutes, story_count, source_count, preferences_hash, refresh_count")
    .eq("user_id", userId)
    .eq("edition_date", date)
    .maybeSingle();
  if (error) fail(error, "Couldn't load your edition");
  const current = existing as EditionRow | null;

  if (current && mode === "refresh") {
    const cooldownEnds = Date.parse(current.generated_at) + REFRESH_COOLDOWN_MS;
    if (cooldownEnds > Date.now()) {
      return { ok: false, reason: "too_soon", message: "Your edition was just updated.", retryAt: new Date(cooldownEnds).toISOString() };
    }
    if (current.refresh_count >= MAX_REFRESHES_PER_DAY) {
      return { ok: false, reason: "limit", message: "You've refreshed today's edition the maximum number of times." };
    }
  }

  const reuse = current && current.preferences_hash === hash && mode !== "refresh";
  if (reuse) return { ok: true, edition: await loadView(db, current), reused: true };

  const trigger = mode === "refresh" ? "refresh" : mode === "scheduled" ? "scheduled" : "on_demand";
  const saved = await buildAndSave(db, userId, prefs, date, hash, trigger, current?.refresh_count ?? 0);
  return { ok: true, edition: await loadView(db, saved), reused: false };
}
