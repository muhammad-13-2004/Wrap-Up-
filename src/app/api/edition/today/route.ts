import { NextResponse } from "next/server";
import { getCurrentUser, SetupError } from "@/lib/auth/dal";
import { getTodayEdition } from "@/lib/editions/service";
import { LIMITS, limitKey, rateLimit } from "@/lib/http/rate-limit";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * GET /api/edition/today
 * Returns the signed-in reader's edition for their local day, building and
 * saving it if needed (reused until preferences change). No AI calls.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ ok: false, error: "Not signed in" }, { status: 401 });
  if (!user.onboardingCompleted) {
    return NextResponse.json({ ok: false, error: "Finish onboarding first" }, { status: 409 });
  }
  const limit = await rateLimit(LIMITS.editionApi, limitKey(LIMITS.editionApi, user.id));
  if (!limit.ok) {
    return NextResponse.json({ ok: false, error: limit.message }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }
  try {
    const result = await getTodayEdition(await createSupabaseServerClient(), user.id, "view");
    if (!result.ok) return NextResponse.json({ ok: false, error: result.message }, { status: 404 });
    return NextResponse.json({ ok: true, reused: result.reused, edition: result.edition });
  } catch (error) {
    const message = error instanceof SetupError ? error.message : "Couldn't load your edition";
    console.error("[edition] today failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
