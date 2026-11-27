"use client";

import { Check, Plus } from "lucide-react";
import type { Tone } from "@/lib/content/categories";
import { MAX_INTERESTS, toneForIndex } from "@/lib/content/preferences";
import type { InterestNode } from "@/lib/preferences/types";
import { cn } from "@/lib/utils";

const ON: Record<Tone, string> = {
  yellow: "bg-yellow text-ink ring-ink",
  coral: "bg-coral text-ink ring-ink",
  teal: "bg-teal text-ink ring-ink",
  purple: "bg-purple text-paper ring-ink",
};

/**
 * Topic cards that expand to show optional subtopics once selected.
 * `value` holds topic and subtopic slugs together.
 */
export function InterestPicker({
  catalog,
  value,
  onChange,
}: {
  catalog: InterestNode[];
  value: string[];
  onChange: (next: string[]) => void;
}) {
  const selected = new Set(value);
  const topicCount = catalog.filter((t) => selected.has(t.slug)).length;

  const toggleTopic = (topic: InterestNode) => {
    if (selected.has(topic.slug)) {
      const drop = new Set([topic.slug, ...topic.subtopics.map((s) => s.slug)]);
      onChange(value.filter((s) => !drop.has(s)));
    } else if (value.length < MAX_INTERESTS) {
      onChange([...value, topic.slug]);
    }
  };

  const toggleSub = (slug: string) => {
    if (selected.has(slug)) onChange(value.filter((s) => s !== slug));
    else if (value.length < MAX_INTERESTS) onChange([...value, slug]);
  };

  return (
    <div>
      <p className="mb-4 text-sm font-semibold text-muted" aria-live="polite">
        {topicCount === 0
          ? "Pick at least one. You can change these any time."
          : `${topicCount} ${topicCount === 1 ? "topic" : "topics"} selected`}
      </p>
      {/* items-start: an expanded card shouldn't stretch its row neighbours. */}
      <ul className="grid items-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {catalog.map((topic, i) => {
          const on = selected.has(topic.slug);
          const tone = toneForIndex(i);
          return (
            <li
              key={topic.slug}
              data-interest-card
              className={cn(
                "rounded-[1.4rem] ring-2 transition-[background-color,box-shadow,color] duration-300 ease-[var(--ease-editorial)]",
                on ? ON[tone] : "bg-white/70 text-ink ring-ink/10 hover:ring-ink/30",
              )}
            >
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggleTopic(topic)}
                className="flex w-full items-start gap-3 rounded-[1.4rem] p-4 text-left focus-visible:outline-offset-2 sm:p-5"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="display text-[1.45rem] leading-tight">{topic.name}</span>
                    {topic.nameUr && (
                      <span lang="ur" className="text-sm leading-none opacity-70">
                        {topic.nameUr}
                      </span>
                    )}
                  </span>
                  {topic.description && (
                    <span className="mt-1 block text-sm leading-snug opacity-75">{topic.description}</span>
                  )}
                </span>
                <span
                  aria-hidden
                  className={cn(
                    "grid size-8 shrink-0 place-items-center rounded-full transition-[background-color,rotate] duration-300",
                    on ? "bg-ink text-paper" : "bg-ink/8 text-ink",
                  )}
                >
                  {on ? <Check className="size-4" strokeWidth={3} /> : <Plus className="size-4" strokeWidth={2.6} />}
                </span>
              </button>

              {topic.subtopics.length > 0 && (
                <div
                  className={cn(
                    "grid transition-[grid-template-rows] duration-400 ease-[var(--ease-editorial)]",
                    on ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
                  )}
                >
                  <div className="overflow-hidden" inert={!on}>
                    <div className="px-4 pb-4 sm:px-5 sm:pb-5">
                      <p className="mb-2 text-[0.7rem] font-extrabold uppercase tracking-[0.12em] opacity-70">
                        Narrow it down (optional)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {topic.subtopics.map((sub) => {
                          const subOn = selected.has(sub.slug);
                          return (
                            <button
                              key={sub.slug}
                              type="button"
                              aria-pressed={subOn}
                              onClick={() => toggleSub(sub.slug)}
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[0.82rem] font-bold transition-[background-color,color,scale] duration-200 active:scale-95",
                                subOn ? "bg-ink text-paper" : "bg-paper/75 text-ink hover:bg-paper",
                              )}
                            >
                              {subOn && <Check className="size-3.5" strokeWidth={3} />}
                              {sub.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
