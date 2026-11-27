"use client";

import { EditionDate } from "@/components/brand/edition-date";
import type { Tone } from "@/lib/content/categories";
import { COVERAGE_OPTIONS, DEPTH_OPTIONS, formatEditionTime, toneForIndex } from "@/lib/content/preferences";
import type { InterestNode, UserPreferences } from "@/lib/preferences/types";
import { cn } from "@/lib/utils";

const TAG: Record<Tone, string> = {
  yellow: "bg-yellow text-ink",
  coral: "bg-coral text-ink",
  teal: "bg-teal text-ink",
  purple: "bg-purple text-paper",
};

function Lines({ count, heavy = 0 }: { count: number; heavy?: number }) {
  return (
    <span aria-hidden className="block space-y-1.5">
      {Array.from({ length: heavy }, (_, i) => (
        <span key={`h${i}`} className="block h-2.5 rounded-full bg-ink" style={{ width: `${92 - i * 22}%` }} />
      ))}
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="block h-1.5 rounded-full bg-ink/15" style={{ width: `${96 - ((i * 17) % 34)}%` }} />
      ))}
    </span>
  );
}

/**
 * The reader's edition laid out from their real choices: sections, coverage,
 * language and reading style. Stories are drawn as text lines because no
 * edition has been generated yet; nothing here is an invented headline.
 */
export function PersonalEditionPreview({
  name,
  prefs,
  catalog,
}: {
  name: string | null;
  prefs: Pick<UserPreferences, "interests" | "coverage" | "region" | "language" | "readingDepth" | "editionTime">;
  catalog: InterestNode[];
}) {
  const urdu = prefs.language === "ur";
  const chosen = new Set(prefs.interests);
  const topics = catalog
    .map((t, i) => ({ ...t, tone: toneForIndex(i) }))
    .filter((t) => chosen.has(t.slug));
  const [lead, ...rest] = topics;
  const coverage = COVERAGE_OPTIONS.find((c) => c.value === prefs.coverage);
  const depth = DEPTH_OPTIONS.find((d) => d.value === prefs.readingDepth);
  const bodyLines = prefs.readingDepth === "quick" ? 2 : prefs.readingDepth === "balanced" ? 4 : 6;

  const placeSections =
    prefs.coverage === "pakistan"
      ? [urdu ? "پاکستان آج" : prefs.region ? `${prefs.region} & Pakistan` : "Pakistan Today"]
      : prefs.coverage === "global"
        ? [urdu ? "عالمی خبریں" : "Global Developments"]
        : urdu
          ? ["پاکستان آج", "عالمی خبریں"]
          : [prefs.region ? `${prefs.region} & Pakistan` : "Pakistan Today", "Global Developments"];

  return (
    <div
      dir={urdu ? "rtl" : "ltr"}
      lang={urdu ? "ur" : "en"}
      className="rounded-[0.8rem] bg-paper p-4 shadow-[0_40px_80px_-40px_rgb(23_23_23/0.55)] ring-1 ring-ink/10 sm:p-7"
    >
      {/* Masthead */}
      <div className="flex items-center justify-between gap-3 text-[0.62rem] font-bold uppercase tracking-[0.14em] text-muted">
        <span>{urdu ? "آپ کے لیے" : `For ${name ?? "you"}`}</span>
        <span>{urdu ? coverage?.urdu : coverage?.label}</span>
      </div>
      <div
        dir="ltr"
        className="mt-2 text-center font-serif text-[clamp(2.4rem,9vw,4.2rem)] font-[700] leading-none tracking-[-0.045em]"
        style={{ fontVariationSettings: '"opsz" 144, "SOFT" 60, "WONK" 1' }}
      >
        Wrap<span className="italic">Up</span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-y-[3px] border-double border-ink py-1.5 text-[0.72rem] font-bold">
        <span className={cn(urdu && "font-urdu text-[0.85rem] leading-[2]")}>
          {urdu ? (
            <>
              آپ کا <EditionDate format="weekday" locale="ur-PK" fallback="روزانہ" /> ایڈیشن
            </>
          ) : (
            <>
              Your <EditionDate format="weekday" fallback="Daily" /> Edition
            </>
          )}
        </span>
        <span dir="ltr">
          {depth?.label} · {formatEditionTime(prefs.editionTime)}
        </span>
      </div>

      {/* Body */}
      <div className="mt-5 grid gap-5 md:grid-cols-5">
        <div className={cn("space-y-3 md:col-span-3", urdu ? "md:border-l md:pl-5" : "md:border-r md:pr-5", "border-ink/12")}>
          {lead ? (
            <>
              <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[0.65rem] font-extrabold uppercase tracking-[0.1em]", TAG[lead.tone])}>
                {urdu ? lead.nameUr ?? lead.name : `Your ${lead.name} briefing`}
              </span>
              <Lines heavy={3} count={0} />
              <div className={cn("relative aspect-[16/9] overflow-hidden rounded-md", TAG[lead.tone])}>
                <div className="halftone absolute inset-0 opacity-30" />
              </div>
              <Lines count={bodyLines} />
            </>
          ) : (
            <p className="text-sm text-muted">Pick an interest to see your lead section.</p>
          )}
        </div>

        <div className="space-y-4 md:col-span-2">
          {rest.slice(0, 3).map((t) => (
            <div key={t.slug} className="space-y-2 border-t border-ink/12 pt-3 first:border-t-0 first:pt-0">
              <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[0.65rem] font-extrabold uppercase tracking-[0.1em]", TAG[t.tone])}>
                {urdu ? t.nameUr ?? t.name : t.name}
              </span>
              <Lines heavy={2} count={Math.max(1, bodyLines - 2)} />
            </div>
          ))}
          {placeSections.map((label) => (
            <div key={label} className="space-y-2 border-t border-ink/12 pt-3">
              <span className="inline-block rounded-full bg-cream px-2.5 py-0.5 text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-ink ring-1 ring-ink/15">
                {label}
              </span>
              <Lines heavy={1} count={2} />
            </div>
          ))}
          <div className="space-y-2 border-t border-ink/12 pt-3">
            <span className="inline-block rounded-full bg-ink px-2.5 py-0.5 text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-paper">
              {urdu ? "ضرور جانیں" : "Must know"}
            </span>
            <Lines count={2} />
          </div>
        </div>
      </div>

      {rest.length > 3 && (
        <p className="mt-5 border-t border-ink/12 pt-3 text-xs font-semibold text-muted">
          {urdu
            ? `مزید ${rest.length - 3} حصے`
            : `+ ${rest.length - 3} more section${rest.length - 3 === 1 ? "" : "s"}: ${rest
                .slice(3)
                .map((t) => t.name)
                .join(", ")}`}
        </p>
      )}
    </div>
  );
}
