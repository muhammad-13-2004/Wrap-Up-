import { describe, expect, it } from "vitest";
import { filterHref, hasAnyFilter, isStoryId, parseFilters, prefixTsquery } from "../filters";

describe("parseFilters", () => {
  it("reads valid filters", () => {
    const f = parseFilters({ q: "  petrol   price ", category: "sports", topic: "cricket", where: "pakistan", lang: "ur", publisher: "Dawn", sort: "relevant", page: "3" });
    expect(f).toEqual({ q: "petrol price", category: "sports", topic: "cricket", geography: "pakistan", language: "ur", publisher: "Dawn", sort: "relevant", page: 3 });
  });

  it("drops malformed values instead of failing", () => {
    const f = parseFilters({ category: "Sports; drop table", where: "mars", lang: "fr", sort: "random", page: "-2" });
    expect(f).toMatchObject({ category: null, geography: null, language: null, sort: "latest", page: 1 });
  });

  it("uses the first value when a param repeats, and caps page and query length", () => {
    const f = parseFilters({ where: ["global", "pakistan"], page: "9999", q: "x".repeat(500) });
    expect(f.geography).toBe("global");
    expect(f.page).toBe(40);
    expect(f.q).toHaveLength(120);
  });

  it("honours a page-specific default sort", () => {
    expect(parseFilters({}, { sort: "relevant" }).sort).toBe("relevant");
  });
});

describe("filterHref", () => {
  const base = parseFilters({ category: "sports", topic: "cricket", where: "pakistan", page: "2" });

  it("resets to page 1 when a filter changes", () => {
    expect(filterHref("/discover", base, { language: "en" })).toBe("/discover?category=sports&topic=cricket&where=pakistan&lang=en");
  });

  it("drops the topic when the category changes", () => {
    expect(filterHref("/discover", base, { category: "business" })).toBe("/discover?category=business&where=pakistan");
  });

  it("keeps the page when only the page changes, and omits the default sort", () => {
    expect(filterHref("/discover", base, { page: 3 })).toBe("/discover?category=sports&topic=cricket&where=pakistan&page=3");
    const search = parseFilters({ q: "budget" }, { sort: "relevant" });
    expect(filterHref("/search", search, {}, { sort: "relevant" })).toBe("/search?q=budget");
    expect(filterHref("/search", search, { sort: "latest" }, { sort: "relevant" })).toBe("/search?q=budget&sort=latest");
  });

  it("encodes text safely", () => {
    const f = parseFilters({ q: "بجٹ & tax", publisher: "The Express Tribune" });
    const url = new URL(filterHref("/search", f), "http://x");
    expect(url.searchParams.get("q")).toBe("بجٹ & tax");
    expect(url.searchParams.get("publisher")).toBe("The Express Tribune");
  });
});

describe("helpers", () => {
  it("hasAnyFilter ignores sort and page", () => {
    expect(hasAnyFilter(parseFilters({ sort: "relevant", page: "2" }))).toBe(false);
    expect(hasAnyFilter(parseFilters({ lang: "ur" }))).toBe(true);
  });

  it("isStoryId accepts only UUIDs", () => {
    expect(isStoryId("0b5c1f2e-3d4a-4b6c-8d9e-0f1a2b3c4d5e")).toBe(true);
    expect(isStoryId("../etc/passwd")).toBe(false);
    expect(isStoryId("123")).toBe(false);
  });
});

describe("prefixTsquery", () => {
  it("turns words into prefix matches and strips operators", () => {
    expect(prefixTsquery("Petrol  PRI")).toBe("petrol:* & pri:*");
    expect(prefixTsquery("a&b | (c)!")).toBe("ab:* & c:*");
    expect(prefixTsquery("بجٹ، ٹیکس")).toBe("بجٹ:* & ٹیکس:*");
    expect(prefixTsquery("&|!:* \\")).toBeNull();
    expect(prefixTsquery("a\\b")).toBe("ab:*");
    expect(prefixTsquery(null)).toBeNull();
  });
});
