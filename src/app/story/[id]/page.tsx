import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft, ArrowUpRight, CircleHelp, Languages, Quote, Sparkles } from "lucide-react";
import { AppHeader, AppHeaderSkeleton, GuestHeader } from "@/components/app/app-header";
import { NewspaperMotion } from "@/components/newspaper/client-parts";
import { categoryNames, LABELS, type CategoryNames, type Lang } from "@/components/newspaper/labels";
import { Kicker, storyHeadline, storySummary } from "@/components/newspaper/story-parts";
import { PublisherImage } from "@/components/news/publisher-image";
import { TimeAgo } from "@/components/news/time-ago";
import { STORY_LABELS } from "@/components/stories/labels";
import { LocalDate } from "@/components/stories/local-date";
import { SaveButton } from "@/components/stories/save-button";
import { StoryGrid } from "@/components/stories/story-card";
import { getCurrentUser } from "@/lib/auth/dal";
import { getInterestCatalog, getUserPreferences } from "@/lib/preferences/queries";
import { getRelatedStories, getSavedIds, getStory, type StoryDetail } from "@/lib/stories/queries";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export async function generateMetadata({ params }: PageProps<"/story/[id]">): Promise<Metadata> {
  const { id } = await params;
  const story = await getStory(id);
  if (!story) return { title: "Story not found" };
  return { title: story.headline, description: story.summaryEn ?? undefined };
}

/**
 * The full story: what happened, why it matters, claims as reported, what's
 * still unclear, every source, and related stories. Public, so a story can be
 * shared; saving needs an account. `?lang=en|ur` switches the reading language.
 */
