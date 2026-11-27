import { describe, expect, it } from "vitest";
import {
  canonicalizeUrl,
  detectLanguage,
  extractImage,
  normalizeItem,
  parseFeedDate,
  stripHtml,
  titleFingerprint,
  truncate,
  type RawFeedItem,
} from "../normalize";
import type { SourceConfig } from "../sources";

const source: SourceConfig = {
  slug: "test-source",
  publisher: "Test Publisher",
  name: "Test",
  homepageUrl: "https://www.example.com",
  feedUrl: "https://www.example.com/feed",
  language: "en",
  geography: "pakistan",
  categoryHint: "business",
  enabled: true,
};
const NOW = new Date("2026-11-27T12:00:00Z");

describe("canonicalizeUrl", () => {
  it("removes tracking params and fragments, sorts the rest, keeps host and path", () => {
    expect(canonicalizeUrl("https://WWW.Dawn.com/news/123/?utm_source=x&b=2&fbclid=y&a=1#comments")).toBe(
      "https://www.dawn.com/news/123/?a=1&b=2",
    );
  });
  it("keeps the publisher's protocol", () => {
    expect(canonicalizeUrl("http://example.com/a")).toBe("http://example.com/a");
  });
  it("resolves relative links against the source homepage", () => {
    expect(canonicalizeUrl("/story/1", "https://tribune.com.pk")).toBe("https://tribune.com.pk/story/1");
  });
  it("rejects non-http URLs and garbage", () => {
    expect(canonicalizeUrl("javascript:alert(1)")).toBeNull();
    expect(canonicalizeUrl("mailto:a@b.c")).toBeNull();
    expect(canonicalizeUrl("")).toBeNull();
    expect(canonicalizeUrl("not a url")).toBeNull();
  });
  it("maps two tracking variants of one link to the same URL", () => {
    const a = canonicalizeUrl("https://bbc.co.uk/news/x?at_medium=RSS&at_campaign=rss");
    const b = canonicalizeUrl("https://bbc.co.uk/news/x");
    expect(a).toBe(b);
  });
});

describe("stripHtml / truncate", () => {
  it("drops tags, scripts and decodes entities", () => {
    expect(stripHtml('<p>Petrol &amp; diesel</p><script>alert(1)</script><img src="x.jpg"/> prices &#8217;cut&#x2019;')).toBe(
      "Petrol & diesel prices ’cut’",
    );
  });
  it("handles CDATA wrappers", () => {
    expect(stripHtml("<![CDATA[Hello <b>world</b>]]>")).toBe("Hello world");
  });
  it("truncates at a word boundary with an ellipsis", () => {
    const text = "one two three four five six seven eight nine ten";
    const out = truncate(text, 20);
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out.endsWith("…")).toBe(true);
    expect(out).toBe("one two three four…");
  });
});

describe("parseFeedDate", () => {
  it("parses RFC 822 with a numeric offset", () => {
    expect(parseFeedDate("Fri, 27 Nov 2026 21:11:15 +0500")?.toISOString()).toBe("2026-11-27T16:11:15.000Z");
  });
  it("parses two-digit years (Express Tribune format)", () => {
    expect(parseFeedDate("Fri, 27 Nov 26 09:49:47 +0500")?.toISOString()).toBe("2026-11-27T04:49:47.000Z");
  });
  it("parses colon offsets and CDATA (Geo format)", () => {
    expect(parseFeedDate("<![CDATA[Fri, 27 Nov 2026 22:23:00 +05:00]]>")?.toISOString()).toBe("2026-11-27T17:23:00.000Z");
  });
  it("parses GMT and ISO 8601", () => {
    expect(parseFeedDate("Fri, 27 Nov 2026 16:43:00 GMT")?.toISOString()).toBe("2026-11-27T16:43:00.000Z");
    expect(parseFeedDate("2026-11-27T16:30:00-05:00")?.toISOString()).toBe("2026-11-27T21:30:00.000Z");
  });
  it("returns null for junk", () => {
    expect(parseFeedDate("yesterday-ish")).toBeNull();
    expect(parseFeedDate("")).toBeNull();
    expect(parseFeedDate(undefined)).toBeNull();
  });
});

