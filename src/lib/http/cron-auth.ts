import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Bearer-token check for job endpoints (/api/ingest, /api/process).
 * Returns a response to send back when the request isn't allowed, else null.
 */
export function rejectUnlessCron(request: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET?.trim().replace(/^"|"$/g, "");
  if (!secret || secret.length < 24) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET isn't configured on the server." }, { status: 503 });
  }
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
