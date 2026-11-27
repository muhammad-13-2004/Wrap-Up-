import { z } from "zod";
import type { SourceConfig, SourceLanguage } from "./sources";

/**
 * Pure normalisation helpers. No network, no database: everything here is
 * unit-tested in src/lib/ingestion/__tests__.
 */

/** Tracking parameters stripped from article URLs. */
const TRACKING_PARAMS = [
  /^utm_/i,
  /^fbclid$/i,
  /^gclid$/i,
  /^mc_(cid|eid)$/i,
  /^ref$/i,
  /^ref_src$/i,
  /^cmpid$/i,
  /^at_(medium|campaign|link_id|link_type|ptr_name|bbc_team)$/i,
  /^ocid$/i,
  /^igshid$/i,
];

/**
 * Canonical form of an article URL so the same story always maps to one row.
 * Only changes that can't break the link: lowercase host, no fragment, no
 * credentials, no default port, no tracking params, remaining params sorted.
 * The publisher's protocol, host and path are kept as published.
 * Returns null for anything that isn't an http(s) URL.
 */
export function canonicalizeUrl(raw: string | null | undefined, base?: string): string | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.trim(), base);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  url.hostname = url.hostname.toLowerCase();
  url.hash = "";
  url.username = "";
  url.password = "";

  const kept = [...url.searchParams.entries()]
    .filter(([key]) => !TRACKING_PARAMS.some((re) => re.test(key)))
    .sort(([a], [b]) => a.localeCompare(b));
  url.search = "";
  for (const [k, v] of kept) url.searchParams.append(k, v);

  return url.toString();
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  hellip: "…",
  pound: "£",
  euro: "€",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** HTML to plain text: drops tags, scripts and styles, decodes entities, collapses whitespace. */
export function stripHtml(html: string | null | undefined): string {
  if (!html) return "";
  const text = html
    .replace(/<!\[CDATA\[|\]\]>/g, "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(text).replace(/\s+/g, " ").trim();
}

/** Cuts text at a word boundary and adds an ellipsis when shortened. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:–—-]+$/, "")}…`;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * Parses RSS/Atom dates, including the two-digit-year RFC 822 form some
 * publishers use ("Fri, 27 Nov 26 09:49:47 +0500"). Returns null if unparseable.
 */
export function parseFeedDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const value = raw.replace(/<!\[CDATA\[|\]\]>/g, "").trim();
  if (!value) return null;

  const rfc = value.match(
    /^(?:[a-z]{3},?\s+)?(\d{1,2})\s+([a-z]{3})[a-z]*\s+(\d{2}|\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:(GMT|UTC|Z)|([+-])(\d{2}):?(\d{2}))?$/i,
  );
  if (rfc) {
    const [, d, mon, y, hh, mm, ss, utc, sign, oh, om] = rfc;
    const month = MONTHS.indexOf(mon.toLowerCase());
    if (month >= 0) {
      let year = Number(y);
      if (y.length === 2) year += year < 70 ? 2000 : 1900;
      const offsetMin = utc || !sign ? 0 : (sign === "-" ? -1 : 1) * (Number(oh) * 60 + Number(om));
      const ms = Date.UTC(year, month, Number(d), Number(hh), Number(mm), Number(ss ?? 0)) - offsetMin * 60_000;
      const date = new Date(ms);
      return Number.isNaN(date.getTime()) ? null : date;
    }
  }

  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : new Date(parsed);
}

const ARABIC_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/g;
const LATIN_LETTER = /[A-Za-z]/g;

/**
 * Language from the text itself, falling back to the source's language.
 * Urdu if Arabic-script letters clearly outnumber Latin letters.
 */
export function detectLanguage(text: string, fallback: SourceLanguage): SourceLanguage {
  const arabic = text.match(ARABIC_SCRIPT)?.length ?? 0;
  const latin = text.match(LATIN_LETTER)?.length ?? 0;
  if (arabic + latin < 8) return fallback;
  if (arabic > latin * 1.5) return "ur";
  if (latin > arabic * 1.5) return "en";
  return fallback;
}

/**
 * Normalised title used to spot the same publisher re-posting a story under
 * a new URL. Keeps letters and digits in any script, drops everything else.
 */
export function titleFingerprint(title: string): string {
  return title
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, "") // Arabic-script diacritics
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Raw item as it comes out of the feed parser (only the fields we use). */
export type RawFeedItem = {
  title?: string;
  link?: string;
  guid?: string;
  id?: string;
  pubDate?: string;
  isoDate?: string;
  published?: string;
  updated?: string;
  content?: string;
  contentSnippet?: string;
  summary?: string;
  description?: string;
  "content:encoded"?: string;
  creator?: string;
  author?: string;
  categories?: unknown[];
  enclosure?: { url?: string; type?: string };
  mediaContent?: unknown;
  mediaThumbnail?: unknown;
};

