"use server";

import { getCurrentUser } from "@/lib/auth/dal";
import { LIMITS, limitKey, rateLimit } from "@/lib/http/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isStoryId } from "./filters";

export type SaveResult = { ok: true; saved: boolean } | { ok: false; error: string; signedOut?: boolean };

/** Saves or un-saves a story for the signed-in reader. Idempotent either way. */
export async function setStorySaved(storyId: string, saved: boolean): Promise<SaveResult> {
  if (typeof storyId !== "string" || !isStoryId(storyId) || typeof saved !== "boolean") {
    return { ok: false, error: "That story couldn't be found." };
  }
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Log in to save stories.", signedOut: true };
  const limit = await rateLimit(LIMITS.save, limitKey(LIMITS.save, user.id));
  if (!limit.ok) return { ok: false, error: limit.message };

  const db = await createSupabaseServerClient();
  const { error } = saved
    ? await db.from("saved_stories").upsert({ user_id: user.id, story_id: storyId }, { onConflict: "user_id,story_id", ignoreDuplicates: true })
    : await db.from("saved_stories").delete().eq("user_id", user.id).eq("story_id", storyId);

  if (error) {
    console.error("[saved] update failed", error.code, error.message);
    if (error.code === "23503") return { ok: false, error: "That story is no longer available." };
    if (error.code === "PGRST205" || error.code === "42P01") {
      return { ok: false, error: "Saving isn't set up yet (migration 0006 hasn't been run)." };
    }
    return { ok: false, error: "We couldn't update your saved stories. Please try again." };
  }
  return { ok: true, saved };
}
