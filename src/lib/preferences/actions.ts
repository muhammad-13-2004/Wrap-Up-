"use server";

import { LIMITS, limitKey, rateLimit } from "@/lib/http/rate-limit";
import type { SupabaseClient } from "@supabase/supabase-js";
import { HOME_FOR_USER } from "@/lib/auth/routes";
import { getSupabaseEnv, SUPABASE_NOT_CONFIGURED } from "@/lib/supabase/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  coverageStepSchema,
  onboardingStepSchema,
  preferencesFormSchema,
} from "@/lib/validation/preferences";
import { getInterestCatalog } from "./queries";
import type { PreferenceResult } from "./types";

/**
 * Preference and onboarding server actions. Every write goes through RLS as
 * the signed-in user; inputs are re-validated here.
 */

const NOT_SIGNED_IN = "Your session has ended. Log in again to continue.";
const SAVE_FAILED = "We couldn't save that. Check your connection and try again.";

async function signedInClient(): Promise<
  { ok: false; error: string } | { ok: true; supabase: SupabaseClient; userId: string }
> {
  if (!getSupabaseEnv()) return { ok: false, error: SUPABASE_NOT_CONFIGURED };
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: NOT_SIGNED_IN };
  return { ok: true, supabase, userId: user.id };
}

/**
 * Keeps only real interests, and only subtopics whose parent topic is also
 * selected, so a user can't follow "cricket" without "sports".
 */
async function cleanInterests(slugs: string[]) {
  const catalog = await getInterestCatalog();
  const topics = new Set(catalog.map((t) => t.slug));
  const parentOf = new Map<string, string>();
  for (const t of catalog) for (const s of t.subtopics) parentOf.set(s.slug, t.slug);

  const chosenTopics = slugs.filter((s) => topics.has(s));
  const chosenSet = new Set(chosenTopics);
  const chosenSubs = slugs.filter((s) => {
    const parent = parentOf.get(s);
    return parent !== undefined && chosenSet.has(parent);
  });
  return { topics: chosenTopics, all: [...chosenTopics, ...chosenSubs] };
}

async function saveInterests(supabase: SupabaseClient, slugs: string[]) {
  const { error } = await supabase.rpc("set_my_interests", { p_slugs: slugs });
  return error;
}

async function upsertPreferences(supabase: SupabaseClient, userId: string, fields: Record<string, unknown>) {
  const { error } = await supabase
    .from("user_preferences")
    .upsert({ user_id: userId, ...fields }, { onConflict: "user_id" });
  return error;
}

/** Saves one onboarding step and moves the saved position forward. */
export async function saveOnboardingStep(input: unknown): Promise<PreferenceResult> {
  const session = await signedInClient();
  if (!session.ok) return { ok: false, error: session.error };
  const { supabase, userId } = session;

  const parsed = onboardingStepSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your choices." };
  const data = parsed.data;
  const nextStep = data.step + 1;

  let error = null;
  switch (data.step) {
    case 1:
      error = await upsertPreferences(supabase, userId, { onboarding_step: nextStep });
      break;
    case 2: {
      const { topics, all } = await cleanInterests(data.interests);
      if (topics.length === 0) return { ok: false, error: "Pick at least one interest." };
      error = (await saveInterests(supabase, all)) ?? (await upsertPreferences(supabase, userId, { onboarding_step: nextStep }));
      break;
    }
    case 3: {
      const check = coverageStepSchema.safeParse({ coverage: data.coverage, region: data.region });
      if (!check.success) return { ok: false, error: "Choose a place from the list." };
      error = await upsertPreferences(supabase, userId, {
        coverage: data.coverage,
        region: data.region,
        onboarding_step: nextStep,
      });
      break;
    }
    case 4:
      error = await upsertPreferences(supabase, userId, { language: data.language, onboarding_step: nextStep });
      break;
    case 5:
      error = await upsertPreferences(supabase, userId, {
        reading_depth: data.readingDepth,
        edition_time: data.editionTime,
        timezone: data.timezone,
        onboarding_step: nextStep,
      });
      break;
  }

  if (error) {
    console.error("[onboarding] save failed", { step: data.step, code: error.code, message: error.message });
    return { ok: false, error: SAVE_FAILED };
  }
  return { ok: true, nextStep };
}

/** Remembers which step the user is on (used by the Back button). */
export async function setOnboardingPosition(step: unknown): Promise<PreferenceResult> {
  const session = await signedInClient();
  if (!session.ok) return { ok: false, error: session.error };
  const n = Number(step);
  if (!Number.isInteger(n) || n < 1 || n > 6) return { ok: false, error: "Unknown step." };
  const error = await upsertPreferences(session.supabase, session.userId, { onboarding_step: n });
  return error ? { ok: false, error: SAVE_FAILED } : { ok: true, nextStep: n };
}

/** Final step: checks everything is saved, then marks onboarding complete. */
export async function completeOnboarding(): Promise<PreferenceResult> {
  const session = await signedInClient();
  if (!session.ok) return { ok: false, error: session.error };
  const { supabase, userId } = session;

  const [{ data: prefs }, { count }] = await Promise.all([
    supabase.from("user_preferences").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("user_interests").select("interest_slug", { count: "exact", head: true }).eq("user_id", userId),
  ]);
  if (!prefs) return { ok: false, error: "Some of your choices weren't saved. Go back a step and continue again." };
  if (!count) return { ok: false, error: "Pick at least one interest before creating your WrapUp." };

  const { error } = await supabase.from("profiles").update({ onboarding_completed: true }).eq("id", userId);
  if (error) {
    console.error("[onboarding] complete failed", { code: error.code, message: error.message });
    return { ok: false, error: SAVE_FAILED };
  }
  return { ok: true, redirectTo: HOME_FOR_USER };
}

/** Saves the whole /preferences form. */
export async function updatePreferences(input: unknown): Promise<PreferenceResult> {
  const session = await signedInClient();
  if (!session.ok) return { ok: false, error: session.error };
  const { supabase, userId } = session;
  const limit = await rateLimit(LIMITS.preferences, limitKey(LIMITS.preferences, userId));
  if (!limit.ok) return { ok: false, error: limit.message };

  const parsed = preferencesFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Please check your choices." };
  const v = parsed.data;

  const { topics, all } = await cleanInterests(v.interests);
  if (topics.length === 0) return { ok: false, error: "Pick at least one interest." };

  const errors = await Promise.all([
    saveInterests(supabase, all),
    upsertPreferences(supabase, userId, {
      coverage: v.coverage,
      region: v.region,
      language: v.language,
      reading_depth: v.readingDepth,
      edition_time: v.editionTime,
      timezone: v.timezone,
    }),
    supabase.from("profiles").update({ full_name: v.fullName }).eq("id", userId).then((r) => r.error),
  ]);
  const failed = errors.find(Boolean);
  if (failed) {
    console.error("[preferences] save failed", { code: failed.code, message: failed.message });
    return { ok: false, error: SAVE_FAILED };
  }
  return { ok: true };
}
