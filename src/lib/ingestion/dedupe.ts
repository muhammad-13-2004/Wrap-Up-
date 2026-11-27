import type { NormalizedArticle } from "./normalize";

/** Window in which the same publisher posting the same title counts as a repost. */
export const REPOST_WINDOW_MS = 48 * 60 * 60 * 1000;

/**
 * Removes duplicates inside one batch from one source:
 * same canonical URL, or same title fingerprint within the repost window.
 * Keeps the earliest-published copy.
 */
export function dedupeBatch(articles: NormalizedArticle[]): { unique: NormalizedArticle[]; duplicates: number } {
  const sorted = [...articles].sort((a, b) => a.publishedAt.getTime() - b.publishedAt.getTime());
  const seenUrls = new Set<string>();
  const seenTitles = new Map<string, number>();
  const unique: NormalizedArticle[] = [];
  let duplicates = 0;

  for (const article of sorted) {
    const titleSeenAt = seenTitles.get(article.titleFingerprint);
    const isRepost = titleSeenAt !== undefined && article.publishedAt.getTime() - titleSeenAt <= REPOST_WINDOW_MS;
    if (seenUrls.has(article.url) || isRepost) {
      duplicates++;
      continue;
    }
    seenUrls.add(article.url);
    seenTitles.set(article.titleFingerprint, article.publishedAt.getTime());
    unique.push(article);
  }
  return { unique, duplicates };
}

/**
 * Drops articles already stored: by URL (any source), or by the same source's
 * title fingerprint within the repost window.
 */
export function filterAgainstExisting(
  articles: NormalizedArticle[],
  existing: { urls: Set<string>; recentFingerprints: Map<string, number> },
): { fresh: NormalizedArticle[]; duplicates: number } {
  const fresh: NormalizedArticle[] = [];
  let duplicates = 0;
  for (const article of articles) {
    const storedAt = existing.recentFingerprints.get(article.titleFingerprint);
    const repost = storedAt !== undefined && Math.abs(article.publishedAt.getTime() - storedAt) <= REPOST_WINDOW_MS;
    if (existing.urls.has(article.url) || repost) duplicates++;
    else fresh.push(article);
  }
  return { fresh, duplicates };
}
