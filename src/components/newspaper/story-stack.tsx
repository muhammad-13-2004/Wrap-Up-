"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw, Sparkles, X } from "lucide-react";
import { TimeAgo } from "@/components/news/time-ago";
import { SaveButton } from "@/components/stories/save-button";
import type { EditionStory, EditionView } from "@/lib/editions/service";
import { cn } from "@/lib/utils";
import { LABELS, type CategoryNames, type Lang } from "./labels";
import { Depth, Headline, Kicker, ReadOriginal, Reasons, Sources, StoryImage, storyHeadline, storySummary } from "./story-parts";

type Props = {
  stories: EditionStory[];
  edition: Pick<EditionView, "readingDepth" | "language">;
  names: CategoryNames;
  lang: Lang;
  savedIds: Set<string>;
};

type CardTheme = {
  surface: string;
  pill: string;
  muted: string;
  border: string;
  halftone: string;
  tilt: string;
};

const CARD_THEMES: CardTheme[] = [
  {
    surface: "bg-yellow text-ink",
    pill: "bg-ink text-paper",
    muted: "text-ink/70",
    border: "border-ink/15",
    halftone: "text-ink/10",
    tilt: "-rotate-[1.5deg]",
  },
  {
    surface: "bg-teal text-ink",
    pill: "bg-ink text-paper",
    muted: "text-ink/75",
    border: "border-ink/15",
    halftone: "text-ink/10",
    tilt: "rotate-[1.75deg]",
  },
  {
    surface: "bg-coral text-ink",
    pill: "bg-ink text-paper",
    muted: "text-ink/75",
    border: "border-ink/15",
    halftone: "text-ink/10",
    tilt: "-rotate-[2deg]",
  },
  {
    surface: "bg-purple text-paper",
    pill: "bg-yellow text-ink",
    muted: "text-paper/75",
    border: "border-paper/20",
    halftone: "text-paper/12",
    tilt: "rotate-[1.5deg]",
  },
  {
    surface: "bg-cream text-ink",
    pill: "bg-ink text-paper",
    muted: "text-muted",
    border: "border-ink/12",
    halftone: "text-ink/8",
    tilt: "-rotate-[1.25deg]",
  },
  {
    surface: "bg-ink text-paper",
    pill: "bg-yellow text-ink",
    muted: "text-paper/70",
    border: "border-paper/20",
    halftone: "text-paper/12",
    tilt: "rotate-[2deg]",
  },
];

const SWIPE_THRESHOLD_PX = 85;
const TAP_SLOP_PX = 8;

/**
 * Interactive stack of differently coloured story cards.
 * Each card displays the title and summary; clicking opens the full details
 * drawer/modal, and swiping (or using Prev/Next) moves through the deck.
 */