function attrUrl(node: unknown): string | null {
  if (!node) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const u = attrUrl(n);
      if (u) return u;
    }
    return null;
  }
  if (typeof node === "object") {
    const obj = node as { $?: { url?: string; medium?: string; type?: string }; url?: string };
    const url = obj.$?.url ?? obj.url;
    const kind = obj.$?.medium ?? obj.$?.type ?? "";
    if (url && (!kind || /image/i.test(kind))) return url;
  }
  return null;
}

/** First usable image: media:content, media:thumbnail, image enclosure, then an <img> in the HTML. */
export function extractImage(item: RawFeedItem, base: string): string | null {
  const enclosure = item.enclosure?.url && (!item.enclosure.type || item.enclosure.type.startsWith("image")) ? item.enclosure.url : null;
  const htmlImg = [item["content:encoded"], item.content, item.description, item.summary]
    .map((html) => html?.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1])
    .find(Boolean);
  const candidate = attrUrl(item.mediaContent) ?? attrUrl(item.mediaThumbnail) ?? enclosure ?? htmlImg ?? null;
  if (!candidate) return null;
  try {
    const url = new URL(decodeEntities(candidate), base);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

function categoryNames(categories: unknown[] | undefined): string[] {
  if (!categories) return [];
  const names = categories
    .map((c) => (typeof c === "string" ? c : typeof c === "object" && c && "_" in c ? String((c as { _: unknown })._) : null))
    .filter((c): c is string => Boolean(c))
    .map((c) => stripHtml(c).slice(0, 60))
    .filter(Boolean);
  return Array.from(new Set(names)).slice(0, 8);
}

export const MAX_ARTICLE_AGE_DAYS = 7;
const FUTURE_TOLERANCE_MS = 6 * 60 * 60 * 1000;

export const normalizedArticleSchema = z.object({
  url: z.string().url().max(2000),
  guid: z.string().max(500).nullable(),
  title: z.string().min(3).max(400),
  description: z.string().max(1200).nullable(),
  imageUrl: z.string().url().max(2000).nullable(),
  author: z.string().max(200).nullable(),
  feedCategories: z.array(z.string()),
  language: z.enum(["en", "ur"]),
  geography: z.enum(["pakistan", "global"]),
  categoryHint: z.string().nullable(),
  publishedAt: z.date(),
  titleFingerprint: z.string().min(3),
});

export type NormalizedArticle = z.infer<typeof normalizedArticleSchema>;

export type RejectReason =
  | "missing_title"
  | "invalid_url"
  | "missing_date"
  | "too_old"
  | "in_future"
  | "invalid";

export type NormalizeResult = { ok: true; article: NormalizedArticle } | { ok: false; reason: RejectReason };

/** Turns one raw feed item into a validated article, or says why it was rejected. */
export function normalizeItem(item: RawFeedItem, source: SourceConfig, now: Date): NormalizeResult {
  const title = truncate(stripHtml(item.title), 400);
  if (title.length < 3) return { ok: false, reason: "missing_title" };

  const url = canonicalizeUrl(decodeEntities(item.link ?? ""), source.homepageUrl);
  if (!url) return { ok: false, reason: "invalid_url" };

  const published =
    parseFeedDate(item.pubDate) ?? parseFeedDate(item.isoDate) ?? parseFeedDate(item.published) ?? parseFeedDate(item.updated);
  if (!published) return { ok: false, reason: "missing_date" };
  if (published.getTime() > now.getTime() + FUTURE_TOLERANCE_MS) return { ok: false, reason: "in_future" };
  if (now.getTime() - published.getTime() > MAX_ARTICLE_AGE_DAYS * 86_400_000) return { ok: false, reason: "too_old" };

  const rawDescription = stripHtml(item.description ?? item.summary ?? item.contentSnippet ?? item.content ?? "");
  // Some feeds repeat the title as the description; that adds nothing.
  const description =
    rawDescription && titleFingerprint(rawDescription) !== titleFingerprint(title) ? truncate(rawDescription, 600) : null;

  const author = stripHtml(item.creator ?? item.author ?? "").slice(0, 200) || null;

  const candidate = {
    url,
    guid: item.guid ? String(item.guid).slice(0, 500) : item.id ? String(item.id).slice(0, 500) : null,
    title,
    description,
    imageUrl: extractImage(item, source.homepageUrl),
    author,
    feedCategories: categoryNames(item.categories),
    language: detectLanguage(`${title} ${description ?? ""}`, source.language),
    geography: source.geography,
    categoryHint: source.categoryHint,
    publishedAt: published,
    titleFingerprint: titleFingerprint(title),
  };

  const parsed = normalizedArticleSchema.safeParse(candidate);
  return parsed.success ? { ok: true, article: parsed.data } : { ok: false, reason: "invalid" };
}
