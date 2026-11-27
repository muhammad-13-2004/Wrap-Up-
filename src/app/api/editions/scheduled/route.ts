import { NextResponse, type NextRequest } from "next/server";
import { rejectUnlessCron } from "@/lib/http/cron-auth";
import { runScheduledEditions } from "@/lib/editions/scheduled";

/**
 * GET /api/editions/scheduled  (call hourly from a scheduler)
 * Builds today's edition for every reader whose edition time has arrived in
 * their timezone and who doesn't have one yet. Requires
 * Authorization: Bearer <CRON_SECRET>. No AI calls.
 */

export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const rejected = rejectUnlessCron(request);
  if (rejected) return rejected;
  const result = await runScheduledEditions();
  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
