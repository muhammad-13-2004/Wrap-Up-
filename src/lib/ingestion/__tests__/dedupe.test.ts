import { describe, expect, it } from "vitest";
import { dedupeBatch, filterAgainstExisting } from "../dedupe";
import { titleFingerprint, type NormalizedArticle } from "../normalize";

function article(url: string, title: string, iso: string): NormalizedArticle {
  return {
    url,
    guid: null,
    title,
    description: null,
    imageUrl: null,
    author: null,
    feedCategories: [],
    language: "en",
    geography: "pakistan",
    categoryHint: null,
    publishedAt: new Date(iso),
    titleFingerprint: titleFingerprint(title),
  };
}

describe("dedupeBatch", () => {
  it("drops exact URL duplicates", () => {
    const { unique, duplicates } = dedupeBatch([
      article("https://a.com/1", "Story one", "2026-11-27T10:00:00Z"),
      article("https://a.com/1", "Story one (updated)", "2026-11-27T11:00:00Z"),
    ]);
    expect(unique).toHaveLength(1);
    expect(duplicates).toBe(1);
  });

  it("drops a repost of the same title under a new URL within 48h, keeping the earliest", () => {
    const { unique, duplicates } = dedupeBatch([
      article("https://a.com/2", "Petrol price cut by Re1", "2026-11-27T12:00:00Z"),
      article("https://a.com/1", "Petrol price cut by Re1!", "2026-11-27T08:00:00Z"),
    ]);
    expect(duplicates).toBe(1);
    expect(unique.map((a) => a.url)).toEqual(["https://a.com/1"]);
  });

  it("keeps the same title when it's more than 48h apart (e.g. a recurring column)", () => {
    const { unique } = dedupeBatch([
      article("https://a.com/1", "Weekly markets wrap", "2026-11-20T08:00:00Z"),
      article("https://a.com/2", "Weekly markets wrap", "2026-11-27T08:00:00Z"),
    ]);
    expect(unique).toHaveLength(2);
  });

  it("keeps different stories", () => {
    const { unique, duplicates } = dedupeBatch([
      article("https://a.com/1", "Petrol price cut", "2026-11-27T08:00:00Z"),
      article("https://a.com/2", "Diesel price unchanged", "2026-11-27T08:00:00Z"),
    ]);
    expect(unique).toHaveLength(2);
    expect(duplicates).toBe(0);
  });
});

describe("filterAgainstExisting", () => {
  it("drops articles whose URL or recent title is already stored", () => {
    const stored = article("https://a.com/old", "Budget passed in assembly", "2026-11-27T06:00:00Z");
    const { fresh, duplicates } = filterAgainstExisting(
      [
        article("https://a.com/1", "Already stored by URL", "2026-11-27T09:00:00Z"),
        article("https://a.com/new", "Budget passed in Assembly", "2026-11-27T09:00:00Z"),
        article("https://a.com/3", "A genuinely new story", "2026-11-27T09:00:00Z"),
      ],
      {
        urls: new Set(["https://a.com/1"]),
        recentFingerprints: new Map([[stored.titleFingerprint, stored.publishedAt.getTime()]]),
      },
    );
    expect(fresh.map((a) => a.url)).toEqual(["https://a.com/3"]);
    expect(duplicates).toBe(2);
  });
});