export default function StoryPage({ params, searchParams }: PageProps<"/story/[id]">) {
  return (
    <div className="min-h-dvh bg-paper">
      <Suspense fallback={<StorySkeleton />}>
        <StoryContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function StoryContent({ params, searchParams }: PageProps<"/story/[id]">) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const [story, user, catalog] = await Promise.all([getStory(id), getCurrentUser(), getInterestCatalog()]);
  if (!story) notFound();

  const related = await getRelatedStories(story.id);
  const [prefs, savedIds] = user
    ? await Promise.all([
        getUserPreferences(user.id),
        getSavedIds(await createSupabaseServerClient(), user.id, [story.id, ...related.map((r) => r.id)]).catch(() => new Set<string>()),
      ])
    : [null, new Set<string>()];

  const requested = typeof query.lang === "string" ? query.lang : null;
  const lang: Lang = requested === "en" || requested === "ur" ? requested : (prefs?.language ?? "en");
  const names = categoryNames(catalog);

  return (
    <>
      {user ? <AppHeader user={user} /> : <GuestHeader next={`/story/${story.id}`} />}
      <NewspaperMotion>
        <StoryBody story={story} names={names} lang={lang} saved={savedIds.has(story.id)} signedIn={Boolean(user)} />
        {related.length > 0 && (
          <section className="bg-cream py-12 lg:py-16" aria-labelledby="related-title">
            <div className="wrap">
              <h2 id="related-title" className={cn("display text-[clamp(1.8rem,4vw,2.6rem)]", lang === "ur" && "font-urdu text-[1.8rem] leading-[1.8] tracking-normal")}>
                {STORY_LABELS[lang].related}
              </h2>
              <StoryGrid stories={related} names={names} lang={lang} savedIds={savedIds} signedIn={Boolean(user)} className="mt-6" />
            </div>
          </section>
        )}
      </NewspaperMotion>
    </>
  );
}

function LanguageSwitch({ id, lang }: { id: string; lang: Lang }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-ink/6 p-1" role="group" aria-label="Reading language">
      <Languages aria-hidden className="ml-2 size-4 text-muted" />
      {(["en", "ur"] as const).map((l) => (
        <Link
          key={l}
          href={`/story/${id}?lang=${l}`}
          replace
          scroll={false}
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

/** Section heading inside the story body. */
function Label({ children, lang, id }: { children: React.ReactNode; lang: Lang; id?: string }) {
  return (
    <h2 id={id} className={cn("kicker text-ink/70", lang === "ur" && "font-urdu text-base normal-case tracking-normal")}>
      {children}
    </h2>
  );
}

function StoryBody({ story, names, lang, saved, signedIn }: { story: StoryDetail; names: CategoryNames; lang: Lang; saved: boolean; signedIn: boolean }) {
  const L = STORY_LABELS[lang];
  const headline = storyHeadline(story, lang);
  const summary = storySummary(story, lang);
  const outlets = new Set(story.sources.map((s) => s.publisher)).size;
  const urduUi = lang === "ur";
  // The original in the reading language when there is one.
  const primary = story.sources.find((s) => s.language === lang) ?? story.sources[0];

  return (
    <article>
      <header className="border-b-[3px] border-double border-ink">
        <div className="wrap pb-8 pt-6 sm:pt-10">
          <div data-masthead-part className="flex flex-wrap items-center justify-between gap-3">
            <BackLink lang={lang} />
            <LanguageSwitch id={story.id} lang={lang} />
          </div>
          <Kicker story={story} names={names} lang={lang} className="mt-8" />
          <h1
            data-edition-title
            data-intro
            dir={headline.dir}
            lang={headline.lang}
            className={cn(
              "mt-4 max-w-5xl break-words",
              headline.lang === "ur" ? "font-urdu text-[clamp(1.9rem,5vw,3.4rem)] leading-[1.8]" : "display text-[clamp(2.2rem,5.6vw,4.6rem)] leading-[1.02]",
            )}
          >
            {headline.text}
          </h1>
          {headline.lang === "ur" && story.headlineUrSource && (
            <p className="mt-2 font-urdu text-sm text-muted" dir="rtl">
              {L.headlineFrom(story.headlineUrSource)}
            </p>
          )}
          <div data-masthead-part dir={urduUi ? "rtl" : undefined} className={cn("mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold text-ink/75", urduUi && "font-urdu")}>
            <span>
              {L.firstReported} <LocalDate iso={story.firstPublishedAt} lang={lang} className="font-sans" />
            </span>
            <span aria-hidden className="size-1 rounded-full bg-ink/30" />
            <span>
              {L.updated} <TimeAgo iso={story.lastPublishedAt} lang={lang} className="font-sans" />
            </span>
            <span aria-hidden className="size-1 rounded-full bg-ink/30" />
            <span>{L.reports(story.sources.length, outlets)}</span>
          </div>
          <div data-masthead-part className="mt-6 flex flex-wrap items-center gap-3">
            <SaveButton storyId={story.id} initialSaved={saved} signedIn={signedIn} variant="pill" />
            {primary && (
              <a
                href={primary.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-sm font-bold text-paper transition-colors hover:bg-ink-soft"
              >
                <span className={cn(urduUi && "font-urdu")}>{LABELS[lang].readAt(primary.publisher)}</span>
                <ArrowUpRight className="size-4 transition-[rotate] duration-300 group-hover:rotate-45" />
              </a>
            )}
          </div>
        </div>
      </header>

      <div className="wrap grid gap-12 py-10 lg:grid-cols-12 lg:gap-14 lg:py-14">
        <div className="min-w-0 space-y-10 lg:col-span-8">
          {story.imageUrl && (
            <figure data-reveal>
              <PublisherImage src={story.imageUrl} className="aspect-[16/9] rounded-xl" />
              <figcaption className={cn("mt-2 text-xs text-muted", urduUi && "font-urdu")}>{L.imageNote}</figcaption>
            </figure>
          )}

          {summary ? (
            <p
              data-reveal
              dir={summary.dir}
              lang={summary.lang}
              className={cn(
                "text-ink/90",
                summary.lang === "ur" ? "font-urdu text-[1.35rem] leading-[2.2]" : "font-serif text-[clamp(1.25rem,2.2vw,1.55rem)] leading-[1.5]",
              )}
            >
              {summary.text}
            </p>
          ) : null}

          {!story.processed ? (
            <div role="status" data-reveal className="-rotate-[0.6deg] rounded-2xl bg-yellow p-6 sm:p-8">
              <p className={cn("kicker", urduUi && "font-urdu text-base normal-case tracking-normal")}>{L.notSummarisedTitle}</p>
              <p className={cn("mt-3 leading-relaxed text-ink/85", urduUi && "font-urdu leading-[2.1]")} dir={urduUi ? "rtl" : undefined}>
                {L.notSummarisedBody}
              </p>
            </div>
          ) : (
            <Analysis story={story} lang={lang} />
          )}
        </div>

        <aside className="min-w-0 lg:col-span-4" aria-labelledby="sources-title">
          <div className="lg:sticky lg:top-8">
            <Label lang={lang} id="sources-title">
              {L.everySource} <span className="font-sans">({story.sources.length})</span>
            </Label>
            <p className={cn("mt-1 text-xs text-muted", urduUi && "font-urdu")}>{L.sourcesNote}</p>
            <ol className="mt-4 divide-y divide-ink/12 border-y-2 border-ink">
              {story.sources.map((s) => (
                <li key={s.url} className="py-4">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-muted">
                    <span className="font-extrabold text-ink">{s.publisher}</span>
                    <span aria-hidden>·</span>
                    <TimeAgo iso={s.publishedAt} lang={lang} />
                    {s.language === "ur" && (
                      <span lang="ur" className="rounded-full bg-teal px-2 text-[0.72rem] leading-[1.9] text-ink">
                        اردو
                      </span>
                    )}
                  </div>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    dir={s.language === "ur" ? "rtl" : "ltr"}
                    lang={s.language}
                    className={cn(
                      "group mt-1.5 block break-words font-[650] text-ink decoration-coral decoration-2 underline-offset-2 hover:underline",
                      s.language === "ur" ? "font-urdu text-[1.05rem] leading-[1.95]" : "font-serif text-[1.08rem] leading-[1.25]",
                    )}
                  >
                    {s.title}
                    <ArrowUpRight aria-hidden className="ml-1 inline size-3.5 align-baseline text-muted group-hover:text-ink" />
                    <span className="sr-only"> (opens {s.publisher})</span>
                  </a>
                  {s.description && (
                    <p
                      dir={s.language === "ur" ? "rtl" : "ltr"}
                      lang={s.language}
                      className={cn("mt-1 line-clamp-2 text-sm text-ink/70", s.language === "ur" ? "font-urdu leading-[2]" : "leading-relaxed")}
                    >
                      {s.description}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </aside>
      </div>
    </article>
  );
}

function BackLink({ lang }: { lang: Lang }) {
  return (
    <Link href="/discover" className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold text-ink/70 ring-2 ring-ink/10 transition-colors hover:text-ink hover:ring-ink/30">
      <ArrowLeft className="size-4 rtl:rotate-180" />
      <span className={cn(lang === "ur" && "font-urdu")}>{STORY_LABELS[lang].back}</span>
    </Link>
  );
}

/** The AI analysis sections (English text; labels follow the reading language). */
function Analysis({ story, lang }: { story: StoryDetail; lang: Lang }) {
  const L = STORY_LABELS[lang];
  const urduUi = lang === "ur";
  return (
    <>
      {urduUi && <p className="font-urdu text-sm text-muted">{L.englishOnly}</p>}

      {story.whatHappened.length > 0 && (
        <section data-reveal aria-labelledby="what-happened">
          <Label lang={lang} id="what-happened">
            {L.whatHappened}
          </Label>
          <ol className="mt-4 space-y-4" dir="ltr">
            {story.whatHappened.map((w, i) => (
              <li key={w} className="flex gap-4">
                <span aria-hidden className="display w-8 shrink-0 text-[1.8rem] leading-none text-coral-deep">
                  {i + 1}
                </span>
                <p className="pt-1 text-[1.02rem] leading-relaxed text-ink/85">{w}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {story.whyItMatters && (
        <section data-reveal aria-labelledby="why-it-matters" className="rounded-2xl bg-cream p-6 shadow-[inset_6px_0_0_var(--color-yellow)] sm:p-8">
          <Label lang={lang} id="why-it-matters">
            {L.whyItMatters}
          </Label>
          <p dir="ltr" className="mt-3 font-serif text-[1.2rem] leading-[1.5] text-ink/90">
            {story.whyItMatters}
          </p>
        </section>
      )}

      <section data-reveal aria-labelledby="claims">
        <Label lang={lang} id="claims">
          {L.claims}
        </Label>
        <p className={cn("mt-1 text-xs text-muted", urduUi && "font-urdu")}>{L.claimsNote}</p>
        {story.reportedClaims.length > 0 ? (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2" dir="ltr">
            {story.reportedClaims.map((c) => (
              <li key={c.claim} className="flex flex-col rounded-xl border-2 border-ink/10 p-5">
                <Quote aria-hidden className="size-5 text-coral" />
                <p className="mt-2 grow leading-relaxed text-ink/90">{c.claim}</p>
                <p className="mt-3 text-sm font-bold text-ink">— {c.attributed_to}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cn("mt-3 text-sm text-ink/70", urduUi && "font-urdu")}>{L.claimsNone}</p>
        )}
      </section>

      <section data-reveal aria-labelledby="unknowns">
        <Label lang={lang} id="unknowns">
          {L.unknowns}
        </Label>
        {story.unknowns.length > 0 ? (
          <ul className="mt-4 space-y-3" dir="ltr">
            {story.unknowns.map((u) => (
              <li key={u} className="flex gap-3">
                <CircleHelp aria-hidden className="mt-0.5 size-5 shrink-0 text-purple" />
                <p className="leading-relaxed text-ink/85">{u}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className={cn("mt-3 text-sm text-ink/70", urduUi && "font-urdu")}>{L.unknownsNone}</p>
        )}
      </section>

      {story.keyTakeaways.length > 0 && (
        <section data-reveal aria-labelledby="takeaways">
          <Label lang={lang} id="takeaways">
            {L.takeaways}
          </Label>
          <ul className="mt-4 list-disc space-y-2 pl-5 leading-relaxed text-ink/85 marker:text-coral" dir="ltr">
            {story.keyTakeaways.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>
      )}

      <p className={cn("flex gap-2 rounded-xl bg-ink/5 p-4 text-xs leading-relaxed text-ink/70", urduUi && "font-urdu leading-[2]")}>
        <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>{L.aiNote(story.aiModel, story.summarizedSourceCount || story.sources.length, story.sources.length)}</span>
      </p>
    </>
  );
}

function StorySkeleton() {
  return (
    <>
      <AppHeaderSkeleton />
      <div className="wrap py-10" aria-busy>
        <span className="block h-8 w-24 animate-pulse rounded-full bg-ink/10" />
        <span className="mt-8 block h-4 w-40 animate-pulse rounded-full bg-ink/10" />
        <span className="mt-4 block h-16 w-full max-w-3xl animate-pulse rounded-2xl bg-ink/10" />
        <span className="mt-3 block h-16 w-2/3 animate-pulse rounded-2xl bg-ink/10" />
        <div className="mt-12 grid gap-12 lg:grid-cols-12">
          <span className="aspect-[16/9] animate-pulse rounded-xl bg-ink/8 lg:col-span-8" />
          <div className="space-y-4 lg:col-span-4">
            <span className="block h-4 w-32 animate-pulse rounded-full bg-ink/10" />
            <span className="block h-20 w-full animate-pulse rounded-xl bg-ink/8" />
            <span className="block h-20 w-full animate-pulse rounded-xl bg-ink/8" />
          </div>
        </div>
      </div>
    </>
  );
}
