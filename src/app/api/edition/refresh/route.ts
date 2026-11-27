import { NextResponse } from "next/server";
import { getCurrentUser, SetupError } from "@/lib/auth/dal";
import { getTodayEdition } from "@/lib/editions/service";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * POST /api/edition/refresh
 * Rebuilds today's edition from the latest stories. Rate-limited (short
 * cool-down and a daily cap); makes no AI calls.
 */
export async function POST() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
  if (!user.onboardingCompleted) {
    return NextResponse.json({ ok: false, error: "Finish onboarding first" }, { status: 409 });
  }
  try {
    const result = await getTodayEdition(await createSupabaseServerClient(), user.id, "refresh");
    if (!result.ok) {
      return NextResponse.json({ ok: false, error: result.message, retryAt: result.retryAt }, { status: 429 });
    }
    return NextResponse.json({ ok: true, edition: result.edition });
  } catch (error) {
    const message = error instanceof SetupError ? error.message : "Couldn't refresh your edition";
    console.error("[edition] refresh failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
