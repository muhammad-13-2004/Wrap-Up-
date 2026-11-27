"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowLeft, Globe2, Languages, Loader2, Newspaper } from "lucide-react";
import { Stamp } from "@/components/brand/stamp";
import { PersonalEditionPreview } from "@/components/preferences/edition-preview";
import { InterestPicker } from "@/components/preferences/interest-picker";
import { CoveragePicker, LanguagePicker, ReadingPicker } from "@/components/preferences/pickers";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { gsap, useGSAP } from "@/lib/animation/gsap";
import { MOTION_REDUCED } from "@/lib/animation/motion";
import { ONBOARDING_STEPS } from "@/lib/content/preferences";
import { completeOnboarding, saveOnboardingStep, setOnboardingPosition } from "@/lib/preferences/actions";
import type { InterestNode, UserPreferences } from "@/lib/preferences/types";
import type { OnboardingStepInput } from "@/lib/validation/preferences";
import { cn } from "@/lib/utils";

type Draft = Omit<UserPreferences, "onboardingStep">;

const noopSubscribe = () => () => {};
function useBrowserTimezone(fallback: string) {
  return useSyncExternalStore(
    noopSubscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone || fallback,
    () => fallback,
  );
}

const COPY: Record<number, { kicker: string; title: (first: string | null) => React.ReactNode; lead: string }> = {
  1: {
    kicker: "Welcome to WrapUp",
    title: (first) => (
      <>
        Let&apos;s build your newspaper{first ? "," : "."} {first && <em className="font-[440]">{first}.</em>}
      </>
    ),
    lead: "Six quick steps. Tell us what you care about, where in the world, which language and how much detail. You can change any of it later in Preferences.",
  },
  2: {
    kicker: "Step 2 · Interests",
    title: () => (
      <>
        What do you want to <em className="font-[440]">read about?</em>
      </>
    ),
    lead: "Choose your topics, then narrow them down if you like. Each one becomes a section of your paper.",
  },
  3: {
    kicker: "Step 3 · Coverage",
    title: () => (
      <>
        Where should your news <em className="font-[440]">come from?</em>
      </>
    ),
    lead: "Pick the part of the world you want covered, and add your city if you'd like local stories first.",
  },
  4: {
    kicker: "Step 4 · Language",
    title: () => (
      <>
        Which language do you <em className="font-[440]">read in?</em>
      </>
    ),
    lead: "Your summaries and edition appear in this language. You can switch any time.",
  },
  5: {
    kicker: "Step 5 · Reading style",
    title: () => (
      <>
        How much detail do you <em className="font-[440]">want?</em>
      </>
    ),
    lead: "Choose how long each story should be, and when you'd like your edition ready.",
  },
  6: {
    kicker: "Step 6 · Preview",
    title: () => (
      <>
        Here&apos;s your <em className="font-[440]">WrapUp.</em>
      </>
    ),
    lead: "This is how your edition is laid out. Real stories from real publishers fill it once news collection is switched on.",
  },
};

