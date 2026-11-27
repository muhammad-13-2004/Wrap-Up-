/**
 * Edition ranking. Pure, deterministic and explainable: every score breaks
 * down into normalised components and every pick carries human-readable
 * reasons. No AI calls happen here.
 *
 *   score = 0.40 interest + 0.20 geography + 0.20 freshness
 *         + 0.10 importance + 0.10 diversity          (all components 0..1)
 */

export const WEIGHTS = { interest: 0.4, geography: 0.2, freshness: 0.2, importance: 0.1, diversity: 0.1 } as const;

/** Stories per edition by reading depth. */
export const EDITION_SIZE = { quick: 8, balanced: 12, in_depth: 16 } as const;

/** Freshness halves every 12 hours. */
const FRESHNESS_HALF_LIFE_H = 12;
/** bge-m3 similarity range mapped onto 0..1 for "semantically close to an interest". */
const SEMANTIC_FLOOR = 0.38;
const SEMANTIC_CEIL = 0.62;
/** A purely semantic match counts for at most this much (labels are trusted more). */
const SEMANTIC_MAX = 0.7;
/** Minimum interest score for the main paper (and for showing a "why" reason). */
const RELEVANCE_THRESHOLD = 0.35;
/** Below this many interest matches, the edition is topped up with regional top stories. */
const MIN_EDITION = 3;
/** Unsummarised stories are shown, but summarised ones are preferred. */
const UNPROCESSED_FACTOR = 0.85;

export type Reader = {
  /** Top-level interest slugs the reader follows. */
  topics: string[];
  /** Subtopic slugs the reader follows. */
  subtopics: string[];
  coverage: "pakistan" | "global" | "both";
  region: string | null;
  readingDepth: keyof typeof EDITION_SIZE;
};

export type CandidateStory = {
  id: string;
  category: string | null;
  topics: string[];
  geography: "pakistan" | "global";
  importance: number | null;
  sourceCount: number;
  publishers: string[];
  lastPublishedAt: Date;
  /** Max cosine similarity to the reader's interests (bge-m3), if known. */
  interestSimilarity: number | null;
  processed: boolean;
  hasImage: boolean;
  /** Headline + summary, used for the region/city match. */
  text: string;
};

export type Names = { topics: Record<string, string>; subtopics: Record<string, string> };

export type Components = { interest: number; geography: number; freshness: number; importance: number; diversity: number };

export type ScoredStory = {
  story: CandidateStory;
  base: Omit<Components, "diversity">;
  reasons: string[];
  matchedTopic: string | null;
};

export type PickedStory = ScoredStory & { components: Components; score: number };

