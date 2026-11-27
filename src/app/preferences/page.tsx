import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader, AppHeaderSkeleton } from "@/components/app/app-header";
import { PreferencesForm } from "@/components/preferences/preferences-form";
import { requireOnboardedUser } from "@/lib/auth/dal";
import { getInterestCatalog, getUserPreferences } from "@/lib/preferences/queries";

export const metadata: Metadata = { title: "Preferences" };

export default function PreferencesPage() {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<AppHeaderSkeleton />}>
        <PreferencesContent />
      </Suspense>
    </div>
  );
}

async function PreferencesContent() {
  const user = await requireOnboardedUser("/preferences");
  const [catalog, prefs] = await Promise.all([getInterestCatalog(), getUserPreferences(user.id)]);

  return (
    <>
      <AppHeader user={user} current="/preferences" />
      <main className="wrap pt-10 sm:pt-14">
        <p className="kicker text-purple">Preferences</p>
        <h1 className="display mt-3 text-[clamp(2.4rem,7vw,5rem)]">
          Your paper, <em className="font-[440]">your rules.</em>
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/75">
          Change what goes into your newspaper. Changes apply to your future editions.
        </p>
        <div className="mt-12">
          <PreferencesForm catalog={catalog} initial={prefs} fullName={user.fullName} email={user.email} />
        </div>
      </main>
    </>
  );
}
