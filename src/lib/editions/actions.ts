"use server";

import { getCurrentUser } from "@/lib/auth/dal";
import { LIMITS, limitKey, rateLimit } from "@/lib/http/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getTodayEdition } from "./service";

export type RefreshResult = { ok: true } | { ok: false; error: string; retryAt?: string };

/** Rebuilds today's edition for the signed-in reader (no AI calls; rate-limited). */
export async function refreshEdition(): Promise<RefreshResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Your session has ended. Log in again to continue." };
  if (!user.onboardingCompleted) return { ok: false, error: "Finish setting up your newspaper first." };
  const limit = await rateLimit(LIMITS.editionRefresh, limitKey(LIMITS.editionRefresh, user.id));
  if (!limit.ok) return { ok: false, error: limit.message };

  try {
    const result = await getTodayEdition(await createSupabaseServerClient(), user.id, "refresh");
    if (!result.ok) return { ok: false, error: result.message, retryAt: result.retryAt };
    return { ok: true };
  } catch (error) {
    console.error("[edition] refresh failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "We couldn't refresh your edition. Please try again shortly." };
  }
}
