"use client";

import { useId } from "react";
import {
  COVERAGE_OPTIONS,
  DEPTH_OPTIONS,
  EDITION_TIMES,
  formatEditionTime,
  LANGUAGE_OPTIONS,
  regionsFor,
  type Coverage,
  type Language,
  type ReadingDepth,
} from "@/lib/content/preferences";
import { cn } from "@/lib/utils";
import { OptionCard, SelectField } from "./option-card";

/* ------------------------------------------------------------------------ */
/* Coverage + region                                                         */
/* ------------------------------------------------------------------------ */

export function CoveragePicker({
  coverage,
  region,
  onChange,
}: {
  coverage: Coverage;
  region: string | null;
  onChange: (next: { coverage: Coverage; region: string | null }) => void;
}) {
  const id = useId();
  const regions = regionsFor(coverage);

  return (
    <div className="space-y-6">
      <div role="radiogroup" aria-label="News coverage" className="grid gap-3 md:grid-cols-3">
        {COVERAGE_OPTIONS.map((opt) => (
          <OptionCard
            key={opt.value}
            tone={opt.tone}
            selected={coverage === opt.value}
            onSelect={() =>
              onChange({
                coverage: opt.value,
                // Keep the region only if it still makes sense for the new choice.
                region: region && regionsFor(opt.value).includes(region) ? region : null,
              })
            }
            title={opt.label}
          >
            {opt.body}
            <span lang="ur" className="mt-1 block text-base opacity-80">
              {opt.urdu}
            </span>
          </OptionCard>
        ))}
      </div>

      <div className="max-w-md">
        <SelectField
          id={`${id}-region`}
          label={coverage === "global" ? "A region you follow closely (optional)" : "Your city or region (optional)"}
          value={region ?? ""}
          onChange={(v) => onChange({ coverage, region: v || null })}
          hint={
            coverage === "global"
              ? "We'll give stories from this region a little more room."
              : "Local stories from here get a little more room in your edition."
          }
        >
          <option value="">No preference</option>
          {regions.map((r) => (
            <option key={r} value={r}>
              {r}
            </option>
          ))}
        </SelectField>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Language                                                                  */
/* ------------------------------------------------------------------------ */

export function LanguagePicker({
  value,
  onChange,
}: {
  value: Language;
  onChange: (next: Language) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Language" className="grid gap-3 sm:grid-cols-2">
      {LANGUAGE_OPTIONS.map((opt) => {
        const urdu = opt.value === "ur";
        return (
          <OptionCard
            key={opt.value}
            tone={opt.tone}
            selected={value === opt.value}
            onSelect={() => onChange(opt.value)}
            dir={urdu ? "rtl" : "ltr"}
            lang={urdu ? "ur" : "en"}
            className="min-h-44 justify-between"
            title={
              urdu ? (
                <span className="font-urdu text-[2.2rem] leading-[1.8] tracking-normal">{opt.native}</span>
              ) : (
                opt.native
              )
            }
          >
            <span className={cn(urdu && "font-urdu text-[1.05rem] leading-[2.1]")}>{opt.body}</span>
          </OptionCard>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Reading depth + edition time                                              */
/* ------------------------------------------------------------------------ */

function DepthLines({ depth }: { depth: ReadingDepth }) {
  const rows = depth === "quick" ? 1 : depth === "balanced" ? 3 : 5;
  return (
    <span aria-hidden className="mt-2 block w-full space-y-1.5">
      <span className="block h-2 w-4/5 rounded-full bg-current opacity-90" />
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="block h-1.5 rounded-full bg-current opacity-25" style={{ width: `${95 - ((i * 13) % 30)}%` }} />
      ))}
    </span>
  );
}

export function ReadingPicker({
  readingDepth,
  editionTime,
  timezone,
  onChange,
}: {
  readingDepth: ReadingDepth;
  editionTime: string;
  timezone: string;
  onChange: (next: { readingDepth?: ReadingDepth; editionTime?: string }) => void;
}) {
  const id = useId();
  return (
    <div className="space-y-8">
      <div role="radiogroup" aria-label="Reading style" className="grid gap-3 md:grid-cols-3">
        {DEPTH_OPTIONS.map((opt) => (
          <OptionCard
            key={opt.value}
            tone={opt.tone}
            selected={readingDepth === opt.value}
            onSelect={() => onChange({ readingDepth: opt.value })}
            title={opt.label}
          >
            {opt.body}
            <DepthLines depth={opt.value} />
          </OptionCard>
        ))}
      </div>

      <div className="max-w-md">
        <SelectField
          id={`${id}-time`}
          label="When should your edition be ready?"
          value={editionTime}
          onChange={(v) => onChange({ editionTime: v })}
          hint={
            <>
              Times are in your timezone ({timezone.replace(/_/g, " ")}). Your
              edition is prepared at this time once scheduled delivery is running
              on the live site; until then it&apos;s prepared when you open it.
            </>
          }
        >
          {EDITION_TIMES.map((t) => (
            <option key={t} value={t}>
              {formatEditionTime(t)}
            </option>
          ))}
        </SelectField>
      </div>
    </div>
  );
}
