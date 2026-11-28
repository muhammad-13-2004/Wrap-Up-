import Link from "next/link";
import { ArrowRight, Languages, SlidersHorizontal } from "lucide-react";
import { InstallApp } from "@/components/pwa/pwa-parts";
import { SaveButton } from "@/components/stories/save-button";
import type { EditionSection, EditionStory, EditionView } from "@/lib/editions/service";
import { cn } from "@/lib/utils";
import { Greeting, LocalTime, LongDate, NewspaperMotion, RefreshButton, Weekday } from "./client-parts";
import { categoryTag, LABELS, type CategoryNames, type Lang } from "./labels";
import { Depth, Headline, Kicker, ReadOriginal, Reasons, Sources, StoryImage, Summary } from "./story-parts";

type Props = { edition: EditionView; names: CategoryNames; lang: Lang; firstName: string | null; savedIds: Set<string> };

function sectionTitle(section: EditionSection, names: CategoryNames, lang: Lang) {
  const L = LABELS[lang];
  if (section.kind === "place") return section.key === "pakistan" ? L.pakistan : section.key === "global" ? L.global : L.moreSection;
  const name = lang === "ur" ? (names.ur[section.key] ?? names.en[section.key]) : names.en[section.key];
  return L.topicSection(name ?? section.title);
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

function LeadStory({ story, edition, names, lang, saved }: { story: EditionStory; edition: EditionView; names: CategoryNames; lang: Lang; saved: boolean }) {
  return (
    <section data-reveal className="wrap grid gap-8 py-10 lg:grid-cols-12 lg:gap-12 lg:py-14" aria-labelledby="lead-title">
      <StoryImage story={story} className="aspect-[16/10] lg:col-span-7" />
      <div className="flex flex-col justify-center lg:col-span-5">
        <p className={cn("kicker text-coral-deep", lang === "ur" && "font-urdu text-base normal-case tracking-normal")}>{LABELS[lang].lead}</p>
        <Kicker story={story} names={names} lang={lang} className="mt-3" />
        <div id="lead-title">
          <Headline story={story} lang={lang} className="display mt-3 text-[clamp(2rem,4.2vw,3.4rem)] leading-[1.02]" />
        </div>
        <Summary story={story} lang={lang} className="mt-4 text-[1.08rem]" />
        <Depth story={story} depth={edition.readingDepth} lang={lang} />
        <Sources story={story} lang={lang} className="mt-4" />
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link
            href={`/story/${story.id}`}
            className="group inline-flex items-center gap-2 rounded-full bg-yellow px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-yellow-deep"
          >
            <span className={cn(lang === "ur" && "font-urdu")}>{LABELS[lang].fullStory}</span>
            <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 rtl:rotate-180" />
          </Link>
          <ReadOriginal story={story} lang={lang} />
          <SaveButton storyId={story.id} initialSaved={saved} signedIn />
        </div>
        <div className="mt-3">
          <Reasons story={story} lang={lang} />
        </div>
      </div>
    </section>
  );
}

function Briefing({ stories, edition, names, lang, savedIds }: { stories: EditionStory[]; edition: EditionView; names: CategoryNames; lang: Lang; savedIds: Set<string> }) {
  if (stories.length === 0) return null;
  const [first, ...rest] = stories;
  return (
    <section className="bg-cream py-12 lg:py-16" aria-labelledby="briefing-title">
      <div className="wrap">
        <h2 id="briefing-title" className={cn("display text-[clamp(2rem,4.5vw,3.2rem)]", lang === "ur" && "font-urdu text-[2rem] leading-[1.8] tracking-normal")}>
          {LABELS[lang].briefing}
        </h2>
        <div className="mt-8 grid gap-8 border-t-2 border-ink pt-8 lg:grid-cols-12">
          <article data-reveal className="lg:col-span-6">
            <StoryImage story={first} className="aspect-[16/9]" />
            <div className="mt-4 flex items-start justify-between gap-3">
              <Kicker story={first} names={names} lang={lang} className="min-w-0 pt-2" />
              <SaveButton storyId={first.id} initialSaved={savedIds.has(first.id)} signedIn className="-mr-2" />
            </div>
            <Headline story={first} lang={lang} className="mt-2 text-[1.75rem] font-[650] leading-[1.1] tracking-[-0.015em]" />
            <Summary story={first} lang={lang} className="mt-3" />
            <Depth story={first} depth={edition.readingDepth} lang={lang} />
            <Sources story={first} lang={lang} className="mt-3" />
            <div className="mt-2">
              <Reasons story={first} lang={lang} />
            </div>
          </article>
          <div className="space-y-6 lg:col-span-6 lg:border-l lg:border-ink/12 lg:pl-8">
            {rest.map((s) => (
              <article data-reveal key={s.id} className="border-t border-ink/12 pt-6 first:border-t-0 first:pt-0">
                <div className="flex items-start justify-between gap-3">
                  <Kicker story={s} names={names} lang={lang} className="min-w-0 pt-2" />
                  <SaveButton storyId={s.id} initialSaved={savedIds.has(s.id)} signedIn className="-mr-2 -mt-0.5" />
                </div>
                <Headline story={s} lang={lang} className="mt-2 text-[1.35rem] font-[650] leading-[1.15]" />
                <Summary story={s} lang={lang} className="mt-2 text-[0.95rem]" clamp={edition.readingDepth === "quick"} />
                {edition.readingDepth === "in_depth" && <Depth story={s} depth="balanced" lang={lang} />}
                <Sources story={s} lang={lang} className="mt-2" />
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Section({ section, edition, names, lang, savedIds }: { section: EditionSection; edition: EditionView; names: CategoryNames; lang: Lang; savedIds: Set<string> }) {
  const tone =
    section.kind === "topic"
      ? categoryTag(section.key, names.order)
      : section.key === "pakistan"
        ? "bg-teal text-ink"
        : section.key === "global"
          ? "bg-purple text-paper"
          : "bg-ink/30 text-ink";
  return (
    <section className="wrap py-12" aria-label={sectionTitle(section, names, lang)}>
      <div className="flex items-center gap-3">
        <span aria-hidden className={cn("size-4 shrink-0 rounded-full", tone.split(" ")[0])} />
        <h2 className={cn("display text-[clamp(1.8rem,4vw,2.6rem)]", lang === "ur" && "font-urdu text-[1.8rem] leading-[1.8] tracking-normal")}>
          {sectionTitle(section, names, lang)}
        </h2>
      </div>
      <div className="mt-6 grid gap-x-8 gap-y-8 border-t-2 border-ink pt-6 md:grid-cols-2 lg:grid-cols-3">
        {section.stories.map((s) => (
          <article data-reveal key={s.id}>
            {s.imageUrl && <StoryImage story={s} className="mb-4 aspect-[16/9]" />}
            <div className="flex items-start justify-between gap-3">
              <Kicker story={s} names={names} lang={lang} className="min-w-0 pt-2" />
              <SaveButton storyId={s.id} initialSaved={savedIds.has(s.id)} signedIn className="-mr-2 -mt-0.5" />
            </div>
            <Headline story={s} lang={lang} className="mt-2 text-[1.3rem] font-[650] leading-[1.15]" />
            <Summary story={s} lang={lang} className="mt-2 text-[0.95rem]" clamp={edition.readingDepth !== "in_depth"} />
            {edition.readingDepth === "in_depth" && <Depth story={s} depth="balanced" lang={lang} />}
            <Sources story={s} lang={lang} className="mt-2" />
          </article>
        ))}
      </div>
    </section>
  );
}

function MustKnow({ stories, names, lang }: { stories: EditionStory[]; names: CategoryNames; lang: Lang }) {
  if (stories.length === 0) return null;
  const L = LABELS[lang];
  return (
    <section className="wrap py-10" aria-labelledby="must-know-title">
      <div data-reveal className="rounded-[1.5rem] bg-ink p-6 text-paper sm:p-8">
        <p id="must-know-title" className={cn("kicker text-yellow", lang === "ur" && "font-urdu text-lg normal-case tracking-normal")}>
          {L.mustKnow}
        </p>
        <p className={cn("mt-1 text-sm text-paper/60", lang === "ur" && "font-urdu")}>{L.mustKnowNote}</p>
        <div className="mt-6 grid gap-6 md:grid-cols-3">
          {stories.map((s) => (
            <article key={s.id} className="border-t border-paper/15 pt-4">
              <Kicker story={s} names={names} lang={lang} className="[&_.text-muted]:text-paper/60" />
              <Headline story={s} lang={lang} className="mt-2 text-[1.2rem] font-[650] leading-[1.2]" />
              <div className="mt-3 [&_.text-ink]:text-paper [&_.text-muted]:text-paper/60">
                <Sources story={s} lang={lang} />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Newspaper({ edition, names, lang, firstName, savedIds }: Props) {
  const L = LABELS[lang];
  const empty = !edition.lead;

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
        <>
          {edition.lead && <LeadStory story={edition.lead} edition={edition} names={names} lang={lang} saved={savedIds.has(edition.lead.id)} />}
          <Briefing stories={edition.briefing} edition={edition} names={names} lang={lang} savedIds={savedIds} />
          {edition.sections.map((s) => (
            <Section key={`${s.kind}-${s.key}`} section={s} edition={edition} names={names} lang={lang} savedIds={savedIds} />
          ))}
          <MustKnow stories={edition.mustKnow} names={names} lang={lang} />
        </>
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
