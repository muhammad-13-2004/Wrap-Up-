import Link from "next/link";
import { Languages, SlidersHorizontal } from "lucide-react";
import { InstallApp } from "@/components/pwa/pwa-parts";
import type { EditionStory, EditionView } from "@/lib/editions/service";
import { cn } from "@/lib/utils";
import { Greeting, LocalTime, LongDate, NewspaperMotion, RefreshButton, Weekday } from "./client-parts";
import { LABELS, type CategoryNames, type Lang } from "./labels";
import { StoryStack } from "./story-stack";

type Props = { edition: EditionView; names: CategoryNames; lang: Lang; firstName: string | null; savedIds: Set<string> };

/** Collects all stories in the edition in order, deduplicated by id. */
function collectEditionStories(edition: EditionView): EditionStory[] {
  const seen = new Set<string>();
  const all: EditionStory[] = [];
  const candidates = [
    edition.lead,
    ...edition.briefing,
    ...edition.sections.flatMap((s) => s.stories),
    ...edition.mustKnow,
  ];
  for (const story of candidates) {
    if (!story || seen.has(story.id)) continue;
    seen.add(story.id);
    all.push(story);
  }
  return all;
}

function LanguageSwitch({ lang }: { lang: Lang }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-ink/6 p-1" role="group" aria-label="Edition language">
      <Languages aria-hidden className="ml-2 size-4 text-muted" />
      {(["en", "ur"] as const).map((l) => (
        <Link
          key={l}
          href={`/newspaper?lang=${l}`}
          aria-current={lang === l ? "true" : undefined}
          lang={l === "ur" ? "ur" : undefined}
          className={cn(
            "rounded-full px-3 py-1 text-sm font-bold transition-colors",
            l === "ur" && "leading-[1.6]",
            lang === l ? "bg-ink text-paper" : "text-ink/70 hover:text-ink",
          )}
        >
          {l === "en" ? "English" : "اردو"}
        </Link>
      ))}
    </div>
  );
}

export function Newspaper({ edition, names, lang, firstName, savedIds }: Props) {
  const L = LABELS[lang];
  const stories = collectEditionStories(edition);
  const empty = stories.length === 0;

  return (
    <NewspaperMotion>
      {/* Masthead */}
      <header className="border-b-[3px] border-double border-ink">
        <div className="wrap pb-8 pt-8 sm:pt-12">
          <div data-masthead-part className="flex flex-wrap items-center justify-between gap-3 text-[0.72rem] font-bold uppercase tracking-[0.14em] text-muted">
            <span className={cn(lang === "ur" && "font-urdu text-sm normal-case tracking-normal")}>
              <LongDate lang={lang} />
            </span>
            <span>WrapUp · Daily edition</span>
          </div>
          <h1
            data-edition-title
            data-intro
            dir={lang === "ur" ? "rtl" : undefined}
            lang={lang === "ur" ? "ur" : undefined}
            className={cn(
              "mt-4",
              lang === "ur" ? "font-urdu text-[clamp(2.2rem,7vw,4.5rem)] leading-[1.7]" : "display text-[clamp(2.8rem,8.5vw,7rem)]",
            )}
          >
            {lang === "ur" ? (
              <>
                آپ کا <Weekday lang="ur" /> ایڈیشن
              </>
            ) : (
              <>
                Your <Weekday lang="en" /> <em className="font-[440]">Edition</em>
              </>
            )}
          </h1>
          <p data-masthead-part className={cn("mt-4 max-w-2xl text-lg text-ink/75", lang === "ur" && "font-urdu leading-[2]")} dir={lang === "ur" ? "rtl" : undefined}>
            <Greeting name={firstName} lang={lang} />{lang === "ur" ? "۔ " : ". "}{L.tagline}
          </p>
          <div data-masthead-part className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm font-semibold">
            <span>{L.minRead(edition.readingMinutes)}</span>
            <span aria-hidden className="size-1 rounded-full bg-ink/30" />
            <span>{L.stories(edition.storyCount)}</span>
            <span aria-hidden className="size-1 rounded-full bg-ink/30" />
            <span>{L.sources(edition.sourceCount)}</span>
            <span className="grow" />
            <LanguageSwitch lang={lang} />
          </div>
        </div>
      </header>

      {empty ? (
        <section className="wrap py-16">
          <div role="status" className="max-w-xl -rotate-1 rounded-2xl bg-yellow p-6 sm:p-8">
            <p className="kicker">Stop the press</p>
            <p className="display mt-3 text-[2rem] leading-[0.98]">Not enough of today&apos;s stories match your interests yet.</p>
            <p className="mt-3 leading-relaxed text-ink/80">
              Your edition is built only from stories that fit what you follow. Add a few more interests, or
              check back after the next news update.
            </p>
            <Link href="/preferences" className="mt-5 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-sm font-bold text-paper">
              <SlidersHorizontal className="size-4" /> Adjust preferences
            </Link>
          </div>
        </section>
      ) : (
        <StoryStack stories={stories} edition={edition} names={names} lang={lang} savedIds={savedIds} />
      )}

      {/* Edition footer */}
      <footer className="border-t-[3px] border-double border-ink bg-paper">
        <div className="wrap flex flex-col gap-6 py-8 md:flex-row md:items-center md:justify-between">
          <dl className="grid grid-cols-3 gap-6 text-sm sm:flex sm:gap-10">
            <div>
              <dt className="kicker text-muted">Stories</dt>
              <dd className="display mt-1 text-[2rem]">{edition.storyCount}</dd>
            </div>
            <div>
              <dt className="kicker text-muted">Sources</dt>
              <dd className="display mt-1 text-[2rem]">{edition.sourceCount}</dd>
            </div>
            <div>
              <dt className="kicker text-muted">Printed</dt>
              <dd className="display mt-1 text-[2rem]">
                <LocalTime iso={edition.generatedAt} />
              </dd>
            </div>
          </dl>
          <div className="flex flex-wrap items-center gap-3">
            <RefreshButton availableAt={edition.refreshAvailableAt} />
            <InstallApp />
            <Link href="/preferences" className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-ink/70 hover:text-ink">
              <SlidersHorizontal className="size-4" /> Preferences
            </Link>
          </div>
        </div>
        <p className="wrap pb-8 text-xs leading-relaxed text-muted">
          Built from stories reported by the publishers linked above. Summaries are written by WrapUp&apos;s AI using
          only those reports; claims are attributed, and repeated reports aren&apos;t treated as confirmation.
        </p>
      </footer>
    </NewspaperMotion>
  );
}
