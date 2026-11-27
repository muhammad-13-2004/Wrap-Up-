"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { gsap } from "@/lib/animation/gsap";
import { ease, revealWords, useEditorialMotion } from "@/lib/animation/motion";
import { LANDING_CATEGORIES, type Tone } from "@/lib/content/categories";
import { cn } from "@/lib/utils";

const FILL: Record<Tone, string> = {
  yellow: "bg-yellow",
  coral: "bg-coral",
  teal: "bg-teal",
  purple: "bg-purple",
};

const TEXT_ON_FILL: Record<Tone, string> = {
  yellow: "group-hover:text-ink group-focus-visible:text-ink",
  coral: "group-hover:text-ink group-focus-visible:text-ink",
  teal: "group-hover:text-ink group-focus-visible:text-ink",
  purple: "group-hover:text-paper group-focus-visible:text-paper",
};

export function ExploreCategories() {
  const ref = useRef<HTMLElement>(null);

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    const heading = q("[data-explore-title]")[0];
    revealWords(heading, { scrollTrigger: { trigger: heading, start: "top 85%", once: true } });

    q("[data-row]").forEach((row) => {
      gsap.fromTo(row.querySelectorAll("[data-row-part]"), { y: 40, autoAlpha: 0 }, {
        y: 0,
        autoAlpha: 1,
        duration: 0.9,
        stagger: 0.06,
        ease: ease.expo,
        scrollTrigger: { trigger: row, start: "top 92%", once: true },
      });
    });
  });

  return (
    <section ref={ref} id="explore" className="bg-ink py-24 text-paper md:py-32">
      <div className="wrap">
        <div className="grid gap-8 md:grid-cols-12 md:items-end">
          <div className="md:col-span-8">
            <p className="kicker text-yellow">Explore</p>
            <h2 data-explore-title data-intro className="display mt-4 text-[clamp(2.6rem,6.4vw,5.6rem)]">
              Every beat, <em className="font-[440] text-yellow">one paper.</em>
            </h2>
          </div>
          <p className="text-lg leading-relaxed text-paper/70 md:col-span-4">
            Start with a category and add as many as you like. Each one becomes
            its own section in your edition.
          </p>
        </div>

        <ul className="mt-16 border-b border-paper/15">
          {LANDING_CATEGORIES.map((cat, i) => (
            <li key={cat.slug} data-row className="border-t border-paper/15">
              <Link
                href={`/signup?interest=${cat.slug}`}
                className="group relative grid grid-cols-[2.5rem_1fr_auto] items-center gap-3 overflow-hidden px-2 py-5 outline-none sm:grid-cols-[3.5rem_1fr_auto] md:grid-cols-[4rem_1fr_18rem_auto] md:gap-6 md:py-6"
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-0 transition-[clip-path] duration-500 ease-[var(--ease-editorial)] [clip-path:inset(100%_0_0_0)] group-hover:[clip-path:inset(0)] group-focus-visible:[clip-path:inset(0)]",
                    FILL[cat.tone],
                  )}
                />
                <span data-row-part className={cn("relative kicker tabular-nums text-paper/50 transition-colors", TEXT_ON_FILL[cat.tone])}>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="relative flex items-baseline gap-4 overflow-hidden">
                  {/* GSAP animates the wrapper; CSS hover transitions live on the inner span. */}
                  <span data-row-part className="block">
                    <span
                      className={cn(
                        "display block text-[clamp(2.3rem,6.2vw,5rem)] leading-[1.05] transition-[color,translate] duration-500 ease-[var(--ease-editorial)] group-hover:translate-x-2",
                        TEXT_ON_FILL[cat.tone],
                      )}
                    >
                      {cat.name}
                    </span>
                  </span>
                  <span
                    data-row-part
                    lang="ur"
                    className={cn("hidden text-xl text-paper/45 transition-colors sm:inline", TEXT_ON_FILL[cat.tone])}
                  >
                    {cat.urdu}
                  </span>
                </span>
                <span
                  data-row-part
                  className={cn("relative hidden text-[0.95rem] leading-snug text-paper/65 transition-colors md:block", TEXT_ON_FILL[cat.tone])}
                >
                  {cat.blurb}
                </span>
                <span data-row-part aria-hidden className="relative">
                  <span className="grid size-11 place-items-center rounded-full bg-paper text-ink transition-[rotate,background-color,color] duration-500 ease-[var(--ease-editorial)] group-hover:rotate-45 group-hover:bg-ink group-hover:text-paper">
                    <ArrowUpRight className="size-5" strokeWidth={2.4} />
                  </span>
                </span>
                <span className="sr-only">Start your newspaper with {cat.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
