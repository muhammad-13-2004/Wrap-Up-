import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AppHeader, AppHeaderSkeleton } from "@/components/app/app-header";
import { EditionDate } from "@/components/brand/edition-date";
import { buttonStyles } from "@/components/ui/button";
import { requireOnboardedUser } from "@/lib/auth/dal";
import { COVERAGE_OPTIONS, DEPTH_OPTIONS, formatEditionTime } from "@/lib/content/preferences";
import { getInterestCatalog, getUserPreferences } from "@/lib/preferences/queries";

export const metadata: Metadata = { title: "My newspaper" };

/**
 * Stage 3 version: shows the reader's saved setup. Stage 6 replaces the body
 * with the generated daily edition.
 */
export default function NewspaperPage() {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<AppHeaderSkeleton />}>
        <NewspaperContent />
      </Suspense>
    </div>
  );
}

async function NewspaperContent() {
  const user = await requireOnboardedUser("/newspaper");
  const [catalog, prefs] = await Promise.all([getInterestCatalog(), getUserPreferences(user.id)]);
  const sections = catalog.filter((t) => prefs.interests.includes(t.slug)).map((t) => t.name);
  const coverage = COVERAGE_OPTIONS.find((c) => c.value === prefs.coverage)?.label;
  const depth = DEPTH_OPTIONS.find((d) => d.value === prefs.readingDepth)?.label;

  return (
    <>
      <AppHeader user={user} current="/newspaper" />
      <main className="wrap py-12 sm:py-16 lg:py-20">
        <p className="kicker text-purple">
          Your <EditionDate format="weekday" fallback="daily" /> edition
        </p>
        <h1 className="display mt-4 text-[clamp(2.6rem,8vw,6rem)]">
          Good to see you{user.firstName ? `, ${user.firstName}` : ""}.
        </h1>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-start">
          <div role="status" className="-rotate-1 rounded-2xl bg-yellow p-6 sm:p-8">
            <p className="kicker">Stop the press</p>
            <p className="display mt-3 text-[2rem] leading-[0.98]">Your first edition isn&apos;t printing yet.</p>
            <p className="mt-3 leading-relaxed text-ink/80">
              Your newspaper is set up. News collection and edition building are
              still being switched on; your stories will appear here once they are.
            </p>
          </div>

          <section aria-labelledby="setup-title" className="rounded-2xl bg-cream p-6 ring-1 ring-ink/10 sm:p-8">
            <h2 id="setup-title" className="kicker">Your setup</h2>
            <dl className="mt-4 space-y-4 text-[0.95rem]">
              <div>
                <dt className="font-bold">Sections</dt>
                <dd className="mt-2 flex flex-wrap gap-1.5">
                  {sections.map((s) => (
                    <span key={s} className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-paper">
                      {s}
                    </span>
                  ))}
                </dd>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="font-bold">Coverage</dt>
                  <dd className="text-ink/75">
                    {coverage}
                    {prefs.region ? ` · ${prefs.region}` : ""}
                  </dd>
                </div>
                <div>
                  <dt className="font-bold">Language</dt>
                  <dd className="text-ink/75">{prefs.language === "ur" ? "اردو" : "English"}</dd>
                </div>
                <div>
                  <dt className="font-bold">Reading style</dt>
                  <dd className="text-ink/75">{depth}</dd>
                </div>
                <div>
                  <dt className="font-bold">Edition time</dt>
                  <dd className="text-ink/75">{formatEditionTime(prefs.editionTime)}</dd>
                </div>
              </div>
            </dl>
            <Link href="/preferences" className={buttonStyles({ variant: "outline", size: "sm", className: "mt-6" })}>
              Change preferences
            </Link>
          </section>
        </div>
      </main>
    </>
  );
}
