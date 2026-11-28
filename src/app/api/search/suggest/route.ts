import { NextResponse, type NextRequest } from "next/server";
import { SetupError } from "@/lib/auth/dal";
import { clientIp, LIMITS, limitKey, rateLimit } from "@/lib/http/rate-limit";
import { suggestStories } from "@/lib/stories/queries";

/** Headline suggestions for the search box: GET /api/search/suggest?q=petrol */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  if (q.length < 2) return NextResponse.json({ stories: [] });
  const limit = await rateLimit(LIMITS.suggest, limitKey(LIMITS.suggest, await clientIp()));
  if (!limit.ok) {
    return NextResponse.json({ stories: [], error: limit.message }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  }

  try {
    const stories = await suggestStories(q);
    return NextResponse.json({ stories }, { headers: { "Cache-Control": "private, max-age=30" } });
  } catch (error) {
    const message = error instanceof SetupError ? error.message : "Suggestions are unavailable right now.";
    console.warn("[search] suggest failed", error instanceof Error ? error.message : error);
    return NextResponse.json({ stories: [], error: message }, { status: 503 });
  }
}
