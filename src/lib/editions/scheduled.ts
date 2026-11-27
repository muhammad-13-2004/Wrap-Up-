import "server-only";
import { createSupabaseAdminClient, SECRET_KEY_MISSING } from "@/lib/supabase/admin";
import { editionDate, getTodayEdition } from "./service";

/**
 * Prepares editions for readers whose chosen edition time has arrived in
 * their own timezone. Meant to be called hourly by a scheduler
 * (GET /api/editions/scheduled). Makes no AI calls.
 */

const MAX_PER_RUN = 200;

/** Minutes since local midnight in a timezone. */
export function localMinutes(timezone: string, now = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
    const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    return h * 60 + m;
  } catch {
    return null;
  }
}

/** True when local time is within [editionTime, editionTime + window). */
export function isDue(editionTime: string, timezone: string, now = new Date(), windowMinutes = 60) {
  const local = localMinutes(timezone, now);
  if (local === null) return false;
  const [h, m] = editionTime.slice(0, 5).split(":").map(Number);
  const target = h * 60 + m;
  const diff = (local - target + 1440) % 1440;
  return diff < windowMinutes;
}

export async function runScheduledEditions() {
  const db = createSupabaseAdminClient();
  if (!db) return { ok: false as const, error: SECRET_KEY_MISSING };

  const [{ data: profiles, error: pErr }, { data: prefs, error: prErr }] = await Promise.all([
    db.from("profiles").select("id").eq("onboarding_completed", true),
    db.from("user_preferences").select("user_id, edition_time, timezone"),
  ]);
  if (pErr || prErr) return { ok: false as const, error: (pErr ?? prErr)!.message };

  const onboarded = new Set((profiles ?? []).map((p) => p.id as string));
  const now = new Date();
  const due = (prefs ?? [])
    .filter((p) => onboarded.has(p.user_id as string) && isDue(String(p.edition_time), p.timezone as string, now))
    .slice(0, MAX_PER_RUN);

  let built = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (const p of due) {
    const { data: existing } = await db
      .from("editions")
      .select("id")
      .eq("user_id", p.user_id)
      .eq("edition_date", editionDate(p.timezone as string, now))
      .maybeSingle();
    if (existing) {
      skipped++;
      continue;
    }
    try {
      const result = await getTodayEdition(db, p.user_id as string, "scheduled");
      if (result.ok) built++;
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  console.info("[editions] scheduled", JSON.stringify({ due: due.length, built, skipped, errors: errors.length }));
  return { ok: true as const, due: due.length, built, skipped, errors };
}
