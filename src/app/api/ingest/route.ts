import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { rejectUnlessCron } from "@/lib/http/cron-auth";
import { runIngestion } from "@/lib/ingestion/run";

/**
 * Protected ingestion endpoint.
 *   POST /api/ingest  (manual / scripts)
 *   GET  /api/ingest  (schedulers such as Vercel Cron or Supabase pg_cron)
 * Both require: Authorization: Bearer <CRON_SECRET>
 */

export const maxDuration = 60;

async function handle(request: NextRequest, trigger: "cron" | "manual") {
  const rejected = rejectUnlessCron(request);
  if (rejected) return rejected;

  const summary = await runIngestion(trigger);
  if (!summary.ok) {
    const status = summary.reason === "not_configured" ? 503 : summary.reason === "error" ? 500 : 429;
    return NextResponse.json({ ok: false, reason: summary.reason, error: summary.message }, { status });
  }

  if (summary.inserted > 0) revalidateTag("articles", "max");
  return NextResponse.json(summary, { status: summary.status === "failed" ? 502 : 200 });
}

export function POST(request: NextRequest) {
  return handle(request, "manual");
}

export function GET(request: NextRequest) {
  return handle(request, "cron");
}
