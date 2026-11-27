import { revalidateTag } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { rejectUnlessCron } from "@/lib/http/cron-auth";
import { runProcessing } from "@/lib/processing/run";

/**
 * Protected AI processing endpoint (embed → cluster → summarise).
 *   POST /api/process  body: { articleLimit?, sources?: string[], maxSummaries? }
 *   GET  /api/process  scheduler default (small batch)
 * Both require: Authorization: Bearer <CRON_SECRET>. Spending is capped by
 * AI_MAX_CALLS_PER_RUN and AI_MAX_CALLS_PER_DAY.
 */

export const maxDuration = 60;

const bodySchema = z
  .object({
    articleLimit: z.number().int().min(1).max(100).optional(),
    sources: z.array(z.string().regex(/^[a-z0-9-]{2,60}$/)).max(30).optional(),
    storyIds: z.array(z.uuid()).max(20).optional(),
    maxSummaries: z.number().int().min(0).max(50).optional(),
  })
  .strict();

async function handle(request: NextRequest, trigger: "cron" | "manual", options: z.infer<typeof bodySchema>) {
  const rejected = rejectUnlessCron(request);
  if (rejected) return rejected;

  const summary = await runProcessing({
    trigger,
    articleLimit: options.articleLimit,
    sourceSlugs: options.sources,
    maxSummaries: options.maxSummaries,
    storyIds: options.storyIds,
  });
  if (!summary.ok) {
    const status = summary.reason === "not_configured" ? 503 : summary.reason === "already_running" ? 429 : 500;
    return NextResponse.json({ ok: false, reason: summary.reason, error: summary.message }, { status });
  }
  if (summary.storiesCreated + summary.storiesJoined + summary.summaries.done > 0) revalidateTag("stories", "max");
  return NextResponse.json(summary);
}

export async function POST(request: NextRequest) {
  const raw = await request.json().catch(() => ({}));
  const parsed = bodySchema.safeParse(raw ?? {});
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: `Invalid body: ${parsed.error.issues[0]?.message}` }, { status: 400 });
  }
  return handle(request, "manual", parsed.data);
}

export function GET(request: NextRequest) {
  return handle(request, "cron", { articleLimit: 40, maxSummaries: 10 });
}
