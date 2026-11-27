"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { EditionDate } from "@/components/brand/edition-date";
import { TimeAgo } from "@/components/news/time-ago";
import { ArrowBadge, buttonStyles } from "@/components/ui/button";
import { gsap } from "@/lib/animation/gsap";
import { clipReveal, ease, revealWords, useEditorialMotion } from "@/lib/animation/motion";
import type { Headline, StoryCard } from "@/lib/news/queries";
import { StoryFrontPage } from "./story-front-page";
import { cn } from "@/lib/utils";

/**
 * "Today's front page" on the landing page. Shows real, recent headlines
 * exactly as publishers wrote them, each linking to the original story.
 * With no articles yet it says so instead of showing anything made up.
 */

export type FrontPage = { lead: Headline | null; rest: Headline[]; urdu: Headline[] };

function GhostColumn({ rows }: { rows: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="block h-1.5 rounded-full bg-ink/10" style={{ width: `${70 + ((i * 37) % 30)}%` }} />
      ))}
    </div>
  );
}

function Byline({ h, className }: { h: Headline; className?: string }) {
  const urdu = h.language === "ur";
  return (
    <p
      className={cn(
        "flex flex-wrap items-center gap-x-2 font-extrabold",
        urdu ? "text-[0.8rem] leading-[1.9]" : "text-[0.7rem] uppercase tracking-[0.12em]",
        className,
      )}
    >
      <bdi className={cn(urdu && "font-sans text-[0.68rem] uppercase tracking-[0.12em]")}>{h.publisher}</bdi>
      <span aria-hidden className="size-1 rounded-full bg-current opacity-40" />
      <TimeAgo iso={h.publishedAt} lang={urdu ? "ur" : "en"} className="font-bold normal-case tracking-normal opacity-70" />
    </p>
  );
}

function ExternalLink({ h, children, className }: { h: Headline; children: React.ReactNode; className?: string }) {
  return (
    <a href={h.url} target="_blank" rel="noopener noreferrer" className={cn("group/link", className)}>
      {children}
      <span className="sr-only"> (opens {h.publisher} in a new tab)</span>
    </a>
  );
}

function LeadStory({ h }: { h: Headline }) {
  return (
    <article data-headline className="md:col-span-7">
      <ExternalLink h={h} className="block">
        <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-teal">
          {h.imageUrl ? (
            // Publisher images come from many domains; a plain <img> avoids
            // proxying them and keeps the publisher as the source.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={h.imageUrl}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="size-full object-cover transition-[scale] duration-700 ease-[var(--ease-editorial)] group-hover/link:scale-[1.03]"
            />
          ) : (
            <div className="halftone absolute inset-0 text-ink/25" />
          )}
        </div>
        <Byline h={h} className="mt-4 text-coral-deep" />
        <h3 className="display mt-2 text-[clamp(1.8rem,3.6vw,2.8rem)] leading-[1] decoration-2 underline-offset-4 group-hover/link:underline">
          {h.title}
        </h3>
        {h.description && <p className="mt-3 line-clamp-3 leading-relaxed text-ink/75">{h.description}</p>}
      </ExternalLink>
    </article>
  );
}

function SmallStory({ h, size = "md", inGrid = false }: { h: Headline; size?: "md" | "sm"; inGrid?: boolean }) {
  const urdu = h.language === "ur";
  return (
    <article
      data-headline
      dir={urdu ? "rtl" : undefined}
      lang={urdu ? "ur" : undefined}
      // Stacked lists get dividers between items; grid cells are separated by spacing.
      className={cn(!inGrid && "border-t border-ink/12 pt-4 first:border-t-0 first:pt-0")}
    >
      <ExternalLink h={h} className="block">
        <Byline h={h} className="text-muted" />
        <h3
          className={cn(
            "mt-1.5 decoration-2 underline-offset-4 group-hover/link:underline",
            urdu ? "text-[1.15rem] leading-[2]" : "font-serif font-[620] leading-[1.15] tracking-[-0.01em]",
            !urdu && (size === "md" ? "text-[1.3rem]" : "text-[1.1rem]"),
          )}
        >
          {h.title}
        </h3>
      </ExternalLink>
    </article>
  );
}

