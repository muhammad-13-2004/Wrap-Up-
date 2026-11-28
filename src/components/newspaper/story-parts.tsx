import Link from "next/link";
import { Fragment } from "react";
import { ArrowUpRight } from "lucide-react";
import { PublisherImage } from "@/components/news/publisher-image";
import { TimeAgo } from "@/components/news/time-ago";
import type { EditionStory } from "@/lib/editions/service";
import { cn } from "@/lib/utils";
import { categoryTag, LABELS, type CategoryNames, type Lang } from "./labels";

/** Headline in the reader's language: the original Urdu source headline when reading in Urdu. */
export function storyHeadline(story: EditionStory, lang: Lang) {
  if (lang === "ur" && story.headlineUr) return { text: story.headlineUr, dir: "rtl" as const, lang: "ur" };
  return { text: story.headline, dir: "ltr" as const, lang: "en" };
}

/** Summary in the reader's language, falling back to English when no Urdu summary exists. */
export function storySummary(story: EditionStory, lang: Lang) {
  if (lang === "ur" && story.summaryUr) return { text: story.summaryUr, dir: "rtl" as const, lang: "ur" };
  return story.summaryEn ? { text: story.summaryEn, dir: "ltr" as const, lang: "en" } : null;
}

export function Kicker({ story, names, lang, className }: { story: EditionStory; names: CategoryNames; lang: Lang; className?: string }) {
  const label = story.category ? (lang === "ur" ? names.ur[story.category] : names.en[story.category]) ?? story.categoryName : null;
  // Distinct publishers: several articles from one outlet are still one outlet.
  const outlets = new Set(story.sources.map((s) => s.publisher)).size;
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      {label && (
        <span
          lang={lang === "ur" ? "ur" : undefined}
          className={cn(
            "rounded-full px-2.5 py-0.5 font-extrabold",
            lang === "ur" ? "text-[0.8rem] leading-[1.9]" : "text-[0.66rem] uppercase tracking-[0.12em]",
            categoryTag(story.category, names.order),
          )}
        >
          {label}
        </span>
      )}
      <TimeAgo iso={story.lastPublishedAt} lang={lang} className="text-xs font-semibold text-muted" />
      {outlets > 1 && (
        <span className="text-xs font-semibold text-muted">
          · <bdi>{outlets}</bdi> {lang === "ur" ? "ذرائع" : "outlets"}
        </span>
      )}
    </div>
  );
}

export function Sources({ story, lang, className }: { story: EditionStory; lang: Lang; className?: string }) {
  const L = LABELS[lang];
  const byPublisher = new Map<string, string>();
  for (const s of story.sources) if (!byPublisher.has(s.publisher)) byPublisher.set(s.publisher, s.url);
  const shown = [...byPublisher.entries()].slice(0, 3);
  const more = byPublisher.size - shown.length;
  return (
    <p dir={lang === "ur" ? "rtl" : undefined} className={cn("text-[0.8rem] leading-relaxed text-muted", lang === "ur" && "font-urdu leading-[2]", className)}>
      {L.reportedBy}{" "}
      {shown.map(([publisher, url], i) => (
        <Fragment key={publisher}>
          {/* Publisher names stay left-to-right; the separator follows the line's direction. */}
          <bdi dir="ltr" className="font-sans">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-ink underline decoration-ink/25 underline-offset-2 hover:decoration-coral"
            >
              {publisher}
              <span className="sr-only"> (opens the original article)</span>
            </a>
          </bdi>
          {i < shown.length - 1 ? (lang === "ur" ? "، " : ", ") : ""}
        </Fragment>
      ))}
      {more > 0 && ` ${L.more(more)}`}
    </p>
  );
}

export function ReadOriginal({ story, lang }: { story: EditionStory; lang: Lang }) {
  const first = story.sources[0];
  if (!first) return null;
  return (
    <a
      href={first.url}
      target="_blank"
      rel="noopener noreferrer"
      className="group inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-paper transition-colors hover:bg-ink-soft"
    >
      <span className={cn(lang === "ur" && "font-urdu")}>{LABELS[lang].readAt(first.publisher)}</span>
      <ArrowUpRight className="size-4 transition-[rotate] duration-300 group-hover:rotate-45" />
    </a>
  );
}