export function OnboardingFlow({
  firstName,
  fullName,
  catalog,
  initial,
  initialInterest,
}: {
  firstName: string | null;
  fullName: string | null;
  catalog: InterestNode[];
  initial: UserPreferences;
  initialInterest: string | null;
}) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const [step, setStep] = useState(() => Math.min(Math.max(initial.onboardingStep, 1), 6));
  const [draft, setDraft] = useState<Draft>(() => {
    const { onboardingStep, ...rest } = initial;
    void onboardingStep;
    const seeded =
      rest.interests.length === 0 && initialInterest && catalog.some((t) => t.slug === initialInterest)
        ? [initialInterest]
        : rest.interests;
    return { ...rest, interests: seeded };
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const timezone = useBrowserTimezone(initial.timezone);

  const topicCount = catalog.filter((t) => draft.interests.includes(t.slug)).length;
  const canContinue = step !== 2 || topicCount > 0;

  // Progress bar + step entrance. Plain sets when reduced motion is preferred.
  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const reduce = window.matchMedia(MOTION_REDUCED).matches;
      const fill = root.querySelector("[data-progress-fill]");
      gsap.to(fill, { scaleX: step / 6, duration: reduce ? 0 : 0.8, ease: "expo.out" });
      if (reduce) return;
      const panel = root.querySelector("[data-step-panel]");
      if (!panel) return;
      gsap.fromTo(
        panel.querySelectorAll("[data-step-part]"),
        { y: 28, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.07, ease: "power3.out" },
      );
      const cards = panel.querySelectorAll("[data-interest-card]");
      if (cards.length) {
        gsap.fromTo(
          cards,
          { y: 24, scale: 0.97, autoAlpha: 0 },
          { y: 0, scale: 1, autoAlpha: 1, duration: 0.55, stagger: 0.03, ease: "power3.out", delay: 0.15 },
        );
      }
    },
    { scope: rootRef, dependencies: [step] },
  );

  // Move focus to the new heading so screen readers announce the step.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: window.matchMedia(MOTION_REDUCED).matches ? "auto" : "smooth" });
  }, [step]);

  const payloadFor = (s: number): OnboardingStepInput | null => {
    switch (s) {
      case 1:
        return { step: 1 };
      case 2:
        return { step: 2, interests: draft.interests };
      case 3:
        return { step: 3, coverage: draft.coverage, region: draft.region };
      case 4:
        return { step: 4, language: draft.language };
      case 5:
        return { step: 5, readingDepth: draft.readingDepth, editionTime: draft.editionTime, timezone };
      default:
        return null;
    }
  };

  const next = async () => {
    if (!canContinue || pending) return;
    setPending(true);
    setError(null);

    if (step === 6) {
      const result = await completeOnboarding();
      if (!result.ok) {
        setError(result.error);
        setPending(false);
        return;
      }
      router.replace(result.redirectTo ?? "/newspaper");
      router.refresh();
      return;
    }

    const payload = payloadFor(step);
    const result = payload ? await saveOnboardingStep(payload) : { ok: false as const, error: "Unknown step." };
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    if (step === 5) setDraft((d) => ({ ...d, timezone }));
    setStep(result.nextStep ?? step + 1);
  };

  const back = () => {
    if (step <= 1 || pending) return;
    const target = step - 1;
    setError(null);
    setStep(target);
    void setOnboardingPosition(target);
  };

  const copy = COPY[step];

  return (
    <div ref={rootRef} className="pb-32 sm:pb-36">
      {/* Progress */}
      <div className="border-b border-ink/10 bg-cream/80">
        <div className="wrap py-4">
          <div className="flex items-center justify-between text-xs font-bold">
            <span>
              Step {step} of 6 <span className="text-muted">· {ONBOARDING_STEPS[step - 1].label}</span>
            </span>
            <span className="text-muted">{Math.round((step / 6) * 100)}%</span>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10"
            role="progressbar"
            aria-label="Onboarding progress"
            aria-valuemin={1}
            aria-valuemax={6}
            aria-valuenow={step}
          >
            <div data-progress-fill className="h-full origin-left scale-x-0 rounded-full bg-ink" />
          </div>
          <ol className="mt-3 hidden justify-between text-[0.7rem] font-bold uppercase tracking-[0.1em] md:flex">
            {ONBOARDING_STEPS.map((s) => (
              <li key={s.step} className={cn(s.step <= step ? "text-ink" : "text-ink/35")}>
                {s.label}
              </li>
            ))}
          </ol>
        </div>
      </div>

      <main className="wrap pt-10 sm:pt-14">
        <div data-step-panel key={step}>
          <p data-step-part className="kicker text-coral-deep">
            {copy.kicker}
          </p>
          <h1
            data-step-part
            ref={headingRef}
            tabIndex={-1}
            className="display mt-3 max-w-4xl text-[clamp(2.4rem,7vw,5rem)] outline-none"
          >
            {copy.title(firstName)}
          </h1>
          <p data-step-part className="mt-4 max-w-2xl text-lg leading-relaxed text-ink/75">
            {copy.lead}
          </p>

          <div data-step-part className="mt-10">
            {step === 1 && <WelcomeArt />}
            {step === 2 && (
              <InterestPicker catalog={catalog} value={draft.interests} onChange={(interests) => setDraft((d) => ({ ...d, interests }))} />
            )}
            {step === 3 && (
              <CoveragePicker
                coverage={draft.coverage}
                region={draft.region}
                onChange={(v) => setDraft((d) => ({ ...d, ...v }))}
              />
            )}
            {step === 4 && <LanguagePicker value={draft.language} onChange={(language) => setDraft((d) => ({ ...d, language }))} />}
            {step === 5 && (
              <ReadingPicker
                readingDepth={draft.readingDepth}
                editionTime={draft.editionTime}
                timezone={timezone}
                onChange={(v) => setDraft((d) => ({ ...d, ...v }))}
              />
            )}
            {step === 6 && (
              <div className="max-w-3xl">
                <PersonalEditionPreview name={fullName} prefs={draft} catalog={catalog} />
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Action bar: fixed on every size so Continue is always in reach. */}
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-paper/95 backdrop-blur-md">
        <div className="wrap py-3 sm:py-4">
          {error && (
            <div className="mb-3">
              <FormAlert tone="error">{error}</FormAlert>
            </div>
          )}
          <div className="flex items-center justify-between gap-3">
            {step > 1 ? (
              <button type="button" onClick={back} disabled={pending} className={buttonStyles({ variant: "ghost", size: "md" })}>
                <ArrowLeft className="size-4" /> Back
              </button>
            ) : (
              <span className="text-sm text-muted">About two minutes</span>
            )}
            <div className="flex items-center gap-3">
              {step === 2 && !canContinue && (
                <span className="hidden text-sm font-semibold text-muted sm:inline">Pick at least one topic</span>
              )}
              <button
                type="button"
                onClick={next}
                disabled={!canContinue || pending}
                aria-busy={pending}
                className={buttonStyles({ size: "lg", withBadge: true })}
              >
                {step === 6 ? "Create My WrapUp" : step === 1 ? "Let's start" : "Continue"}
                {pending ? (
                  <span className="grid size-9 place-items-center rounded-full bg-coral text-ink">
                    <Loader2 className="size-4 animate-spin" />
                  </span>
                ) : (
                  <ArrowBadge />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const WELCOME_POINTS = [
  { Icon: Newspaper, title: "Your sections", body: "Every interest you pick becomes its own section." },
  { Icon: Globe2, title: "Your part of the world", body: "Pakistan, global, or both, with your city first." },
  {
    Icon: Languages,
    title: "Your language",
    body: (
      <>
        Read in English or <span lang="ur">اردو</span>.
      </>
    ),
  },
];

function WelcomeArt() {
  return (
    <div className="grid items-center gap-8 lg:grid-cols-[1fr_auto]">
      <ul className="grid gap-3 sm:grid-cols-3">
        {WELCOME_POINTS.map(({ Icon, title, body }, i) => (
          <li
            key={title}
            className={cn(
              "rounded-[1.5rem] p-5",
              i === 0 ? "bg-yellow" : i === 1 ? "bg-teal" : "bg-purple text-paper",
            )}
          >
            <Icon className="size-6" />
            <p className="display mt-6 text-[1.6rem] leading-none">{title}</p>
            <p className="mt-2 text-sm leading-relaxed opacity-85">{body}</p>
          </li>
        ))}
      </ul>
      <Stamp className="hidden size-36 lg:block" ring="var(--color-coral)" label="var(--color-ink)" />
    </div>
  );
}