export function StoryStack({ stories, edition, names, lang, savedIds }: Props) {
  const L = LABELS[lang];
  const [index, setIndex] = useState(0);
  const [selectedStory, setSelectedStory] = useState<EditionStory | null>(null);
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [exitingDir, setExitingDir] = useState<-1 | 1 | null>(null);

  const pointerRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  const total = stories.length;
  const done = index >= total;
  const visible = stories.slice(index, index + 3);

  const clearExitTimer = useCallback(() => {
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearExitTimer(), [clearExitTimer]);

  const swipeOut = useCallback(
    (dir: -1 | 1) => {
      if (done || exitingDir !== null) return;
      clearExitTimer();
      setExitingDir(dir);
      setDrag({ x: 0, y: 0, active: false });
      exitTimerRef.current = window.setTimeout(() => {
        setIndex((prev) => Math.min(total, prev + 1));
        setExitingDir(null);
      }, 220);
    },
    [clearExitTimer, done, exitingDir, total],
  );

  const goPrev = useCallback(() => {
    if (index <= 0 || exitingDir !== null) return;
    setDrag({ x: 0, y: 0, active: false });
    setIndex((prev) => Math.max(0, prev - 1));
  }, [exitingDir, index]);

  // Keyboard navigation for desktop & accessibility.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (selectedStory) {
        if (e.key === "Escape") setSelectedStory(null);
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        swipeOut(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [goPrev, selectedStory, swipeOut]);

  // Prevent background scrolling when details modal is open.
  useEffect(() => {
    if (!selectedStory) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [selectedStory]);

  const handlePointerDown = (e: React.PointerEvent<HTMLElement>) => {
    if (exitingDir !== null) return;
    // Let buttons/links inside the card handle their own clicks without dragging.
    if ((e.target as HTMLElement).closest("button, a, summary, details")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointerRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      moved: false,
    };
    setDrag({ x: 0, y: 0, active: true });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    const dx = e.clientX - p.startX;
    const dy = e.clientY - p.startY;
    if (Math.hypot(dx, dy) > TAP_SLOP_PX) p.moved = true;
    setDrag({ x: dx, y: dy * 0.22, active: true });
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLElement>, story: EditionStory) => {
    const p = pointerRef.current;
    if (!p || p.id !== e.pointerId) return;
    pointerRef.current = null;

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!p.moved) {
      setDrag({ x: 0, y: 0, active: false });
      setSelectedStory(story);
      return;
    }

    if (Math.abs(drag.x) >= SWIPE_THRESHOLD_PX) {
      swipeOut(drag.x > 0 ? 1 : -1);
    } else {
      setDrag({ x: 0, y: 0, active: false });
    }
  };

  const dragProgress = Math.min(1, Math.abs(drag.x) / (SWIPE_THRESHOLD_PX * 1.4));
  const upcoming = stories.slice(index + 1, index + 3);
  const currentNum = String(Math.min(index + 1, total)).padStart(2, "0");
  const totalNum = String(total).padStart(2, "0");

  return (
    <section className="wrap py-8 sm:py-12" aria-label="Today's story stack">
      <div className="lg:grid lg:grid-cols-12 lg:items-center lg:gap-8 xl:gap-10">
        {/* Left desktop editorial graphic & deck counter */}
        <aside aria-hidden className="hidden lg:col-span-3 lg:flex lg:flex-col lg:items-start lg:gap-6">
          <div className="relative w-full overflow-hidden rounded-[1.5rem] bg-cream p-6 ring-1 ring-ink/10">
            <div className="halftone absolute -right-5 -top-5 size-28 rounded-full text-ink/12" />
            <div className="absolute -bottom-6 -left-6 size-20 rounded-full bg-yellow/80" />
            <p className="kicker relative text-muted">Edition deck</p>
            <div className="relative mt-2 flex items-baseline gap-2">
              <span className="display numeral-outline text-[4.5rem] leading-none text-ink">{currentNum}</span>
              <span className="text-lg font-extrabold text-muted">/ {totalNum}</span>
            </div>
            <div className="relative mt-4 h-2 w-full overflow-hidden rounded-full bg-ink/10">
              <div
                className="h-full rounded-full bg-ink transition-[width] duration-300"
                style={{ width: `${total > 0 ? Math.min(100, ((index + 1) / total) * 100) : 0}%` }}
              />
            </div>
            <p className={cn("relative mt-4 text-xs font-bold text-ink/70", lang === "ur" && "font-urdu text-sm")}>
              {L.keyboardHint}
            </p>
          </div>

          {/* Geometric editorial accent blocks */}
          <div className="flex w-full items-center gap-3">
            <div className="relative h-16 flex-1 overflow-hidden rounded-2xl bg-teal ring-1 ring-ink/10">
              <div className="halftone-fine absolute inset-0 text-ink/20" />
            </div>
            <div className="grid size-16 shrink-0 place-items-center rounded-2xl bg-coral ring-1 ring-ink/10">
              <span className="size-6 rounded-full bg-yellow ring-2 ring-ink/15" />
            </div>
          </div>
        </aside>

        {/* Center stack (unchanged on mobile, wider on desktop) */}
        <div className="mx-auto w-full max-w-xl lg:col-span-6 lg:max-w-none">
          {/* Stack area */}
          <div className="relative min-h-[27rem] select-none sm:min-h-[30rem] lg:min-h-[32rem]">
          {done ? (
            <div className="flex min-h-[27rem] flex-col items-center justify-center rounded-[1.75rem] bg-ink p-8 text-center text-paper shadow-[0_28px_60px_-30px_rgb(23_23_23/0.45)] ring-1 ring-ink/15 sm:min-h-[30rem] lg:min-h-[32rem]">
              <span className="grid size-12 place-items-center rounded-full bg-yellow text-ink">
                <Sparkles className="size-6" />
              </span>
              <h2 className={cn("display mt-5 text-[2rem] leading-[1.05]", lang === "ur" && "font-urdu text-[1.9rem] leading-[1.8] tracking-normal")}>
                {L.caughtUp}
              </h2>
              <p className={cn("mt-3 max-w-sm text-paper/75", lang === "ur" && "font-urdu leading-[2]")}>
                {L.caughtUpNote}
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => setIndex(0)}
                  className="inline-flex items-center gap-2 rounded-full bg-yellow px-5 py-2.5 text-sm font-bold text-ink transition-colors hover:bg-yellow-deep"
                >
                  <RotateCcw className="size-4" />
                  <span className={cn(lang === "ur" && "font-urdu")}>{L.startOver}</span>
                </button>
                <button
                  type="button"
                  onClick={goPrev}
                  className="inline-flex items-center gap-2 rounded-full bg-paper/12 px-5 py-2.5 text-sm font-bold text-paper transition-colors hover:bg-paper/20"
                >
                  <ArrowLeft className="size-4 rtl:rotate-180" />
                  <span className={cn(lang === "ur" && "font-urdu")}>{L.prevCard}</span>
                </button>
              </div>
            </div>
          ) : (
            // Render back-to-front so the top card sits highest in DOM order.
            [...visible].reverse().map((story, revIdx) => {
              const offset = visible.length - 1 - revIdx;
              const isTop = offset === 0;
              const cardIndex = index + offset;
              const theme = CARD_THEMES[cardIndex % CARD_THEMES.length];
              const headline = storyHeadline(story, lang);
              const summary = storySummary(story, lang);
              const categoryLabel = story.category
                ? ((lang === "ur" ? names.ur[story.category] : names.en[story.category]) ?? story.categoryName)
                : null;

              let transformStyle: React.CSSProperties | undefined;
              if (isTop) {
                if (exitingDir !== null) {
                  transformStyle = {
                    transform: `translate3d(${exitingDir * 440}px, 24px, 0) rotate(${exitingDir * 14}deg)`,
                    opacity: 0,
                    transition: "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out",
                  };
                } else if (drag.active) {
                  transformStyle = {
                    transform: `translate3d(${drag.x}px, ${drag.y}px, 0) rotate(${drag.x * 0.038}deg)`,
                    transition: "none",
                  };
                } else {
                  transformStyle = {
                    transform: "translate3d(0, 0, 0) rotate(0deg)",
                    transition: "transform 300ms cubic-bezier(0.22, 1, 0.36, 1)",
                  };
                }
              } else {
                const lift = drag.active ? dragProgress : exitingDir !== null ? 1 : 0;
                const scale = 1 - offset * 0.045 + lift * 0.045;
                const translateY = offset * 14 - lift * 14;
                transformStyle = {
                  transform: `translate3d(0, ${translateY}px, 0) scale(${scale})`,
                  transition: drag.active ? "none" : "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                };
              }

              return (
                <article
                  key={story.id}
                  style={transformStyle}
                  onPointerDown={isTop ? handlePointerDown : undefined}
                  onPointerMove={isTop ? handlePointerMove : undefined}
                  onPointerUp={isTop ? (e) => handlePointerEnd(e, story) : undefined}
                  onPointerCancel={isTop ? (e) => handlePointerEnd(e, story) : undefined}
                  aria-hidden={!isTop}
                  className={cn(
                    "absolute inset-0 flex flex-col justify-between overflow-hidden rounded-[1.75rem] p-6 shadow-[0_28px_60px_-28px_rgb(23_23_23/0.42)] ring-1 ring-ink/12 sm:p-8",
                    theme.surface,
                    !isTop && theme.tilt,
                    isTop ? "z-30 cursor-grab touch-pan-y active:cursor-grabbing" : offset === 1 ? "z-20 pointer-events-none" : "z-10 pointer-events-none",
                  )}
                >
                  {/* Subtle editorial halftone accent */}
                  <div aria-hidden className={cn("halftone pointer-events-none absolute -right-6 -top-6 size-36 rounded-full opacity-70", theme.halftone)} />

                  {/* Top row: category, time, counter, save */}
                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {categoryLabel && (
                        <span
                          lang={lang === "ur" ? "ur" : undefined}
                          className={cn(
                            "rounded-full px-3 py-1 font-extrabold",
                            theme.pill,
                            lang === "ur" ? "text-[0.8rem] leading-[1.7]" : "text-[0.68rem] uppercase tracking-[0.12em]",
                          )}
                        >
                          {categoryLabel}
                        </span>
                      )}
                      <TimeAgo iso={story.lastPublishedAt} lang={lang} className={cn("text-xs font-bold", theme.muted)} />
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={cn("text-xs font-extrabold tabular-nums", theme.muted)}>
                        {cardIndex + 1} / {total}
                      </span>
                      <span className="rounded-full bg-paper/90 text-ink shadow-xs">
                        <SaveButton storyId={story.id} initialSaved={savedIds.has(story.id)} signedIn />
                      </span>
                    </div>
                  </div>

                  {/* Center: simple Title + Summary */}
                  <div className="relative my-auto py-5">
                    <h2
                      dir={headline.dir}
                      lang={headline.lang}
                      className={cn(
                        headline.lang === "ur"
                          ? "font-urdu text-[clamp(1.6rem,4vw,2.2rem)] leading-[1.85]"
                          : "display text-[clamp(1.7rem,4vw,2.45rem)] leading-[1.04]",
                      )}
                    >
                      {headline.text}
                    </h2>

                    {summary ? (
                      <p
                        dir={summary.dir}
                        lang={summary.lang}
                        className={cn(
                          "mt-4 line-clamp-5 text-[1rem] sm:text-[1.06rem]",
                          summary.lang === "ur" ? "font-urdu leading-[2]" : "leading-relaxed",
                          theme.muted,
                        )}
                      >
                        {summary.text}
                      </p>
                    ) : (
                      <p className={cn("mt-4 text-sm font-semibold", theme.muted, lang === "ur" && "font-urdu")}>
                        {L.notSummarised}
                      </p>
                    )}
                  </div>

                  {/* Bottom bar: click for details & swipe hint */}
                  <div className={cn("relative flex items-center justify-between gap-3 border-t pt-4 text-xs font-bold", theme.border, theme.muted)}>
                    <button
                      type="button"
                      onClick={() => setSelectedStory(story)}
                      className={cn(
                        "inline-flex items-center gap-1.5 underline decoration-current/40 underline-offset-4 hover:decoration-current",
                        lang === "ur" && "font-urdu text-sm no-underline",
                      )}
                    >
                      <span>{L.tapForDetails}</span>
                      <ArrowRight className="size-3.5 rtl:rotate-180" />
                    </button>
                    <span className={cn(lang === "ur" && "font-urdu text-sm")}>{L.swipeHint}</span>
                  </div>
                </article>
              );
            })
          )}
        </div>

        {/* Navigation controls */}
        <div className="mt-8 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={goPrev}
            disabled={index === 0 || exitingDir !== null}
            className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-bold ring-2 ring-ink/15 transition-colors hover:bg-ink hover:text-paper hover:ring-ink disabled:pointer-events-none disabled:opacity-35"
          >
            <ArrowLeft className="size-4 rtl:rotate-180" />
            <span className={cn(lang === "ur" && "font-urdu")}>{L.prevCard}</span>
          </button>

          {/* Compact progress indicator */}
          <div className="flex items-center gap-1.5" aria-label={`Story ${Math.min(index + 1, total)} of ${total}`}>
            {total <= 12 ? (
              stories.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Go to story ${i + 1}`}
                  onClick={() => setIndex(i)}
                  className={cn(
                    "h-2 rounded-full transition-all",
                    i === index ? "w-6 bg-ink" : i < index ? "w-2 bg-ink/40" : "w-2 bg-ink/15 hover:bg-ink/30",
                  )}
                />
              ))
            ) : (
              <span className="text-sm font-bold tabular-nums text-muted">
                {Math.min(index + 1, total)} / {total}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => swipeOut(-1)}
            disabled={done || exitingDir !== null}
            className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-bold text-paper transition-colors hover:bg-ink-soft disabled:pointer-events-none disabled:opacity-35"
          >
            <span className={cn(lang === "ur" && "font-urdu")}>{L.nextCard}</span>
            <ArrowRight className="size-4 rtl:rotate-180" />
          </button>
        </div>
        </div>

        {/* Right desktop "Up next" preview cards & editorial graphic */}
        <aside className="hidden lg:col-span-3 lg:flex lg:flex-col lg:gap-4" aria-label={L.upNext}>
          <div className="flex items-center justify-between">
            <p className={cn("kicker text-muted", lang === "ur" && "font-urdu text-sm normal-case tracking-normal")}>{L.upNext}</p>
            <span className="size-2.5 rounded-full bg-coral" aria-hidden />
          </div>

          {upcoming.length > 0 ? (
            <div className="space-y-3">
              {upcoming.map((nextStory, idx) => {
                const nextIdx = index + 1 + idx;
                const nextTheme = CARD_THEMES[nextIdx % CARD_THEMES.length];
                const nextHeadline = storyHeadline(nextStory, lang);
                return (
                  <button
                    key={nextStory.id}
                    type="button"
                    onClick={() => setIndex(nextIdx)}
                    className={cn(
                      "group relative block w-full overflow-hidden rounded-2xl p-4 text-left ring-1 ring-ink/10 transition-transform duration-200 hover:-translate-y-0.5",
                      nextTheme.surface,
                      idx === 0 ? "rotate-[1deg]" : "-rotate-[1deg]",
                    )}
                  >
                    <div aria-hidden className={cn("halftone pointer-events-none absolute -bottom-4 -right-4 size-16 rounded-full opacity-60", nextTheme.halftone)} />
                    <span className={cn("relative text-[0.68rem] font-extrabold tabular-nums", nextTheme.muted)}>
                      #{String(nextIdx + 1).padStart(2, "0")}
                    </span>
                    <p
                      dir={nextHeadline.dir}
                      lang={nextHeadline.lang}
                      className={cn(
                        "relative mt-1.5 line-clamp-3 font-bold",
                        nextHeadline.lang === "ur" ? "font-urdu text-right text-sm leading-[1.9]" : "font-serif text-[0.98rem] leading-snug",
                      )}
                    >
                      {nextHeadline.text}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-2xl bg-purple p-5 text-paper ring-1 ring-ink/10">
              <div aria-hidden className="halftone absolute -right-4 -top-4 size-20 rounded-full text-paper/15" />
              <p className={cn("relative font-serif text-lg font-semibold leading-snug", lang === "ur" && "font-urdu text-right leading-[1.9]")}>
                {L.caughtUp}
              </p>
            </div>
          )}

          {/* Editorial halftone pill bar */}
          <div aria-hidden className="relative h-14 overflow-hidden rounded-2xl bg-yellow ring-1 ring-ink/10">
            <div className="halftone absolute inset-0 text-ink/15" />
            <div className="absolute right-4 top-1/2 size-7 -translate-y-1/2 rounded-full bg-ink" />
            <div className="absolute right-12 top-1/2 size-5 -translate-y-1/2 rounded-full bg-coral" />
          </div>
        </aside>
      </div>

      {/* Story details modal */}
      {selectedStory && (
        <StoryDetailsDialog
          story={selectedStory}
          edition={edition}
          names={names}
          lang={lang}
          saved={savedIds.has(selectedStory.id)}
          onClose={() => setSelectedStory(null)}
        />
      )}
    </section>
  );
}

function StoryDetailsDialog({
  story,
  edition,
  names,
  lang,
  saved,
  onClose,
}: {
  story: EditionStory;
  edition: Pick<EditionView, "readingDepth" | "language">;
  names: CategoryNames;
  lang: Lang;
  saved: boolean;
  onClose: () => void;
}) {
  const L = LABELS[lang];
  const summary = storySummary(story, lang);
  const detailDepth = edition.readingDepth === "quick" ? "balanced" : edition.readingDepth;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="story-dialog-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative max-h-[90dvh] w-full max-w-2xl overflow-y-auto rounded-t-[1.75rem] bg-paper p-6 text-ink shadow-2xl ring-1 ring-ink/10 sm:rounded-[1.75rem] sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <Kicker story={story} names={names} lang={lang} className="min-w-0 pt-1" />
          <div className="flex shrink-0 items-center gap-2">
            <SaveButton storyId={story.id} initialSaved={saved} signedIn />
            <button
              type="button"
              onClick={onClose}
              aria-label={L.closeDetails}
              className="grid size-10 place-items-center rounded-full bg-ink/6 text-ink transition-colors hover:bg-ink hover:text-paper"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div id="story-dialog-title" className="mt-4">
          <Headline
            story={story}
            lang={lang}
            link={false}
            as="h2"
            className="display text-[clamp(1.65rem,3.8vw,2.4rem)] leading-[1.06]"
          />
        </div>

        {story.imageUrl && <StoryImage story={story} className="mt-5 aspect-[16/9]" />}

        {summary ? (
          <p
            dir={summary.dir}
            lang={summary.lang}
            className={cn(
              "mt-5 text-[1.05rem] text-ink/85",
              summary.lang === "ur" ? "font-urdu leading-[2.1]" : "leading-relaxed",
            )}
          >
            {summary.text}
          </p>
        ) : (
          <p className={cn("mt-5 text-sm font-semibold text-muted", lang === "ur" && "font-urdu")}>
            {L.notSummarised}
          </p>
        )}

        <Depth story={story} depth={detailDepth} lang={lang} />
        <Sources story={story} lang={lang} className="mt-5" />

        <div className="mt-3">
          <Reasons story={story} lang={lang} />
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-ink/12 pt-5">
          <Link
            href={`/story/${story.id}`}
            className="group inline-flex items-center gap-2 rounded-full bg-yellow px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-yellow-deep"
          >
            <span className={cn(lang === "ur" && "font-urdu")}>{L.fullStory}</span>
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180" />
          </Link>
          <ReadOriginal story={story} lang={lang} />
        </div>
      </div>
    </div>
  );
}
