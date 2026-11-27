import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { connection } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SetupError } from "@/lib/auth/dal";
import { createSupabasePublicClient } from "@/lib/supabase/public";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { DEFAULT_PREFERENCES, type InterestNode, type UserPreferences } from "./types";

export const PREFERENCES_MISSING =
  "The preferences tables don't exist yet. Run supabase/migrations/20261127000002_preferences.sql in the Supabase SQL Editor.";

function isMissingTable(code: string | undefined) {
  return code === "PGRST205" || code === "42P01" || code === "PGRST202";
}

type InterestRow = {
  slug: string;
  parent_slug: string | null;
  name: string;
  name_ur: string | null;
  description: string | null;
  sort_order: number;
};

/**
 * The interests catalogue, grouped into topics with their subtopics.
 * Public data, cached across requests and users.
 */
export async function getInterestCatalog(): Promise<InterestNode[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("interests");

  const supabase = createSupabasePublicClient();
  const { data, error } = await supabase
    .from("interests")
    .select("slug, parent_slug, name, name_ur, description, sort_order")
    .eq("is_active", true)
    .order("sort_order");

  if (error) {
    if (isMissingTable(error.code)) throw new SetupError(PREFERENCES_MISSING);
    throw new Error(`Couldn't load interests: ${error.message}`);
  }

  const rows = (data ?? []) as InterestRow[];
  const topics: InterestNode[] = rows
    .filter((r) => r.parent_slug === null)
    .map((r) => ({ slug: r.slug, name: r.name, nameUr: r.name_ur, description: r.description, subtopics: [] }));
  const bySlug = new Map(topics.map((t) => [t.slug, t]));
  for (const row of rows) {
    if (row.parent_slug) bySlug.get(row.parent_slug)?.subtopics.push({ slug: row.slug, name: row.name });
  }
  return topics;
}

/** The signed-in user's saved preferences, or defaults when none are saved yet. */
export async function getUserPreferences(userId: string): Promise<UserPreferences> {
  await connection(); // request-time only (supabase-js reads the clock)
  return loadPreferences(await createSupabaseServerClient(), userId);
}

/**
 * Same as getUserPreferences, with an explicit client: the signed-in user's
 * client (RLS) or, for scheduled jobs, the server's admin client.
 */
export async function loadPreferences(supabase: SupabaseClient, userId: string): Promise<UserPreferences> {
  const [prefs, interests] = await Promise.all([
    supabase
      .from("user_preferences")
      .select("coverage, region, language, reading_depth, edition_time, timezone, onboarding_step")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase.from("user_interests").select("interest_slug").eq("user_id", userId),
  ]);

  for (const result of [prefs, interests]) {
    if (result.error) {
      if (isMissingTable(result.error.code)) throw new SetupError(PREFERENCES_MISSING);
      throw new Error(`Couldn't load your preferences: ${result.error.message}`);
    }
  }

  const row = prefs.data;
  return {
    ...DEFAULT_PREFERENCES,
    ...(row && {
      coverage: row.coverage,
      region: row.region,
      language: row.language,
      readingDepth: row.reading_depth,
      editionTime: String(row.edition_time).slice(0, 5),
      timezone: row.timezone,
      onboardingStep: row.onboarding_step,
    }),
    interests: (interests.data ?? []).map((r) => r.interest_slug as string),
  };
}