export function Reasons({ story, lang }: { story: EditionStory; lang: Lang }) {
  if (!story.reasons.length) return null;
  return (
    <details className="group text-xs text-muted">
      <summary className={cn("cursor-pointer list-none font-semibold underline decoration-dotted underline-offset-2 hover:text-ink", lang === "ur" && "font-urdu")}>
        {LABELS[lang].why}
      </summary>
      <ul className="mt-2 flex flex-wrap gap-1.5" dir="ltr">
        {story.reasons.map((r) => (
          <li key={r} className="rounded-full bg-ink/6 px-2.5 py-1 font-semibold text-ink/80">
            {r}
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Extra detail by reading depth: balanced adds "why it matters"; in-depth adds the rest. */
export function Depth({ story, depth, lang }: { story: EditionStory; depth: "quick" | "balanced" | "in_depth"; lang: Lang }) {
  const L = LABELS[lang];
  // These fields are written in English; Urdu readers see them only in in-depth mode, labelled in Urdu.
  if (depth === "quick" || !story.processed) return null;
  return (
    <div className="mt-4 space-y-4 text-[0.95rem] leading-relaxed">
      {story.whyItMatters && (
        <div className="border-l-4 border-yellow pl-3" dir="ltr">
          <p className={cn("kicker text-ink/70", lang === "ur" && "font-urdu text-sm normal-case tracking-normal")}>{L.whyItMatters}</p>
          <p className="mt-1 text-ink/85">{story.whyItMatters}</p>
        </div>
      )}
      {depth === "in_depth" && (
        <div className="grid gap-4 sm:grid-cols-2" dir="ltr">
          {story.whatHappened.length > 0 && (
            <div>
              <p className={cn("kicker text-ink/70", lang === "ur" && "font-urdu text-sm normal-case tracking-normal")}>{L.whatHappened}</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink/85">
                {story.whatHappened.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {story.keyTakeaways.length > 0 && (
            <div>
              <p className={cn("kicker text-ink/70", lang === "ur" && "font-urdu text-sm normal-case tracking-normal")}>{L.takeaways}</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink/85">
                {story.keyTakeaways.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
          {story.unknowns.length > 0 && (
            <div className="sm:col-span-2">
              <p className={cn("kicker text-ink/70", lang === "ur" && "font-urdu text-sm normal-case tracking-normal")}>{L.unknowns}</p>
              <ul className="mt-1.5 list-disc space-y-1 pl-5 text-ink/75">
                {story.unknowns.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function StoryImage({ story, className }: { story: EditionStory; className?: string }) {
  return <PublisherImage src={story.imageUrl} className={cn("rounded-xl", className)} />;
}

export function Headline({
  story,
  lang,
  className,
  as: Tag = "h3",
  link = true,
}: {
  story: EditionStory;
  lang: Lang;
  className?: string;
  as?: "h1" | "h2" | "h3";
  /** Link the headline to the full story page. */
  link?: boolean;
}) {
  const h = storyHeadline(story, lang);
  return (
    <Tag dir={h.dir} lang={h.lang} className={cn(h.lang === "ur" ? "font-urdu leading-[1.9]" : "font-serif", className)}>
      {link ? (
        <Link
          href={`/story/${story.id}`}
          className="decoration-coral decoration-2 underline-offset-[0.18em] hover:underline focus-visible:underline"
        >
          {h.text}
        </Link>
      ) : (
        h.text
      )}
    </Tag>
  );
}

export function Summary({ story, lang, className, clamp }: { story: EditionStory; lang: Lang; className?: string; clamp?: boolean }) {
  const s = storySummary(story, lang);
  if (!s) {
    return <p className={cn("text-xs font-semibold text-muted", lang === "ur" && "font-urdu", className)}>{LABELS[lang].notSummarised}</p>;
  }
  return (
    <p
      dir={s.dir}
      lang={s.lang}
      className={cn("text-ink/80", s.lang === "ur" ? "font-urdu leading-[2.1]" : "leading-relaxed", clamp && "line-clamp-3", className)}
    >
      {s.text}
    </p>
  );
}
