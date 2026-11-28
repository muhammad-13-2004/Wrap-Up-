"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { PublisherImage } from "@/components/news/publisher-image";
import { TimeAgo } from "@/components/news/time-ago";
import type { StoryCard } from "@/lib/news/queries";
import { cn } from "@/lib/utils";

/**
 * Front page built from grouped, AI-summarised stories. Every story shows
 * which publishers reported it, each linking to the original article, and
 * the summary is labelled as AI-written from those reports.
 */

function SourcesLine({ story, className }: { story: StoryCard; className?: string }) {
  const byPublisher = new Map<string, string>();
  for (const s of story.sources) if (!byPublisher.has(s.publisher)) byPublisher.set(s.publisher, s.url);
  const shown = [...byPublisher.entries()].slice(0, 3);
  const more = byPublisher.size - shown.length;
  return (
    <p className={cn("text-[0.8rem] leading-relaxed text-muted", className)}>
      Reported by{" "}
      {shown.map(([publisher, url], i) => (
        <span key={publisher}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="font-bold text-ink underline decoration-ink/25 underline-offset-2 hover:decoration-coral">
            {publisher}
            <span className="sr-only"> (opens original article)</span>
          </a>
          {i < shown.length - 1 ? ", " : ""}
        </span>
      ))}
      {more > 0 && ` + ${more} more`}
    </p>
  );
}

function Kicker({ story, categoryNames }: { story: StoryCard; categoryNames: Record<string, string> }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 text-[0.7rem] font-extrabold uppercase tracking-[0.12em]">
      <span className="text-coral-deep">{(story.category && categoryNames[story.category]) || "News"}</span>
      <span aria-hidden className="size-1 rounded-full bg-current opacity-30" />
      <TimeAgo iso={story.lastPublishedAt} className="font-bold normal-case tracking-normal text-muted" />
      {story.publisherCount > 1 && (
        <>
          <span aria-hidden className="size-1 rounded-full bg-current opacity-30" />
          <span className="font-bold normal-case tracking-normal text-muted">{story.publisherCount} outlets</span>
        </>
      )}
    </p>
  );
}

export function StoryFrontPage({ stories, categoryNames }: { stories: StoryCard[]; categoryNames: Record<string, string> }) {
  const [lead, ...rest] = stories;
  const side = rest.slice(0, 3);
  const bottom = rest.slice(3, 7);

  return (
    <>
      <div className="mt-8 grid gap-8 md:grid-cols-12">
        <article data-headline className="md:col-span-7">
          <PublisherImage src={lead.imageUrl} className="aspect-[16/9] rounded-lg" />
          <div className="mt-4">
            <Kicker story={lead} categoryNames={categoryNames} />
          </div>
          <h3 className="display mt-2 text-[clamp(1.8rem,3.6vw,2.8rem)] leading-[1]"><Link href={`/story/${lead.id}`} className="decoration-coral decoration-2 underline-offset-[0.18em] hover:underline">{lead.headline}</Link></h3>
          {lead.summaryEn && <p className="mt-3 leading-relaxed text-ink/80">{lead.summaryEn}</p>}
          <SourcesLine story={lead} className="mt-3" />
        </article>

        <div className="space-y-5 md:col-span-5 md:border-l md:border-ink/12 md:pl-8">
          {side.map((s) => (
            <article data-headline key={s.id} className="border-t border-ink/12 pt-4 first:border-t-0 first:pt-0">
              <Kicker story={s} categoryNames={categoryNames} />
              <h3 className="mt-1.5 font-serif text-[1.3rem] font-[620] leading-[1.15] tracking-[-0.01em]"><Link href={`/story/${s.id}`} className="decoration-coral decoration-2 underline-offset-[0.18em] hover:underline">{s.headline}</Link></h3>
              {s.summaryEn && <p className="mt-2 line-clamp-3 text-[0.92rem] leading-relaxed text-ink/75">{s.summaryEn}</p>}
              <SourcesLine story={s} className="mt-2" />
            </article>
          ))}
        </div>
      </div>

      {bottom.length > 0 && (
        <div className="mt-10 grid gap-x-6 gap-y-6 border-t-2 border-ink pt-6 sm:grid-cols-2 lg:grid-cols-4">
          {bottom.map((s) => (
            <article data-headline key={s.id}>
              <Kicker story={s} categoryNames={categoryNames} />
              <h3 className="mt-1.5 font-serif text-[1.1rem] font-[620] leading-[1.2]"><Link href={`/story/${s.id}`} className="decoration-coral decoration-2 underline-offset-[0.18em] hover:underline">{s.headline}</Link></h3>
              <SourcesLine story={s} className="mt-2" />
            </article>
          ))}
        </div>
      )}

      {lead.summaryUr && (
        <div dir="rtl" lang="ur" className="mt-8 rounded-xl bg-cream p-5">
          <p className="font-sans text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-muted" dir="ltr">
            Lead story in Urdu
          </p>
          <p className="mt-2 text-[1.1rem] leading-[2.1]">{lead.summaryUr}</p>
        </div>
      )}

      <p className="mt-6 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <Sparkles className="mt-0.5 size-3.5 shrink-0" />
        Summaries are written by WrapUp&apos;s AI using only what the linked publishers reported. Claims are
        attributed, and several outlets repeating one report isn&apos;t treated as confirmation.
      </p>
    </>
  );
}
