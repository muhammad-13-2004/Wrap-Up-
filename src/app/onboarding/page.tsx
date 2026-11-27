import type { Metadata } from "next";
import { Suspense } from "react";
import { Check } from "lucide-react";
import { AppHeader, AppHeaderSkeleton } from "@/components/app/app-header";
import { findLandingCategory, TONE_SURFACE } from "@/lib/content/categories";
import { requireUserNeedingOnboarding } from "@/lib/auth/dal";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Set up your newspaper" };

const STEPS = ["Welcome", "Interests", "Coverage", "Language", "Reading style", "Preview"];

/**
 * Stage 2 version: confirms the signed-in, not-yet-onboarded user lands here.
 * Stage 3 replaces the body with the six-step onboarding flow.
 */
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
  const params = await searchParams;
  const interest = findLandingCategory(typeof params.interest === "string" ? params.interest : null);

  return (
    <>
      <AppHeader user={user} />
      <main className="wrap py-12 sm:py-16 lg:py-24">
        <p className="kicker text-coral-deep">Your account is ready</p>
        <h1 className="display mt-4 max-w-4xl text-[clamp(2.6rem,8vw,6rem)]">
          Welcome to WrapUp{user.firstName ? "," : "."}{" "}
          {user.firstName && <em className="font-[440]">{user.firstName}.</em>}
        </h1>
        <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink/75">
          Next you&apos;ll choose what goes into your newspaper. The setup steps are
          the next part of WrapUp being built, so they aren&apos;t available yet.
        </p>

        {interest && (
          <p className="mt-6 inline-flex flex-wrap items-center gap-2 text-sm font-semibold">
            We&apos;ll start you with
            <span className={cn("rounded-full px-3 py-1 text-xs font-extrabold uppercase tracking-[0.1em]", TONE_SURFACE[interest.tone])}>
              {interest.name}
            </span>
          </p>
        )}

        <ol className="mt-12 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STEPS.map((step, i) => (
            <li
              key={step}
              className={cn(
                "flex items-center gap-3 rounded-2xl px-5 py-4 font-bold",
                i === 0 ? "bg-ink text-paper" : "bg-paper text-ink/55 ring-1 ring-ink/10",
              )}
            >
              <span
                className={cn(
                  "grid size-8 shrink-0 place-items-center rounded-full text-sm",
                  i === 0 ? "bg-yellow text-ink" : "bg-ink/8",
                )}
              >
                {i === 0 ? <Check className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              {step}
              {i > 0 && <span className="ml-auto text-xs font-semibold text-muted">Coming next</span>}
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}

function OnboardingSkeleton() {
  return (
    <>
      <AppHeaderSkeleton />
      <main className="wrap py-12 sm:py-16 lg:py-24" aria-busy>
        <span className="block h-3 w-40 animate-pulse rounded-full bg-ink/10" />
        <span className="mt-6 block h-16 w-3/4 animate-pulse rounded-2xl bg-ink/10" />
        <span className="mt-6 block h-5 w-1/2 animate-pulse rounded-full bg-ink/10" />
      </main>
    </>
  );
}
