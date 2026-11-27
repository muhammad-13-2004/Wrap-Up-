"use client";

import Link from "next/link";
import { useRef } from "react";
import { EditionDate } from "@/components/brand/edition-date";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { gsap } from "@/lib/animation/gsap";
import { clipReveal, ease, revealWords, useEditorialMotion } from "@/lib/animation/motion";

/**
 * "Today's front page" on the landing page.
 * This section only ever shows real stories from the database. Until news
 * ingestion is connected it shows an honest "presses not running" notice.
 */

function GhostColumn({ rows }: { rows: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <span
          key={i}
          className="block h-1.5 rounded-full bg-ink/10"
          style={{ width: `${70 + ((i * 37) % 30)}%` }}
        />
      ))}
    </div>
  );
}

export function EditionPreview() {
  const ref = useRef<HTMLElement>(null);

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    const heading = q("[data-preview-title]")[0];
    revealWords(heading, { scrollTrigger: { trigger: heading, start: "top 85%", once: true } });

    const frame = q("[data-frame]")[0];
    clipReveal(frame, "top", {
      duration: 1.3,
      scrollTrigger: { trigger: frame, start: "top 80%", once: true },
    });
    gsap.fromTo(q("[data-notice]"), { y: 60, rotate: 6, autoAlpha: 0 }, {
      y: 0,
      rotate: -1.5,
      autoAlpha: 1,
      duration: 1,
      ease: ease.back,
      scrollTrigger: { trigger: frame, start: "top 55%", once: true },
    });
  });

  return (
    <section ref={ref} id="today" className="bg-cream py-24 md:py-32">
      <div className="wrap">
        <div className="max-w-3xl">
          <p className="kicker text-purple">Today&apos;s front page</p>
          <h2 data-preview-title data-intro className="display mt-4 text-[clamp(2.6rem,6.4vw,5.6rem)]">
            The real paper, <em className="font-[440]">straight from the press.</em>
          </h2>
        </div>

        <div data-frame data-intro className="relative mt-14 overflow-hidden rounded-[1.25rem] bg-paper p-5 ring-1 ring-ink/10 sm:p-8 lg:p-12">
          {/* Masthead */}
          <div className="flex items-center justify-between text-[0.68rem] font-bold uppercase tracking-[0.14em] text-muted">
            <span>Vol. 1</span>
            <EditionDate className="hidden sm:inline" fallback="Today" />
            <span>Daily edition</span>
          </div>
          <div
            className="mt-3 text-center font-serif text-[clamp(3rem,9vw,7rem)] font-[700] leading-none tracking-[-0.05em]"
            style={{ fontVariationSettings: '"opsz" 144, "SOFT" 60, "WONK" 1' }}
          >
            Wrap<span className="italic">Up</span>
          </div>
          <div className="mt-4 border-y-4 border-double border-ink py-2 text-center text-xs font-bold">
            Stories from the publishers we read, grouped and explained
          </div>

          {/* Faded column structure behind the notice */}
          <div aria-hidden className="mt-8 grid gap-8 opacity-70 md:grid-cols-12">
            <div className="space-y-4 md:col-span-6">
              <span className="block h-3 w-11/12 rounded-full bg-ink/12" />
              <span className="block h-3 w-3/4 rounded-full bg-ink/12" />
              <div className="aspect-[16/9] rounded-lg bg-ink/[0.05]" />
              <GhostColumn rows={5} />
            </div>
            <div className="hidden space-y-6 border-l border-ink/10 pl-8 md:col-span-3 md:block">
              <GhostColumn rows={6} />
              <GhostColumn rows={5} />
            </div>
            <div className="hidden space-y-6 border-l border-ink/10 pl-8 md:col-span-3 md:block">
              <div className="aspect-square rounded-lg bg-ink/[0.05]" />
              <GhostColumn rows={4} />
            </div>
          </div>

          {/* Honest empty state */}
          <div className="absolute inset-x-5 bottom-8 top-[40%] grid place-items-center sm:inset-x-8">
            <div
              data-notice
              role="status"
              className="max-w-md -rotate-[1.5deg] rounded-2xl bg-yellow p-6 shadow-[0_30px_60px_-30px_rgb(23_23_23/0.6)] sm:p-8"
            >
              <p className="kicker">Stop the press</p>
              <p className="display mt-3 text-[2rem] leading-[0.98]">
                The presses aren&apos;t running yet.
              </p>
              <p className="mt-3 text-[0.95rem] leading-relaxed text-ink/80">
                This page only shows real stories from real publishers. News
                collection isn&apos;t switched on in this build yet, so today&apos;s
                front page will appear here once it is.
              </p>
              <Link href="/signup" className={buttonStyles({ size: "md", withBadge: true, className: "mt-6" })}>
                Build your newspaper
                <ArrowBadge />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
