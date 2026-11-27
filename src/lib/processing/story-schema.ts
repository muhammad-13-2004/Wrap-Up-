import { z } from "zod";

/**
 * Two layers:
 *  1. `buildStoryOutputSchema`: what the model must return. Simple enough
 *     for strict JSON-schema decoding (all fields required, nulls instead of
 *     optional, no length keywords).
 *  2. `finalizeStory`: our own stricter checks and clean-up. Any source ID
 *     the model invents is dropped, and with no valid sources the output is
 *     rejected.
 */

export function buildStoryOutputSchema(categorySlugs: [string, ...string[]]) {
  return z.object({
    headline: z.string(),
    summary_en: z.string(),
    summary_ur: z.string(),
    what_happened: z.array(z.string()),
    why_it_matters: z.string(),
    key_takeaways: z.array(z.string()),
    // null when no reader interest fits (e.g. accidents, crime): better than a forced wrong label.
    category: z.enum(categorySlugs).nullable(),
    topics: z.array(z.string()),
    geography: z.enum(["pakistan", "global"]),
    importance: z.number().int(),
    reported_claims: z.array(z.object({ claim: z.string(), attributed_to: z.string() })),
    unknowns: z.array(z.string()),
    source_ids: z.array(z.string()),
  });
}

export type StoryOutput = z.infer<ReturnType<typeof buildStoryOutputSchema>>;

export type FinalStory = {
  headline: string;
  summaryEn: string;
  summaryUr: string | null;
  whatHappened: string[];
  whyItMatters: string;
  keyTakeaways: string[];
  category: string | null;
  topics: string[];
  geography: "pakistan" | "global";
  importance: number;
  reportedClaims: { claim: string; attributedTo: string }[];
  unknowns: string[];
  sourceIds: string[];
};

const clean = (s: string, max: number) => {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…` : t;
};
const list = (items: string[], maxItems: number, maxLen: number) =>
  items.map((s) => clean(s, maxLen)).filter((s) => s.length > 2).slice(0, maxItems);

const URDU_SCRIPT = /[؀-ۿ]/g;

export type FinalizeResult = { ok: true; story: FinalStory } | { ok: false; problems: string[] };

export function finalizeStory(
  raw: StoryOutput,
  ctx: {
    allowedSourceIds: string[];
    /** Subtopic slug → its parent category slug. */
    topicParents: Record<string, string>;
  },
): FinalizeResult {
  const problems: string[] = [];
  const allowed = new Set(ctx.allowedSourceIds);
  const sourceIds = Array.from(new Set(raw.source_ids.map((s) => s.trim()))).filter((id) => allowed.has(id));
  if (sourceIds.length === 0) problems.push("source_ids must list at least one of the provided article IDs");

  const headline = clean(raw.headline, 160);
  if (headline.length < 8) problems.push("headline is missing or too short");
  const summaryEn = clean(raw.summary_en, 500);
  if (summaryEn.length < 40) problems.push("summary_en is missing or too short");
  const whatHappened = list(raw.what_happened, 5, 280);
  if (whatHappened.length === 0) problems.push("what_happened needs at least one point");
  const whyItMatters = clean(raw.why_it_matters, 400);
  if (whyItMatters.length < 20) problems.push("why_it_matters is missing or too short");

  // Urdu summary must actually be in Urdu script; otherwise keep none rather than a wrong one.
  const urCandidate = clean(raw.summary_ur, 600);
  const urduChars = urCandidate.match(URDU_SCRIPT)?.length ?? 0;
  const summaryUr = urduChars >= Math.min(20, urCandidate.length * 0.5) && urCandidate.length >= 20 ? urCandidate : null;

  // Only subtopics of the chosen category: stops labels like "AI policy" on a
  // defence-pact story. Cross-category relevance is handled by embeddings.
  const topics = raw.category
    ? Array.from(new Set(raw.topics.map((t) => t.trim().toLowerCase())))
        .filter((t) => ctx.topicParents[t] === raw.category)
        .slice(0, 4)
    : [];

  if (problems.length) return { ok: false, problems };
  return {
    ok: true,
    story: {
      headline,
      summaryEn,
      summaryUr,
      whatHappened,
      whyItMatters,
      keyTakeaways: list(raw.key_takeaways, 4, 220),
      category: raw.category,
      topics,
      geography: raw.geography,
      importance: Math.min(5, Math.max(1, Math.round(raw.importance) || 3)),
      reportedClaims: raw.reported_claims
        .map((c) => ({ claim: clean(c.claim, 280), attributedTo: clean(c.attributed_to, 120) }))
        .filter((c) => c.claim.length > 5 && c.attributedTo.length > 1)
        .slice(0, 5),
      unknowns: list(raw.unknowns, 4, 220),
      sourceIds,
    },
  };
}

export const sameEventSchema = z.object({
  same_event: z.boolean(),
  reason: z.string(),
});
