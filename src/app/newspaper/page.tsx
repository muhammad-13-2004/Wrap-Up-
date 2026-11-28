import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader, AppHeaderSkeleton } from "@/components/app/app-header";
import { categoryNames, type Lang } from "@/components/newspaper/labels";
import { Newspaper } from "@/components/newspaper/newspaper";
import { requireOnboardedUser } from "@/lib/auth/dal";
import { getTodayEdition } from "@/lib/editions/service";
import { getInterestCatalog } from "@/lib/preferences/queries";
import { getSavedIds } from "@/lib/stories/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "My newspaper" };

/**
 * The reader's daily edition. Built from already-summarised stories (no AI
 * calls), saved per local day, and reused until preferences change or the
 * reader refreshes. `?lang=en|ur` switches the reading language for this view.
 */
export default function NewspaperPage({ searchParams }: PageProps<"/newspaper">) {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<EditionSkeleton />}>
        <NewspaperContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewspaperContent({ searchParams }: Pick<PageProps<"/newspaper">, "searchParams">) {
  const user = await requireOnboardedUser("/newspaper");
  const db = await createSupabaseServerClient();
  const [params, catalog, result] = await Promise.all([searchParams, getInterestCatalog(), getTodayEdition(db, user.id, "view")]);

  if (!result.ok) throw new Error(result.message);
  const edition = result.edition;
  const requested = typeof params.lang === "string" ? params.lang : null;
  const lang: Lang = requested === "ur" || requested === "en" ? requested : edition.language;

  const names = categoryNames(catalog);
  const storyIds = [edition.lead, ...edition.briefing, ...edition.sections.flatMap((s) => s.stories), ...edition.mustKnow]
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => s.id);
  // Bookmarks are a nice-to-have here: before migration 0006, show none rather than fail.
  const savedIds = await getSavedIds(db, user.id, storyIds).catch(() => new Set<string>());

  return (
    <>
      <AppHeader user={user} current="/newspaper" />
      <Newspaper edition={edition} names={names} lang={lang} firstName={user.firstName} savedIds={savedIds} />
    </>
  );
}

function EditionSkeleton() {
  return (
    <>
      <AppHeaderSkeleton />
      <div className="wrap py-12" aria-busy>
        <span className="block h-3 w-48 animate-pulse rounded-full bg-ink/10" />
        <span className="mt-6 block h-20 w-3/4 animate-pulse rounded-2xl bg-ink/10" />
        <span className="mt-4 block h-5 w-1/2 animate-pulse rounded-full bg-ink/10" />
        <div className="mt-12 grid gap-8 lg:grid-cols-12">
          <span className="aspect-[16/10] animate-pulse rounded-xl bg-ink/8 lg:col-span-7" />
          <div className="space-y-4 lg:col-span-5">
            <span className="block h-4 w-24 animate-pulse rounded-full bg-ink/10" />
            <span className="block h-10 w-full animate-pulse rounded-xl bg-ink/10" />
            <span className="block h-24 w-full animate-pulse rounded-xl bg-ink/8" />
          </div>
        </div>
      </div>
    </>
  );
}
