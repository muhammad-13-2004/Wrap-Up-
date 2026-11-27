import type { Metadata } from "next";
import { Suspense } from "react";
import { AppHeader, AppHeaderSkeleton } from "@/components/app/app-header";
import { OnboardingFlow } from "@/components/onboarding/onboarding-flow";
import { requireUserNeedingOnboarding } from "@/lib/auth/dal";
import { getInterestCatalog, getUserPreferences } from "@/lib/preferences/queries";
import { interestSlug } from "@/lib/validation/auth";

export const metadata: Metadata = { title: "Set up your newspaper" };

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <div className="min-h-dvh bg-cream">
      <Suspense fallback={<OnboardingSkeleton />}>
        <OnboardingContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OnboardingContent({ searchParams }: Pick<PageProps<"/onboarding">, "searchParams">) {
  const user = await requireUserNeedingOnboarding();
  const [catalog, prefs, params] = await Promise.all([
    getInterestCatalog(),
    getUserPreferences(user.id),
    searchParams,
  ]);
  const interest = interestSlug.safeParse(params.interest);

  return (
    <>
      <AppHeader user={user} />
      <OnboardingFlow
        firstName={user.firstName}
        fullName={user.fullName}
        catalog={catalog}
        initial={prefs}
        initialInterest={interest.success ? interest.data : null}
      />
    </>
  );
}

function OnboardingSkeleton() {
  return (
    <>
      <AppHeaderSkeleton />
      <div className="border-b border-ink/10">
        <div className="wrap py-4">
          <span className="block h-3 w-32 animate-pulse rounded-full bg-ink/10" />
          <span className="mt-3 block h-2 w-full animate-pulse rounded-full bg-ink/10" />
        </div>
      </div>
      <main className="wrap pt-10 sm:pt-14" aria-busy>
        <span className="block h-3 w-40 animate-pulse rounded-full bg-ink/10" />
        <span className="mt-5 block h-14 w-3/4 animate-pulse rounded-2xl bg-ink/10" />
        <span className="mt-5 block h-5 w-1/2 animate-pulse rounded-full bg-ink/10" />
        <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="h-28 animate-pulse rounded-[1.4rem] bg-ink/8" />
          ))}
        </div>
      </main>
    </>
  );
}
