/**
 * Story clustering decision. Pure: given the nearest existing stories for a
 * new article, decide whether it joins one, needs an LLM check, or starts a
 * new story. Similarity alone never merges articles that are far apart in
 * time, and the ambiguous middle band goes to an LLM "same event?" check.
 */

export const CLUSTER_RULES = {
  /** At or above this cosine similarity (and close in time) the article joins. */
  join: 0.82,
  /** Between `consider` and `join`, an LLM decides. Below it, a new story. */
  consider: 0.7,
  /**
   * English↔Urdu pairs about the same event score lower with bge-m3 (0.64 and
   * 0.81 observed on real petrol-price reports), so for a candidate story with
   * no article in the new article's language the LLM check starts lower.
   * They're never auto-joined on similarity alone below `join`.
   */
  considerCrossLanguage: 0.6,
  /** Auto-join only when the article is within this many hours of the story. */
  autoJoinHours: 48,
  /** Candidates further apart than this are never the same event. */
  maxGapHours: 72,
} as const;

export type Candidate = {
  id: string;
  similarity: number;
  headline: string;
  lastPublishedAt: Date;
  /** Languages of the story's articles, when known. */
  languages?: string[];
};

export type ClusterDecision =
  | { action: "join"; storyId: string; similarity: number }
  | { action: "verify"; candidate: Candidate }
  | { action: "new"; bestSimilarity: number | null };

export function decideCluster(
  candidates: Candidate[],
  publishedAt: Date,
  articleLanguage?: string,
  rules: typeof CLUSTER_RULES = CLUSTER_RULES,
): ClusterDecision {
  const hoursApart = (c: Candidate) => Math.abs(publishedAt.getTime() - c.lastPublishedAt.getTime()) / 3_600_000;
  const inWindow = candidates
    .filter((c) => Number.isFinite(c.similarity) && hoursApart(c) <= rules.maxGapHours)
    .sort((a, b) => b.similarity - a.similarity);

  const best = inWindow[0];
  if (!best) return { action: "new", bestSimilarity: null };
  if (best.similarity >= rules.join && hoursApart(best) <= rules.autoJoinHours) {
    return { action: "join", storyId: best.id, similarity: best.similarity };
  }
  if (best.similarity >= rules.consider) return { action: "verify", candidate: best };

  // Cross-language: look for the best candidate in the other language(s).
  if (articleLanguage) {
    const crossLanguage = inWindow.find(
      (c) => c.languages && c.languages.length > 0 && !c.languages.includes(articleLanguage) && c.similarity >= rules.considerCrossLanguage,
    );
    if (crossLanguage) return { action: "verify", candidate: crossLanguage };
  }
  return { action: "new", bestSimilarity: best.similarity };
}
