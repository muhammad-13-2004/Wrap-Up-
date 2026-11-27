import { EditionDate } from "@/components/brand/edition-date";

/** Thin newspaper dateline above the masthead. */
export function DatelineBar() {
  return (
    <div className="bg-ink text-paper">
      <div className="wrap flex h-9 items-center justify-between gap-4 text-[0.72rem] font-semibold tracking-wide">
        <span className="hidden sm:inline">The personalized daily newspaper</span>
        <EditionDate className="tabular-nums" fallback="Today's edition" />
        <span className="flex items-center gap-2">
          <span>English</span>
          <span aria-hidden className="h-3 w-px bg-paper/40" />
          <span lang="ur" className="text-[0.8rem] leading-none">
            اردو
          </span>
          <span aria-hidden className="hidden h-3 w-px bg-paper/40 md:inline-block" />
          <span className="hidden md:inline">Pakistan &amp; Global</span>
        </span>
      </div>
    </div>
  );
}
