import { SOURCES } from "@/lib/ingestion/sources";

export type Publisher = { name: string; language: "en" | "ur"; geography: "pakistan" | "global" };

/** Publishers WrapUp currently reads, one entry each (from the feed registry). */
export function listPublishers(): Publisher[] {
  const seen = new Map<string, Publisher>();
  for (const s of SOURCES) {
    if (!s.enabled || seen.has(s.publisher)) continue;
    seen.set(s.publisher, { name: s.publisher, language: s.language, geography: s.geography });
  }
  return [...seen.values()];
}
