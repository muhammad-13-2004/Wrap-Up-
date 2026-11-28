import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Compass } from "lucide-react";
import { AppHeader } from "@/components/app/app-header";
import { categoryNames, type Lang } from "@/components/newspaper/labels";
import { OfflineSync } from "@/components/pwa/offline-sync";
import { LocalDate } from "@/components/stories/local-date";
import { EmptyNote, GridSkeleton, PageMasthead } from "@/components/stories/page-parts";
import { StoryCard } from "@/components/stories/story-card";
import { requireOnboardedUser } from "@/lib/auth/dal";
import { getInterestCatalog, getUserPreferences } from "@/lib/preferences/queries";
import { listSavedStories } from "@/lib/stories/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Saved stories" };

/** The reader's bookmarks, newest first. Saved in their account, so they follow them across devices. */
export default function SavedPage({ searchParams }: PageProps<"/saved">) {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<GridSkeleton withFilters={false} />}>
        <SavedContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function SavedContent({ searchParams }: Pick<PageProps<"/saved">, "searchParams">) {
  const user = await requireOnboardedUser("/saved");
  const [params, catalog, prefs] = await Promise.all([searchParams, getInterestCatalog(), getUserPreferences(user.id)]);
  const pageParam = Number.parseInt(typeof params.page === "string" ? params.page : "1", 10);
  const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.min(pageParam, 100) : 1;

  const { items, hasMore, total } = await listSavedStories(await createSupabaseServerClient(), user.id, page);
  const names = categoryNames(catalog);
  const lang: Lang = prefs.language;

  return (
    <>
      <AppHeader user={user} current="/saved" />
      <PageMasthead kicker="Saved" title={<>Your <em className="font-[440]">clippings</em></>}>
        {total > 0
          ? `${total} ${total === 1 ? "story" : "stories"} saved to your account. Tap the bookmark on any story to add or remove it.`
          : "Stories you bookmark are kept in your account, on every device you sign in on."}
        {items.length > 0 && <OfflineSync storyIds={items.map((i) => i.story.id)} />}
      </PageMasthead>

      <section className="wrap py-10 pb-16" aria-label="Saved stories">
        {items.length === 0 ? (
          <EmptyNote kicker="Nothing saved yet" title={page > 1 ? "No more saved stories." : "Your clippings folder is empty."}>
            <p>Use the bookmark on any story in your edition, Discover or Search to keep it here.</p>
            <Link href="/discover" className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-paper">
              <Compass className="size-4" /> Discover stories
            </Link>
          </EmptyNote>
        ) : (
          <>
            <div className="grid gap-x-8 gap-y-10 border-t-2 border-ink pt-8 md:grid-cols-2 lg:grid-cols-3">
              {items.map(({ story, savedAt }) => (
                <StoryCard
                  key={story.id}
                  story={story}
                  names={names}
                  lang={lang}
                  saved
                  signedIn
                  footer={
                    <p className="mt-3 text-xs font-semibold text-muted">
                      Saved <LocalDate iso={savedAt} />
                    </p>
                  }
                />
              ))}
            </div>
            {(page > 1 || hasMore) && (
              <nav aria-label="Pages" className="mt-12 flex items-center justify-between gap-3 border-t border-ink/12 pt-6">
                {page > 1 ? (
                  <Link href={page === 2 ? "/saved" : `/saved?page=${page - 1}`} className="inline-flex h-11 items-center rounded-full px-5 text-sm font-bold ring-2 ring-ink/15 hover:bg-ink hover:text-paper">
                    ← Previous
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-sm font-semibold text-muted">Page {page}</span>
                {hasMore ? (
                  <Link href={`/saved?page=${page + 1}`} className="inline-flex h-11 items-center rounded-full px-5 text-sm font-bold ring-2 ring-ink/15 hover:bg-ink hover:text-paper">
                    Next page →
                  </Link>
                ) : (
                  <span />
                )}
              </nav>
            )}
          </>
        )}
      </section>
    </>
  );
}
