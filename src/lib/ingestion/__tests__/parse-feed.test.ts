import { describe, expect, it } from "vitest";
import { normalizeItem } from "../normalize";
import { parseFeed } from "../parse-feed";
import type { SourceConfig } from "../sources";

// Fixtures follow the structure of real feeds checked on 2026-11-27
// (Jang/Geo-style CDATA + <img> descriptions, BBC-style media:thumbnail, Atom).
const RSS_CDATA = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
<channel><title>Fixture</title>
<item>
  <title><![CDATA[صدر کی ملاقات، سیاسی صورتحال پر تبادلہ خیال]]></title>
  <link><![CDATA[https://jang.com.pk/news/1637249]]></link>
  <pubDate><![CDATA[Fri, 27 Nov 2026 21:11:15 +0500]]></pubDate>
  <guid><![CDATA[https://jang.com.pk/news/1637249]]></guid>
  <description><![CDATA[<img src="https://jang.com.pk/assets/uploads/b_1637249.jpg"/>]]><![CDATA[صدر مملکت نے ملاقات کی اور خیریت دریافت کی۔]]></description>
</item>
</channel></rss>`;

const RSS_MEDIA = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
<channel><title>Fixture</title>
<item>
  <title>Zelensky criticises Trump-Putin friendship</title>
  <link>https://www.bbc.com/news/articles/abc?at_medium=RSS&amp;at_campaign=rss</link>
  <pubDate>Fri, 27 Nov 2026 17:19:00 GMT</pubDate>
  <description>In a BBC interview the Ukrainian president said...</description>
  <media:thumbnail width="240" height="135" url="https://ichef.bbci.co.uk/ace/standard/240/x.jpg"/>
</item>
</channel></rss>`;

const ATOM = `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
<title>Fixture</title>
<entry>
  <title>The best deals on laptops</title>
  <link rel="alternate" href="https://www.theverge.com/deals/1"/>
  <id>https://www.theverge.com/deals/1</id>
  <published>2026-11-27T11:30:00-05:00</published>
  <updated>2026-11-27T11:45:00-05:00</updated>
  <summary type="html">&lt;p&gt;Discounts on popular models.&lt;/p&gt;</summary>
</entry>
</feed>`;

const NOW = new Date("2026-11-27T22:00:00Z");
const base = { slug: "fixture", name: "Fixture", feedUrl: "https://x/feed", categoryHint: null, enabled: true } as const;

describe("parseFeed + normalizeItem on real-world feed shapes", () => {
  it("handles CDATA titles, CDATA dates and images inside the description (Urdu)", async () => {
    const [item] = await parseFeed(RSS_CDATA);
    const source: SourceConfig = { ...base, publisher: "Jang", homepageUrl: "https://jang.com.pk", language: "ur", geography: "pakistan" };
    const result = normalizeItem(item, source, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.article.url).toBe("https://jang.com.pk/news/1637249");
    expect(result.article.imageUrl).toBe("https://jang.com.pk/assets/uploads/b_1637249.jpg");
    expect(result.article.language).toBe("ur");
    expect(result.article.publishedAt.toISOString()).toBe("2026-11-27T16:11:15.000Z");
    expect(result.article.description).toBe("صدر مملکت نے ملاقات کی اور خیریت دریافت کی۔");
  });

  it("handles media:thumbnail and strips BBC tracking params", async () => {
    const [item] = await parseFeed(RSS_MEDIA);
    const source: SourceConfig = { ...base, publisher: "BBC News", homepageUrl: "https://www.bbc.com/news", language: "en", geography: "global" };
    const result = normalizeItem(item, source, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.article.url).toBe("https://www.bbc.com/news/articles/abc");
    expect(result.article.imageUrl).toBe("https://ichef.bbci.co.uk/ace/standard/240/x.jpg");
  });

  it("handles Atom entries", async () => {
    const [item] = await parseFeed(ATOM);
    const source: SourceConfig = { ...base, publisher: "The Verge", homepageUrl: "https://www.theverge.com", language: "en", geography: "global" };
    const result = normalizeItem(item, source, NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.article.url).toBe("https://www.theverge.com/deals/1");
    expect(result.article.publishedAt.toISOString()).toBe("2026-11-27T16:30:00.000Z");
    expect(result.article.description).toBe("Discounts on popular models.");
  });

  it("throws on malformed XML so the run can record the source as failed", async () => {
    await expect(parseFeed("<rss><channel><item><title>broken")).rejects.toThrow();
  });
});
