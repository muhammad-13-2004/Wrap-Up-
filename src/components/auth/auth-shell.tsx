"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { gsap } from "@/lib/animation/gsap";
import { clipReveal, ease, revealWords, useEditorialMotion } from "@/lib/animation/motion";
import { cn } from "@/lib/utils";

type Tone = "purple" | "coral" | "teal";

const TONES: Record<
  Tone,
  { panel: string; kicker: string; halftone: string; mark: "ink" | "yellow"; accent: string }
> = {
  purple: { panel: "bg-purple text-paper", kicker: "text-yellow", halftone: "text-paper/15", mark: "yellow", accent: "text-yellow" },
  coral: { panel: "bg-coral text-ink", kicker: "text-ink", halftone: "text-ink/15", mark: "ink", accent: "text-paper" },
  teal: { panel: "bg-teal text-ink", kicker: "text-ink", halftone: "text-ink/15", mark: "ink", accent: "text-paper" },
};

export function AuthShell({
  tone,
  kicker,
  title,
  body,
  art,
  topLink,
  children,
}: {
  tone: Tone;
  kicker: string;
  title: React.ReactNode;
  body: string;
  art?: React.ReactNode;
  topLink?: { prompt: string; href: string; label: string };
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const t = TONES[tone];

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    clipReveal(q("[data-auth-panel]"), "left", { duration: 1.1 });
    revealWords(q("[data-auth-title]")[0], { delay: 0.35 });
    gsap.from(q("[data-auth-fade]"), { y: 20, autoAlpha: 0, duration: 0.8, stagger: 0.07, ease: ease.out, delay: 0.55 });
    gsap.from(q("[data-auth-art]"), { y: 60, rotate: -6, autoAlpha: 0, duration: 1.1, ease: ease.expo, delay: 0.6 });
    // Animate the wrapper this component owns, never the form's own nodes:
    // the signup form streams in behind Suspense and must hydrate untouched.
    gsap.fromTo(q("[data-auth-form]"), { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, ease: ease.out, delay: 0.25 });
  });

  return (
    <div ref={ref} className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside
        data-auth-panel
        data-intro
        className={cn("relative flex flex-col overflow-hidden px-5 pb-8 pt-5 sm:px-8 lg:min-h-dvh lg:p-12", t.panel)}
      >
        <div aria-hidden className={cn("halftone absolute -bottom-28 -right-28 size-[30rem] rounded-full", t.halftone)} />
        <div className="relative flex items-center justify-between">
          <Logo markTone={t.mark} accentClassName={t.accent} />
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-bold opacity-80 transition-opacity hover:opacity-100"
          >
            <ArrowLeft className="size-4" /> Front page
          </Link>
        </div>

        <div className="relative mt-10 lg:mt-auto">
          <p data-auth-fade className={cn("kicker", t.kicker)}>{kicker}</p>
          <h1 data-auth-title data-intro className="display mt-3 text-[clamp(2.4rem,5vw,4.6rem)]">
            {title}
          </h1>
          <p data-auth-fade className="mt-4 hidden max-w-md text-lg leading-relaxed opacity-85 sm:block">
            {body}
          </p>
        </div>

        {art && (
          <div data-auth-art className="relative mt-12 hidden lg:mb-auto lg:block">
            {art}
          </div>
        )}
      </aside>

      <main className="flex flex-col px-5 py-8 sm:px-10 lg:py-12">
        {topLink && (
          <p className="text-right text-sm text-muted">
            {topLink.prompt}{" "}
            <Link href={topLink.href} className="font-bold text-ink underline decoration-coral decoration-2 underline-offset-4">
              {topLink.label}
            </Link>
          </p>
        )}
        <div className="flex flex-1 items-center justify-center py-10">
          <div data-auth-form data-intro className="w-full max-w-[26rem]">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
