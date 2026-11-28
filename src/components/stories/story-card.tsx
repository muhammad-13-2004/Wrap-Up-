import type { CategoryNames, Lang } from "@/components/newspaper/labels";
import { Headline, Kicker, Sources, StoryImage, Summary } from "@/components/newspaper/story-parts";
import type { EditionStory } from "@/lib/editions/service";
import { cn } from "@/lib/utils";
import { SaveButton } from "./save-button";

type CardProps = {
  story: EditionStory;
  names: CategoryNames;
  lang: Lang;
  saved: boolean;
  signedIn: boolean;
  /** Extra line under the sources, e.g. "Saved 2h ago". */
  footer?: React.ReactNode;
  showImage?: boolean;
};

/** A story in a Discover / Search / Saved grid: headline links to the story page. */
export function StoryCard({ story, names, lang, saved, signedIn, footer, showImage = true }: CardProps) {
  return (
    <article className="flex min-w-0 flex-col">
      {showImage && story.imageUrl && <StoryImage story={story} className="mb-4 aspect-[16/9]" />}
      <div className="flex items-start justify-between gap-3">
        <Kicker story={story} names={names} lang={lang} className="min-w-0 pt-2" />
        <SaveButton storyId={story.id} initialSaved={saved} signedIn={signedIn} className="-mr-2 -mt-0.5" />
      </div>
      <Headline story={story} lang={lang} className="mt-1 break-words text-[1.3rem] font-[650] leading-[1.15]" />
      <Summary story={story} lang={lang} className="mt-2 text-[0.95rem]" clamp />
      <Sources story={story} lang={lang} className="mt-2" />
      {footer}
    </article>
  );
}

/** Responsive grid of cards: 1 column on phones, 2 on tablets, 3 on desktop. */
export function StoryGrid({
  stories,
  names,
  lang,
  savedIds,
  signedIn,
  className,
}: {
  stories: EditionStory[];
  names: CategoryNames;
  lang: Lang;
  savedIds: Set<string>;
  signedIn: boolean;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-x-8 gap-y-10 border-t-2 border-ink pt-8 md:grid-cols-2 lg:grid-cols-3", className)}>
      {stories.map((s) => (
        <StoryCard key={s.id} story={s} names={names} lang={lang} saved={savedIds.has(s.id)} signedIn={signedIn} />
      ))}
    </div>
  );
}
