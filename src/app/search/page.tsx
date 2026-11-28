import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { TimeAgo } from "@/components/news/time-ago";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { categoryNames, categoryTag, type Lang } from "@/components/newspaper/labels";
import { ActiveFilters, FilterBar, Pager } from "@/components/stories/filter-bar";
import { EmptyNote, GridSkeleton, PageMasthead } from "@/components/stories/page-parts";
import { RecentSearches, RememberSearch, SearchBox, type TopicOption } from "@/components/stories/search-box";
import { StoryGrid } from "@/components/stories/story-card";
import { requireOnboardedUser } from "@/lib/auth/dal";
import { getInterestCatalog, getUserPreferences } from "@/lib/preferences/queries";
import { filterHref, hasAnyFilter, parseFilters, type Sort } from "@/lib/stories/filters";
import { listPublishers } from "@/lib/stories/publishers";
import { browseStories, getSavedIds, searchUngroupedHeadlines, type LooseHeadline } from "@/lib/stories/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Search" };

const DEFAULT_SORT: Sort = "relevant";

/**
 * Search by keyword (headline, summary, article text, publisher), topic
 * (?category / ?topic) or publisher (?publisher), with the same filters as
 * Discover. Matches word beginnings, so "cric" finds cricket.
 */
export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<GridSkeleton withFilters={false} />}>
        <SearchContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SearchContent({ searchParams }: Pick<PageProps<"/search">, "searchParams">) {
  const user = await requireOnboardedUser("/search");
  const [params, catalog, prefs] = await Promise.all([searchParams, getInterestCatalog(), getUserPreferences(user.id)]);
  const filters = parseFilters(params, { sort: DEFAULT_SORT });
  const searching = Boolean(filters.q || filters.category || filters.topic || filters.publisher);

  const names = categoryNames(catalog);
  const publishers = listPublishers();
  const topics: TopicOption[] = catalog.flatMap((t) => [
    { slug: t.slug, name: t.name, nameUr: t.nameUr, kind: "category" as const },
    ...t.subtopics.map((s) => ({ slug: s.slug, name: s.name, nameUr: null, kind: "topic" as const, parent: t.name })),
  ]);
  const topicName = (slug: string | null) => (slug ? topics.find((t) => t.slug === slug)?.name : undefined);

  const [result, loose] = searching
    ? await Promise.all([browseStories(filters, prefs.interests), filters.page === 1 ? searchUngroupedHeadlines(filters) : Promise.resolve([])])
    : [null, [] as LooseHeadline[]];
  const savedIds = result ? await getSavedIds(await createSupabaseServerClient(), user.id, result.stories.map((s) => s.id)) : new Set<string>();
  const lang: Lang = filters.language ?? prefs.language;

  const subject = filters.q ?? topicName(filters.topic) ?? topicName(filters.category) ?? filters.publisher ?? "";
  const selfHref = filterHref("/search", { ...filters, page: 1, sort: DEFAULT_SORT, geography: null, language: null }, {}, { sort: DEFAULT_SORT });

  return (
    <>
      <AppHeader user={user} current="/search" />
      <PageMasthead kicker="Search" title="Find a story">
        Search every story WrapUp has collected by keyword, topic or publisher, in English or Urdu.
      </PageMasthead>

      <section className="wrap relative z-20 pt-8">
        <SearchBox key={filters.q ?? ""} initialQuery={filters.q ?? ""} topics={topics} publishers={publishers} autoFocus={!searching} />
      </section>

      {searching && result ? (
        <section className="wrap py-8" aria-labelledby="results-title">
          <RememberSearch label={subject} href={selfHref} />
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="results-title" className="display text-[clamp(1.6rem,4vw,2.4rem)] leading-[1.05]">
              {result.stories.length === 0 && loose.length === 0 ? "No results" : "Results"}
              {filters.q && (
                <>
                  {" "}
                  for <bdi className="italic">&ldquo;{filters.q}&rdquo;</bdi>
                </>
              )}
            </h2>
            <ActiveFilters base="/search" filters={filters} labels={{ category: topicName(filters.category), topic: topicName(filters.topic) }} defaultSort={DEFAULT_SORT} />
          </div>
          <div className="mt-6">
            <FilterBar base="/search" filters={filters} catalog={catalog} names={names} showCategories={false} defaultSort={DEFAULT_SORT} />
          </div>
          <div className="mt-8">
            {result.stories.length === 0 && loose.length > 0 ? (
              <p className="max-w-2xl text-sm font-semibold text-ink/70">
                No summarised stories match yet. The matching headlines below will be grouped and summarised in a coming update.
              </p>
            ) : result.stories.length === 0 ? (
              <EmptyNote kicker="Nothing found" title="No stories match that search.">
                Try fewer or different words, a topic name, or a publisher such as Dawn. Stories from the last few days are kept.
                {hasAnyFilter({ ...filters, q: null, category: null, topic: null, publisher: null }) && (
                  <>
                    {" "}
                    <Link
                      href={filterHref("/search", filters, { geography: null, language: null }, { sort: DEFAULT_SORT })}
                      className="font-bold underline underline-offset-2"
                    >
                      Remove the place and language filters
                    </Link>
                    .
                  </>
                )}
              </EmptyNote>
            ) : (
              <>
                <StoryGrid stories={result.stories} names={names} lang={lang} savedIds={savedIds} signedIn />
                <Pager base="/search" filters={filters} hasMore={result.hasMore} defaultSort={DEFAULT_SORT} />
              </>
            )}
          </div>
          <UngroupedHeadlines headlines={loose} />
        </section>
      ) : (
        <section className="wrap space-y-10 py-10 pb-16">
          <RecentSearches />
          <div>
            <h2 className="kicker text-muted">Browse by topic</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {catalog.map((t) => (
                <li key={t.slug}>
                  <Link href={`/search?category=${t.slug}`} className={`inline-flex h-9 items-center rounded-full px-3.5 text-sm font-bold ${categoryTag(t.slug, names.order)}`}>
                    {t.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="kicker text-muted">Browse by publisher</h2>
            <ul className="mt-3 flex flex-wrap gap-2">
              {publishers.map((p) => (
                <li key={p.name}>
                  <Link
                    href={`/search?publisher=${encodeURIComponent(p.name)}`}
                    className="inline-flex h-9 items-center gap-2 rounded-full bg-ink/6 px-3.5 text-sm font-bold text-ink/80 hover:bg-ink/12 hover:text-ink"
                  >
                    {p.name}
                    {p.language === "ur" && (
                      <span lang="ur" className="text-xs leading-none text-muted">
                        اردو
                      </span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}

/** Matching articles that haven't been grouped into stories yet, linked to the publisher. */
function UngroupedHeadlines({ headlines }: { headlines: LooseHeadline[] }) {
  if (headlines.length === 0) return null;
  return (
    <section className="mt-14" aria-labelledby="loose-title">
      <h2 id="loose-title" className="display text-[clamp(1.4rem,3vw,1.9rem)] leading-[1.1]">
        Latest headlines, not grouped yet
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        As the publishers wrote them. WrapUp hasn&apos;t grouped or summarised these yet, so they open on the publisher&apos;s site.
      </p>
      <ul className="mt-5 grid gap-x-8 border-t-2 border-ink md:grid-cols-2">
        {headlines.map((h) => (
          <li key={h.id} className="border-b border-ink/12 py-4">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-semibold text-muted">
              <span className="font-extrabold text-ink">{h.publisher}</span>
              <span aria-hidden>·</span>
              <TimeAgo iso={h.publishedAt} />
            </div>
            <a
              href={h.url}
              target="_blank"
              rel="noopener noreferrer"
              dir={h.language === "ur" ? "rtl" : "ltr"}
              lang={h.language}
              className={
                h.language === "ur"
                  ? "group mt-1 block break-words font-urdu text-[1.05rem] font-[650] leading-[1.95] hover:underline"
                  : "group mt-1 block break-words font-serif text-[1.08rem] font-[650] leading-[1.25] decoration-coral decoration-2 underline-offset-2 hover:underline"
              }
            >
              {h.title}
              <ArrowUpRight aria-hidden className="ml-1 inline size-3.5 align-baseline text-muted group-hover:text-ink" />
              <span className="sr-only"> (opens {h.publisher})</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
