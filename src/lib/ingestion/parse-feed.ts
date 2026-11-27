import Parser from "rss-parser";
import type { RawFeedItem } from "./normalize";

const parser: Parser<Record<string, unknown>, RawFeedItem> = new Parser({
  timeout: 10_000,
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
      ["content:encoded", "content:encoded"],
      ["description", "description"],
      ["published", "published"],
      ["updated", "updated"],
      ["summary", "summary"],
    ],
  },
});

/** Parses RSS 2.0, RSS 1.0 or Atom XML into raw items. Throws on malformed XML. */
export async function parseFeed(xml: string): Promise<RawFeedItem[]> {
  const feed = await parser.parseString(xml);
  return feed.items ?? [];
}
