/**
 * URL filters for Discover and Search. Pure (no server imports) so pages,
 * client components and tests can all share them.
 */

export const SORTS = ["latest", "relevant"] as const;
export type Sort = (typeof SORTS)[number];

export const PAGE_SIZE = 24;
const MAX_PAGE = 40;
const SLUG = /^[a-z0-9][a-z0-9-]{0,59}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type StoryFilters = {
  q: string | null;
  category: string | null;
  topic: string | null;
  geography: "pakistan" | "global" | null;
  language: "en" | "ur" | null;
  publisher: string | null;
  sort: Sort;
  page: number;
};

type Params = Record<string, string | string[] | undefined>;

function one(params: Params, key: string) {
  const v = params[key];
  const s = Array.isArray(v) ? v[0] : v;
  return typeof s === "string" ? s.trim() : "";
}

/** Reads filters from search params, dropping anything malformed. */
export function parseFilters(params: Params, defaults: { sort?: Sort } = {}): StoryFilters {
  const q = one(params, "q").replace(/\s+/g, " ").slice(0, 120);
  const category = one(params, "category");
  const topic = one(params, "topic");
  const geography = one(params, "where");
  const language = one(params, "lang");
  const publisher = one(params, "publisher").slice(0, 80);
  const sort = one(params, "sort");
  const page = Number.parseInt(one(params, "page"), 10);

  return {
    q: q || null,
    category: SLUG.test(category) ? category : null,
    topic: SLUG.test(topic) ? topic : null,
    geography: geography === "pakistan" || geography === "global" ? geography : null,
    language: language === "en" || language === "ur" ? language : null,
    publisher: publisher || null,
    sort: (SORTS as readonly string[]).includes(sort) ? (sort as Sort) : (defaults.sort ?? "latest"),
    page: Number.isFinite(page) && page >= 1 ? Math.min(page, MAX_PAGE) : 1,
  };
}

/**
 * Builds a filter URL from the current filters plus changes. Changing any
 * filter returns to page 1; a topic is dropped when its category changes.
 */
export function filterHref(
  base: "/discover" | "/search",
  current: StoryFilters,
  changes: Partial<StoryFilters> = {},
  defaults: { sort?: Sort } = {},
) {
  const next: StoryFilters = { ...current, page: 1, ...changes };
  if ("category" in changes && changes.category !== current.category && !("topic" in changes)) next.topic = null;

  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.category) params.set("category", next.category);
  if (next.topic) params.set("topic", next.topic);
  if (next.geography) params.set("where", next.geography);
  if (next.language) params.set("lang", next.language);
  if (next.publisher) params.set("publisher", next.publisher);
  if (next.sort !== (defaults.sort ?? "latest")) params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function hasAnyFilter(f: StoryFilters) {
  return Boolean(f.q || f.category || f.topic || f.geography || f.language || f.publisher);
}

export function isStoryId(id: string) {
  return UUID.test(id);
}

/**
 * Same rules as the SQL `search_tsquery`: each word becomes a prefix match,
 * joined with AND; tsquery operator characters are stripped. Null if empty.
 */
export function prefixTsquery(q: string | null) {
  if (!q) return null;
  const words = q
    .toLowerCase()
    .slice(0, 200)
    .split(/\s+/)
    .map((w) => w.replace(/[&|!():*<>'"\\,.;?“”،۔؟]/g, ""))
    .filter(Boolean);
  return words.length ? words.map((w) => `${w}:*`).join(" & ") : null;
}
