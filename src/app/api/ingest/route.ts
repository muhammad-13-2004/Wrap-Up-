import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { runIngestion } from "@/lib/ingestion/run";

/**
 * Protected ingestion endpoint.
 *   POST /api/ingest  (manual / scripts)
 *   GET  /api/ingest  (schedulers such as Vercel Cron or Supabase pg_cron)
 * Both require: Authorization: Bearer <CRON_SECRET>
 */

export const maxDuration = 60;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret || secret.length < 24) return false;
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function handle(request: NextRequest, trigger: "cron" | "manual") {
  if (!process.env.CRON_SECRET) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET isn't configured on the server." }, { status: 503 });
  }
  if (!authorized(request)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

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
