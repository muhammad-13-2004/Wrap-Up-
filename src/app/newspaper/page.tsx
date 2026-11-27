import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader, AppHeaderSkeleton } from "@/components/app/app-header";
import { EditionDate } from "@/components/brand/edition-date";
import { requireOnboardedUser } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "My newspaper" };

/**
 * Stage 2 version: proves the routing for users who finished onboarding.
 * Stage 6 replaces the body with the generated daily edition.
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
  return (
    <>
      <AppHeader user={user} />
      <main className="wrap py-12 sm:py-16 lg:py-24">
        <p className="kicker text-purple">
          Your <EditionDate format="weekday" fallback="daily" /> edition
        </p>
        <h1 className="display mt-4 text-[clamp(2.6rem,8vw,6rem)]">
          Good to see you{user.firstName ? `, ${user.firstName}` : ""}.
        </h1>
        <div role="status" className="mt-10 max-w-xl -rotate-1 rounded-2xl bg-yellow p-6 sm:p-8">
          <p className="kicker">Stop the press</p>
          <p className="display mt-3 text-[2rem] leading-[0.98]">Your first edition isn&apos;t printing yet.</p>
          <p className="mt-3 leading-relaxed text-ink/80">
            News collection and edition building are still being set up. Your
            newspaper will appear here once they are.
          </p>
        </div>
      </main>
    </>
  );
}