describe("detectLanguage", () => {
  it("detects Urdu text", () => {
    expect(detectLanguage("صدر آصف زرداری کی چوہدری شجاعت سے ملاقات", "en")).toBe("ur");
  });
  it("detects English text", () => {
    expect(detectLanguage("Petrol price reduced by Re1 per litre", "ur")).toBe("en");
  });
  it("keeps the source language for mixed or very short text", () => {
    expect(detectLanguage("PSX 2.1%", "ur")).toBe("ur");
  });
});

describe("titleFingerprint", () => {
  it("ignores case, punctuation and spacing", () => {
    expect(titleFingerprint("Petrol price CUT — by Re1!")).toBe(titleFingerprint("petrol price cut: by re1"));
  });
  it("keeps Urdu letters and drops diacritics", () => {
    expect(titleFingerprint("پیٹرول کی قیمت میں کمی۔")).toBe(titleFingerprint("پیٹرول کی قیمت میں کمی"));
    expect(titleFingerprint("قِیمت")).toBe(titleFingerprint("قیمت"));
  });
});

describe("extractImage", () => {
  it("prefers media:content", () => {
    const item: RawFeedItem = { mediaContent: [{ $: { url: "https://img.example.com/a.jpg", medium: "image" } }] };
    expect(extractImage(item, source.homepageUrl)).toBe("https://img.example.com/a.jpg");
  });
  it("falls back to an <img> inside the description (Jang / Geo format)", () => {
    const item: RawFeedItem = { description: '<img src="https://jang.com.pk/assets/x.jpg"/> text' };
    expect(extractImage(item, source.homepageUrl)).toBe("https://jang.com.pk/assets/x.jpg");
  });
  it("ignores non-image enclosures", () => {
    const item: RawFeedItem = { enclosure: { url: "https://example.com/a.mp3", type: "audio/mpeg" } };
    expect(extractImage(item, source.homepageUrl)).toBeNull();
  });
});

describe("normalizeItem", () => {
  const good: RawFeedItem = {
    title: "Petrol price reduced by Re1 per litre",
    link: "https://www.example.com/news/1?utm_source=rss",
    pubDate: "Fri, 27 Nov 2026 10:00:00 +0000",
    description: "<p>The government cut the petrol price by Re1 per litre for the next fortnight.</p>",
    creator: "Staff Reporter",
    categories: ["Business", { _: "Pakistan" }],
  };

  it("produces a clean, validated article", () => {
    const result = normalizeItem(good, source, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.article).toMatchObject({
      url: "https://www.example.com/news/1",
      title: "Petrol price reduced by Re1 per litre",
      description: "The government cut the petrol price by Re1 per litre for the next fortnight.",
      author: "Staff Reporter",
      language: "en",
      geography: "pakistan",
      categoryHint: "business",
      feedCategories: ["Business", "Pakistan"],
    });
  });

  it("rejects items without a title, link or date", () => {
    expect(normalizeItem({ ...good, title: " " }, source, NOW)).toEqual({ ok: false, reason: "missing_title" });
    expect(normalizeItem({ ...good, link: "javascript:void(0)" }, source, NOW)).toEqual({ ok: false, reason: "invalid_url" });
    expect(normalizeItem({ ...good, pubDate: undefined }, source, NOW)).toEqual({ ok: false, reason: "missing_date" });
  });

  it("rejects stale and future-dated items", () => {
    expect(normalizeItem({ ...good, pubDate: "Fri, 21 Nov 2025 06:33:00 +0500" }, source, NOW)).toEqual({ ok: false, reason: "too_old" });
    expect(normalizeItem({ ...good, pubDate: "Sun, 29 Nov 2026 10:00:00 +0000" }, source, NOW)).toEqual({ ok: false, reason: "in_future" });
  });

  it("drops a description that only repeats the title", () => {
    const result = normalizeItem({ ...good, description: "Petrol price reduced by Re1 per litre." }, source, NOW);
    expect(result.ok && result.article.description).toBeNull();
  });

  it("tags Urdu items from an English-default source as Urdu", () => {
    const result = normalizeItem(
      { ...good, title: "حکومت نے پیٹرول کی قیمت میں مزید کمی کردی", description: "اگلے تین روز کے لیے قیمت کم کر دی گئی ہے" },
      source,
      NOW,
    );
    expect(result.ok && result.article.language).toBe("ur");
  });
});