export function EditionPreview({
  frontPage,
  stories = [],
  categoryNames = {},
}: {
  frontPage: FrontPage;
  stories?: StoryCard[];
  categoryNames?: Record<string, string>;
}) {
  const ref = useRef<HTMLElement>(null);
  const { lead, rest, urdu } = frontPage;
  // Summarised stories once there are enough of them; raw headlines until then.
  const storyMode = stories.length >= 3;
  const hasNews = storyMode || Boolean(lead);
  const publishers = Array.from(new Set([lead, ...rest, ...urdu].filter(Boolean).map((h) => h!.publisher)));

  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    const heading = q("[data-preview-title]")[0];
    revealWords(heading, { scrollTrigger: { trigger: heading, start: "top 85%", once: true } });

    const frame = q("[data-frame]")[0];
    clipReveal(frame, "top", { duration: 1.3, scrollTrigger: { trigger: frame, start: "top 80%", once: true } });

    const notice = q("[data-notice]");
    if (notice.length) {
      gsap.fromTo(notice, { y: 60, rotate: 6, autoAlpha: 0 }, {
        y: 0, rotate: -1.5, autoAlpha: 1, duration: 1, ease: ease.back,
        scrollTrigger: { trigger: frame, start: "top 55%", once: true },
      });
    }
    const stories = q("[data-headline]");
    if (stories.length) {
      gsap.fromTo(stories, { y: 36, autoAlpha: 0 }, {
        y: 0, autoAlpha: 1, duration: 0.8, stagger: 0.06, ease: ease.out,
        scrollTrigger: { trigger: frame, start: "top 70%", once: true },
      });
    }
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
            <span>{storyMode ? "Top stories" : hasNews ? "Latest headlines" : "Daily edition"}</span>
          </div>
          <div
            className="mt-3 text-center font-serif text-[clamp(3rem,9vw,7rem)] font-[700] leading-none tracking-[-0.05em]"
            style={{ fontVariationSettings: '"opsz" 144, "SOFT" 60, "WONK" 1' }}
          >
            Wrap<span className="italic">Up</span>
          </div>
          <div className="mt-4 border-y-4 border-double border-ink py-2 text-center text-xs font-bold">
            {storyMode
              ? "Each story groups the coverage from several publishers, explained in plain language."
              : hasNews
                ? "Headlines as the publishers wrote them. Not yet summarised; each links to the original story."
                : "Stories from the publishers we read, grouped and explained"}
          </div>

          {storyMode ? (
            <StoryFrontPage stories={stories} categoryNames={categoryNames} />
          ) : hasNews && lead ? (
            <>
              <div className="mt-8 grid gap-8 md:grid-cols-12">
                <LeadStory h={lead} />
                <div className="space-y-4 md:col-span-5 md:border-l md:border-ink/12 md:pl-8">
                  {rest.slice(0, 4).map((h) => (
                    <SmallStory key={h.id} h={h} />
                  ))}
                </div>
              </div>

              {(rest.length > 4 || urdu.length > 0) && (
                <div className="mt-10 grid gap-x-6 gap-y-5 border-t-2 border-ink pt-6 sm:grid-cols-2 lg:grid-cols-4">
                  {rest.slice(4, 8).map((h) => (
                    <SmallStory key={h.id} h={h} size="sm" inGrid />
                  ))}
                </div>
              )}

              {urdu.length > 0 && (
                <div dir="rtl" lang="ur" className="mt-8 grid gap-x-6 gap-y-5 rounded-xl bg-cream p-5 sm:grid-cols-3">
                  {urdu.map((h) => (
                    <SmallStory key={h.id} h={h} size="sm" inGrid />
                  ))}
                </div>
              )}

              <div className="mt-10 flex flex-col gap-5 border-t border-ink/12 pt-6 md:flex-row md:items-center md:justify-between">
                <p className="max-w-xl text-sm text-muted">
                  From {publishers.join(", ")}. Your WrapUp groups coverage like this into stories,
                  explains them, and lays them out around your interests.
                </p>
                <Link href="/signup" className={buttonStyles({ size: "md", withBadge: true, className: "shrink-0 self-start" })}>
                  Build your newspaper
                  <ArrowBadge />
                </Link>
              </div>
            </>
          ) : (
            <>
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
              <div className="absolute inset-x-5 bottom-8 top-[40%] grid place-items-center sm:inset-x-8">
                <div data-notice role="status" className="max-w-md -rotate-[1.5deg] rounded-2xl bg-yellow p-6 shadow-[0_30px_60px_-30px_rgb(23_23_23/0.6)] sm:p-8">
                  <p className="kicker">Stop the press</p>
                  <p className="display mt-3 text-[2rem] leading-[0.98]">The presses aren&apos;t running yet.</p>
                  <p className="mt-3 text-[0.95rem] leading-relaxed text-ink/80">
                    This page only shows real stories from real publishers, and none have been
                    collected yet. Today&apos;s front page will appear here once they are.
                  </p>
                  <Link href="/signup" className={buttonStyles({ size: "md", withBadge: true, className: "mt-6" })}>
                    Build your newspaper
                    <ArrowBadge />
                  </Link>
                </div>
              </div>
            </>
          )}
        </div>
        {hasNews && (
          <p className="mt-4 flex items-center gap-1.5 text-xs text-muted">
            <ArrowUpRight className="size-3.5" /> Headlines open on the publisher&apos;s own site.
          </p>
        )}
      </div>
    </section>
  );
}