export type EditionPlan = {
  lead: PickedStory | null;
  briefing: PickedStory[];
  sections: { key: string; kind: "topic" | "place"; title: string; stories: PickedStory[] }[];
  mustKnow: PickedStory[];
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function interestComponent(s: CandidateStory, r: Reader, names: Names) {
  const subtopic = s.topics.find((t) => r.subtopics.includes(t));
  if (subtopic) return { value: 1, reason: `You follow ${names.subtopics[subtopic] ?? subtopic}`, topic: s.category };
  if (s.category && r.topics.includes(s.category)) {
    return { value: 0.85, reason: `You follow ${names.topics[s.category] ?? s.category}`, topic: s.category };
  }
  if (s.interestSimilarity !== null) {
    const semantic = clamp01((s.interestSimilarity - SEMANTIC_FLOOR) / (SEMANTIC_CEIL - SEMANTIC_FLOOR)) * SEMANTIC_MAX;
    if (semantic >= RELEVANCE_THRESHOLD) return { value: semantic, reason: "Close to topics you follow", topic: null };
    return { value: semantic, reason: null, topic: null };
  }
  return { value: 0, reason: null, topic: null };
}

export function geographyComponent(s: CandidateStory, r: Reader) {
  if (r.region && s.text.toLowerCase().includes(r.region.toLowerCase())) {
    return { value: 1, reason: `About ${r.region}` };
  }
  if (r.coverage === "both") return { value: 1, reason: null };
  if (r.coverage === s.geography) return { value: 1, reason: s.geography === "pakistan" ? "Pakistan news" : "Global news" };
  return { value: r.coverage === "pakistan" ? 0.25 : 0.35, reason: null };
}

export function freshnessComponent(s: CandidateStory, now: Date) {
  const ageH = Math.max(0, (now.getTime() - s.lastPublishedAt.getTime()) / 3_600_000);
  return Math.pow(0.5, ageH / FRESHNESS_HALF_LIFE_H);
}

export function importanceComponent(s: CandidateStory) {
  if (s.importance === null) return 0.3;
  return clamp01((s.importance - 1) / 4);
}

export function scoreStory(s: CandidateStory, r: Reader, names: Names, now: Date): ScoredStory {
  const interest = interestComponent(s, r, names);
  const geography = geographyComponent(s, r);
  const reasons = [interest.reason, geography.reason, s.publishers.length > 1 ? `Reported by ${s.publishers.length} outlets` : null].filter(
    (x): x is string => Boolean(x),
  );
  return {
    story: s,
    base: {
      interest: interest.value,
      geography: geography.value,
      freshness: freshnessComponent(s, now),
      importance: importanceComponent(s),
    },
    reasons,
    matchedTopic: interest.topic,
  };
}

/** Diversity drops as more picked stories share this story's category or lead publisher. */
export function diversityComponent(s: CandidateStory, picked: PickedStory[]) {
  const sameCategory = s.category ? picked.filter((p) => p.story.category === s.category).length : 0;
  const lead = s.publishers[0];
  const samePublisher = lead ? picked.filter((p) => p.story.publishers[0] === lead).length : 0;
  return clamp01(1 - 0.34 * sameCategory - 0.2 * samePublisher);
}

export function totalScore(base: ScoredStory["base"], diversity: number, processed: boolean) {
  const raw =
    WEIGHTS.interest * base.interest +
    WEIGHTS.geography * base.geography +
    WEIGHTS.freshness * base.freshness +
    WEIGHTS.importance * base.importance +
    WEIGHTS.diversity * diversity;
  return raw * (processed ? 1 : UNPROCESSED_FACTOR);
}

/** Greedy selection: each round re-scores diversity against what's already picked. */
export function pickStories(scored: ScoredStory[], count: number): PickedStory[] {
  const picked: PickedStory[] = [];
  const pool = [...scored];
  while (picked.length < count && pool.length > 0) {
    let bestIndex = 0;
    let best: PickedStory | null = null;
    pool.forEach((s, i) => {
      const diversity = diversityComponent(s.story, picked);
      const score = totalScore(s.base, diversity, s.story.processed);
      if (!best || score > best.score) {
        best = { ...s, components: { ...s.base, diversity }, score };
        bestIndex = i;
      }
    });
    picked.push(best!);
    pool.splice(bestIndex, 1);
  }
  return picked;
}

/**
 * Builds the edition plan: lead, briefing, a section per followed interest,
 * place sections for anything left, and a small Must Know box for major
 * stories outside the reader's interests.
 */
export function planEdition(candidates: CandidateStory[], reader: Reader, names: Names, now: Date): EditionPlan {
  const size = EDITION_SIZE[reader.readingDepth];
  const scored = candidates.map((c) => scoreStory(c, reader, names, now));
  // The paper is built from the reader's interests. Big stories outside them
  // go to Must Know, so they can't take over the edition.
  // Same cut-off as the "Close to topics you follow" reason, so every pick can say why.
  const relevant = scored.filter((s) => s.base.interest >= RELEVANCE_THRESHOLD);
  const picks = pickStories(relevant, size);

  // Thin day for this reader: top up with the most important stories from
  // their part of the world so the paper isn't nearly empty.
  if (picks.length < MIN_EDITION) {
    const pickedSoFar = new Set(picks.map((p) => p.story.id));
    const topUp = scored
      .filter((s) => !pickedSoFar.has(s.story.id) && s.base.geography === 1 && s.base.importance >= 0.5)
      .map((s) => ({ ...s, reasons: [...s.reasons, "Top story in your part of the world"] }));
    picks.push(...pickStories(topUp, MIN_EDITION - picks.length));
  }

  // Lead: the best of the top three that has an image, else simply the best.
  const leadIndex = Math.max(0, picks.slice(0, 3).findIndex((p) => p.story.hasImage));
  const lead = picks[leadIndex] ?? null;
  const rest = picks.filter((_, i) => i !== leadIndex);
  const briefing = rest.slice(0, 4);
  const remaining = rest.slice(4);

  const sections: EditionPlan["sections"] = [];
  const placed = new Set<string>();
  for (const topic of reader.topics) {
    const stories = remaining.filter((p) => p.story.category === topic && !placed.has(p.story.id)).slice(0, 3);
    if (stories.length === 0) continue;
    stories.forEach((p) => placed.add(p.story.id));
    sections.push({ key: topic, kind: "topic", title: `Your ${names.topics[topic] ?? topic} briefing`, stories });
  }
  // Region sections only for AI-labelled stories: a feed's region is too weak a
  // signal (a Pakistani sports feed carries England v Australia).
  for (const place of ["pakistan", "global"] as const) {
    const stories = remaining.filter((p) => p.story.processed && p.story.geography === place && !placed.has(p.story.id));
    if (stories.length === 0) continue;
    stories.forEach((p) => placed.add(p.story.id));
    sections.push({ key: place, kind: "place", title: place === "pakistan" ? "Pakistan Today" : "Global Developments", stories });
  }
  const unplaced = remaining.filter((p) => !placed.has(p.story.id));
  if (unplaced.length) {
    sections.push({ key: "more", kind: "place", title: "More from your sources", stories: unplaced });
  }

  // Must Know: big or widely reported stories the reader would otherwise miss. Kept small.
  const pickedIds = new Set(picks.map((p) => p.story.id));
  const mustKnow = scored
    .filter((s) => !pickedIds.has(s.story.id) && s.story.processed && ((s.story.importance ?? 0) >= 4 || s.story.sourceCount >= 3))
    .sort((a, b) => b.base.importance - a.base.importance || b.story.sourceCount - a.story.sourceCount || b.base.freshness - a.base.freshness)
    .slice(0, 3)
    .map((s) => ({
      ...s,
      components: { ...s.base, diversity: 1 },
      score: totalScore(s.base, 1, true),
      reasons: [...s.reasons, (s.story.importance ?? 0) >= 4 ? "Major story today" : "Widely reported today"],
    }));

  return { lead, briefing, sections, mustKnow };
}

/** Rough reading time: words per story by depth, at 200 words a minute. */
export function readingMinutes(storyCount: number, depth: Reader["readingDepth"]) {
  const words = { quick: 45, balanced: 100, in_depth: 220 }[depth];
  return Math.max(1, Math.round((storyCount * words) / 200));
}
