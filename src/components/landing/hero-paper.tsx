import { EditionDate } from "@/components/brand/edition-date";
import { cn } from "@/lib/utils";

/**
 * Illustrated front page used in the hero. It shows the structure of a
 * WrapUp edition (sections, lead, briefing) with drawn text lines rather than
 * invented headlines; real stories appear in the "Today's front page" section.
 */

function Lines({ widths, className }: { widths: string[]; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {widths.map((w, i) => (
        <span key={i} className="block h-[5px] rounded-full bg-ink/15" style={{ width: w }} />
      ))}
    </div>
  );
}

function Headline({ widths }: { widths: string[] }) {
  return (
    <div className="space-y-1.5">
      {widths.map((w, i) => (
        <span key={i} className="block h-[9px] rounded-full bg-ink" style={{ width: w }} />
      ))}
    </div>
  );
}

function SectionTag({ children, tone }: { children: React.ReactNode; tone: string }) {
  return (
    <span className={cn("inline-block rounded-full px-2 py-0.5 text-[0.6rem] font-extrabold uppercase tracking-[0.12em]", tone)}>
      {children}
    </span>
  );
}

export function HeroPaper() {
  return (
    <div className="relative w-full rounded-[0.6rem] bg-paper p-4 shadow-[0_40px_80px_-40px_rgb(23_23_23/0.55),0_2px_0_rgb(23_23_23/0.06)] ring-1 ring-ink/10 sm:p-6">
      {/* Masthead */}
      <div className="flex items-center justify-between text-[0.6rem] font-bold uppercase tracking-[0.14em] text-muted">
        <span>No. 001</span>
        <span>Pakistan + Global</span>
      </div>
      <div className="mt-2 text-center">
        <div
          className="font-serif text-[clamp(2.2rem,5vw,3.4rem)] font-[700] leading-none tracking-[-0.045em]"
          style={{ fontVariationSettings: '"opsz" 144, "SOFT" 60, "WONK" 1' }}
        >
          Wrap<span className="italic">Up</span>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between border-y-[3px] border-double border-ink py-1.5 text-[0.62rem] font-bold">
        <span>
          Your <EditionDate format="weekday" fallback="Daily" /> Edition
        </span>
        <span className="hidden xs:inline">English · <span lang="ur" className="text-[0.7rem] leading-none">اردو</span></span>
      </div>

      {/* Body */}
      <div className="mt-4 grid grid-cols-5 gap-4">
        <div className="col-span-3 space-y-3 border-r border-ink/12 pr-4">
          <SectionTag tone="bg-teal text-ink">Your technology briefing</SectionTag>
          <Headline widths={["100%", "88%", "54%"]} />
          <div className="relative aspect-[16/10] overflow-hidden rounded-[0.35rem] bg-teal">
            <div className="halftone absolute inset-0 text-ink/25" />
            <div className="absolute -bottom-6 -right-4 size-24 rounded-full bg-yellow" />
            <div className="absolute left-4 top-4 h-10 w-16 rounded-sm bg-paper/85" />
          </div>
          <Lines widths={["100%", "96%", "100%", "72%"]} />
        </div>

        <div className="col-span-2 space-y-4">
          <div className="space-y-2">
            <SectionTag tone="bg-coral text-ink">Business</SectionTag>
            <Headline widths={["100%", "70%"]} />
            <Lines widths={["100%", "84%"]} />
          </div>
          <div className="space-y-2 border-t border-ink/12 pt-3">
            <SectionTag tone="bg-yellow text-ink">Pakistan today</SectionTag>
            <Headline widths={["94%", "62%"]} />
            <div className="relative h-12 overflow-hidden rounded-[0.3rem] bg-purple">
              <div className="halftone-fine absolute inset-0 text-paper/30" />
            </div>
          </div>
          <div className="space-y-2 border-t border-ink/12 pt-3">
            <SectionTag tone="bg-ink text-paper">Must know</SectionTag>
            <Lines widths={["100%", "90%", "58%"]} />
          </div>
        </div>
      </div>
    </div>
  );
}
