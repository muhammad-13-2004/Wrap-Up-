import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { categoryNames, type Lang } from "@/components/newspaper/labels";
import { FilterBar, Pager } from "@/components/stories/filter-bar";
import { EmptyNote, GridSkeleton, PageMasthead } from "@/components/stories/page-parts";
import { StoryGrid } from "@/components/stories/story-card";
import { requireOnboardedUser } from "@/lib/auth/dal";
import { getInterestCatalog, getUserPreferences } from "@/lib/preferences/queries";
import { filterHref, hasAnyFilter, parseFilters } from "@/lib/stories/filters";
import { browseStories, getSavedIds } from "@/lib/stories/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Discover" };

/**
 * Everything WrapUp has collected, beyond the reader's own edition. Filters
 * live in the URL: ?category ?topic ?where ?lang ?sort ?page.
 */
export default function DiscoverPage({ searchParams }: PageProps<"/discover">) {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<GridSkeleton />}>
        <DiscoverContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function DiscoverContent({ searchParams }: Pick<PageProps<"/discover">, "searchParams">) {
  const user = await requireOnboardedUser("/discover");
  const [params, catalog, prefs] = await Promise.all([searchParams, getInterestCatalog(), getUserPreferences(user.id)]);
  const filters = parseFilters(params);
  // Free-text search lives on /search; Discover ignores ?q and ?publisher.
  const browse = { ...filters, q: null, publisher: null };
  const result = await browseStories(browse, prefs.interests);
  const savedIds = await getSavedIds(await createSupabaseServerClient(), user.id, result.stories.map((s) => s.id));

  const names = categoryNames(catalog);
  const lang: Lang = browse.language ?? prefs.language;

  return (
    <>
      <AppHeader user={user} current="/discover" />
      <PageMasthead
        kicker="Discover"
        title={
          <>
            Beyond your <em className="font-[440]">edition</em>
          </>
        }
      >
        Every story WrapUp has gathered from Pakistani and global publishers, not just the ones picked for you.
        &ldquo;Most relevant&rdquo; puts what you follow first.
      </PageMasthead>

      <section className="wrap py-8" aria-label="Filters">
        <FilterBar base="/discover" filters={browse} catalog={catalog} names={names} />
      </section>

      <section className="wrap pb-16" aria-label="Stories">
        {result.stories.length === 0 ? (
          <EmptyNote kicker="Nothing here yet" title={hasAnyFilter(browse) ? "No stories match these filters." : "No stories have been collected yet."}>
            {hasAnyFilter(browse) ? (
              <>
                Stories from the last few days are kept, so a narrow topic can be empty.{" "}
                <Link href={filterHref("/discover", browse, { category: null, topic: null, geography: null, language: null })} className="font-bold underline underline-offset-2">
                  Clear filters
                </Link>
                .
              </>
            ) : (
              "Stories appear here after the next news update."
            )}
          </EmptyNote>
        ) : (
          <>
            <StoryGrid stories={result.stories} names={names} lang={lang} savedIds={savedIds} signedIn />
            <Pager base="/discover" filters={browse} hasMore={result.hasMore} />
          </>
        )}
      </section>
    </>
  );
}
