/**
 * RSS source registry: the single place to add, remove or disable a feed.
 * Synced into `news_sources` at the start of every ingestion run.
 *
 * Each entry was checked against the live feed on 2026-11-27. To add one:
 * confirm the URL returns RSS/Atom with recent dates, then add it here.
 * To disable one, set `enabled: false` and give a `disabledReason`.
 */

export type SourceLanguage = "en" | "ur";
export type SourceGeography = "pakistan" | "global";

export type SourceConfig = {
  slug: string;
  publisher: string;
  name: string;
  homepageUrl: string;
  feedUrl: string;
  language: SourceLanguage;
  geography: SourceGeography;
  /** Interest slug this feed mostly covers; null for general news. */
  categoryHint: string | null;
  enabled: boolean;
  disabledReason?: string;
};

const DAWN = "https://www.dawn.com";
const TRIBUNE = "https://tribune.com.pk";
const BBC = "https://www.bbc.com/news";

export const SOURCES: SourceConfig[] = [
  // --- Pakistan · English -------------------------------------------------
  { slug: "dawn-pakistan", publisher: "Dawn", name: "Dawn · Pakistan", homepageUrl: DAWN, feedUrl: "https://www.dawn.com/feeds/pakistan", language: "en", geography: "pakistan", categoryHint: null, enabled: true },
  { slug: "dawn-business", publisher: "Dawn", name: "Dawn · Business", homepageUrl: DAWN, feedUrl: "https://www.dawn.com/feeds/business", language: "en", geography: "pakistan", categoryHint: "business", enabled: true },
  { slug: "dawn-world", publisher: "Dawn", name: "Dawn · World", homepageUrl: DAWN, feedUrl: "https://www.dawn.com/feeds/world", language: "en", geography: "global", categoryHint: "world-affairs", enabled: true },
  { slug: "dawn-sport", publisher: "Dawn", name: "Dawn · Sport", homepageUrl: DAWN, feedUrl: "https://www.dawn.com/feeds/sport", language: "en", geography: "pakistan", categoryHint: "sports", enabled: true },
  { slug: "dawn-tech", publisher: "Dawn", name: "Dawn · Tech", homepageUrl: DAWN, feedUrl: "https://www.dawn.com/feeds/tech", language: "en", geography: "pakistan", categoryHint: "technology", enabled: true },
  { slug: "tribune-pakistan", publisher: "The Express Tribune", name: "Express Tribune · Pakistan", homepageUrl: TRIBUNE, feedUrl: "https://tribune.com.pk/feed/pakistan", language: "en", geography: "pakistan", categoryHint: null, enabled: true },
  { slug: "tribune-business", publisher: "The Express Tribune", name: "Express Tribune · Business", homepageUrl: TRIBUNE, feedUrl: "https://tribune.com.pk/feed/business", language: "en", geography: "pakistan", categoryHint: "business", enabled: true },
  { slug: "tribune-technology", publisher: "The Express Tribune", name: "Express Tribune · Technology", homepageUrl: TRIBUNE, feedUrl: "https://tribune.com.pk/feed/technology", language: "en", geography: "pakistan", categoryHint: "technology", enabled: true },
  { slug: "tribune-sports", publisher: "The Express Tribune", name: "Express Tribune · Sports", homepageUrl: TRIBUNE, feedUrl: "https://tribune.com.pk/feed/sports", language: "en", geography: "pakistan", categoryHint: "sports", enabled: true },
  { slug: "brecorder", publisher: "Business Recorder", name: "Business Recorder · Latest", homepageUrl: "https://www.brecorder.com", feedUrl: "https://www.brecorder.com/feeds/latest-news", language: "en", geography: "pakistan", categoryHint: "business", enabled: true },
  { slug: "app-national", publisher: "Associated Press of Pakistan", name: "APP · National", homepageUrl: "https://www.app.com.pk", feedUrl: "https://www.app.com.pk/national/feed/", language: "en", geography: "pakistan", categoryHint: null, enabled: true },
  { slug: "geo-english", publisher: "Geo News", name: "Geo News · Latest", homepageUrl: "https://www.geo.tv", feedUrl: "https://www.geo.tv/rss/1/0", language: "en", geography: "pakistan", categoryHint: null, enabled: true },
  {
    slug: "thenews-top", publisher: "The News International", name: "The News · Top stories", homepageUrl: "https://www.thenews.com.pk", feedUrl: "https://www.thenews.com.pk/rss/1/1", language: "en", geography: "pakistan", categoryHint: null,
    enabled: false, disabledReason: "Feed is stale: newest item was from November 2025 when checked on 2026-11-27.",
  },

  // --- Pakistan · Urdu ----------------------------------------------------
  { slug: "jang", publisher: "Jang", name: "Jang · Latest", homepageUrl: "https://jang.com.pk", feedUrl: "https://jang.com.pk/rss/1/1", language: "ur", geography: "pakistan", categoryHint: null, enabled: true },
  { slug: "express-urdu", publisher: "Express Urdu", name: "Express Urdu · Latest", homepageUrl: "https://www.express.pk", feedUrl: "https://www.express.pk/feed/", language: "ur", geography: "pakistan", categoryHint: null, enabled: true },
  { slug: "bbc-urdu", publisher: "BBC Urdu", name: "BBC Urdu", homepageUrl: "https://www.bbc.com/urdu", feedUrl: "https://feeds.bbci.co.uk/urdu/rss.xml", language: "ur", geography: "pakistan", categoryHint: null, enabled: true },
  {
    slug: "geo-urdu", publisher: "Geo Urdu", name: "Geo Urdu", homepageUrl: "https://urdu.geo.tv", feedUrl: "https://urdu.geo.tv/rss/1/0", language: "ur", geography: "pakistan", categoryHint: null,
    enabled: false, disabledReason: "No RSS feed: the feed URL redirects to the homepage (checked 2026-11-27).",
  },

  // --- Global · English ---------------------------------------------------
  { slug: "bbc-world", publisher: "BBC News", name: "BBC · World", homepageUrl: BBC, feedUrl: "https://feeds.bbci.co.uk/news/world/rss.xml", language: "en", geography: "global", categoryHint: "world-affairs", enabled: true },
  { slug: "bbc-business", publisher: "BBC News", name: "BBC · Business", homepageUrl: BBC, feedUrl: "https://feeds.bbci.co.uk/news/business/rss.xml", language: "en", geography: "global", categoryHint: "business", enabled: true },
  { slug: "bbc-technology", publisher: "BBC News", name: "BBC · Technology", homepageUrl: BBC, feedUrl: "https://feeds.bbci.co.uk/news/technology/rss.xml", language: "en", geography: "global", categoryHint: "technology", enabled: true },
  { slug: "bbc-science", publisher: "BBC News", name: "BBC · Science & Environment", homepageUrl: BBC, feedUrl: "https://feeds.bbci.co.uk/news/science_and_environment/rss.xml", language: "en", geography: "global", categoryHint: "science", enabled: true },
  { slug: "bbc-health", publisher: "BBC News", name: "BBC · Health", homepageUrl: BBC, feedUrl: "https://feeds.bbci.co.uk/news/health/rss.xml", language: "en", geography: "global", categoryHint: "health", enabled: true },
  { slug: "npr-world", publisher: "NPR", name: "NPR · World", homepageUrl: "https://www.npr.org", feedUrl: "https://feeds.npr.org/1004/rss.xml", language: "en", geography: "global", categoryHint: "world-affairs", enabled: true },
  { slug: "techcrunch", publisher: "TechCrunch", name: "TechCrunch", homepageUrl: "https://techcrunch.com", feedUrl: "https://techcrunch.com/feed/", language: "en", geography: "global", categoryHint: "startups", enabled: true },
  { slug: "the-verge", publisher: "The Verge", name: "The Verge", homepageUrl: "https://www.theverge.com", feedUrl: "https://www.theverge.com/rss/index.xml", language: "en", geography: "global", categoryHint: "technology", enabled: true },
  { slug: "ars-technica", publisher: "Ars Technica", name: "Ars Technica", homepageUrl: "https://arstechnica.com", feedUrl: "https://feeds.arstechnica.com/arstechnica/index", language: "en", geography: "global", categoryHint: "technology", enabled: true },
  { slug: "sciencedaily", publisher: "ScienceDaily", name: "ScienceDaily · All", homepageUrl: "https://www.sciencedaily.com", feedUrl: "https://www.sciencedaily.com/rss/all.xml", language: "en", geography: "global", categoryHint: "science", enabled: true },
  {
    slug: "aljazeera", publisher: "Al Jazeera", name: "Al Jazeera · All", homepageUrl: "https://www.aljazeera.com", feedUrl: "https://www.aljazeera.com/xml/rss/all.xml", language: "en", geography: "global", categoryHint: "world-affairs",
    enabled: false, disabledReason: "Connection reset from the development network on 2026-11-27. Re-check before enabling.",
  },
  {
    slug: "guardian-world", publisher: "The Guardian", name: "The Guardian · World", homepageUrl: "https://www.theguardian.com", feedUrl: "https://www.theguardian.com/world/rss", language: "en", geography: "global", categoryHint: "world-affairs",
    enabled: false, disabledReason: "Returns 403 to automated readers. Their Open Platform API (needs a key) is the supported route.",
  },
];

export const ENABLED_SOURCES = SOURCES.filter((s) => s.enabled);
