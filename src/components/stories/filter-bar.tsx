import Link from "next/link";
import { X } from "lucide-react";
import type { CategoryNames } from "@/components/newspaper/labels";
import { categoryTag } from "@/components/newspaper/labels";
import { filterHref, type Sort, type StoryFilters } from "@/lib/stories/filters";
import type { InterestNode } from "@/lib/preferences/types";
import { cn } from "@/lib/utils";

type Base = "/discover" | "/search";

function Chip({ href, active, children, tone, lang }: { href: string; active: boolean; children: React.ReactNode; tone?: string; lang?: string }) {
  return (
    <Link
      href={href}
      scroll={false}
      aria-current={active ? "true" : undefined}
      lang={lang}
      className={cn(
        "inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-sm font-bold transition-colors",
        active ? (tone ?? "bg-ink text-paper") : "bg-ink/6 text-ink/75 hover:bg-ink/12 hover:text-ink",
      )}
    >
      {children}
    </Link>
  );
}

function Segmented<T extends string | null>({
  label,
  options,
  value,
  href,
}: {
  label: string;
  options: { value: T; label: string; lang?: string }[];
  value: T;
  href: (v: T) => string;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <span className="kicker text-[0.64rem] text-muted">{label}</span>
      <div role="group" aria-label={label} className="inline-flex w-fit max-w-full flex-wrap gap-1 rounded-full bg-ink/6 p-1">
        {options.map((o) => (
          <Link
            key={o.value ?? "all"}
            href={href(o.value)}
            scroll={false}
            aria-current={value === o.value ? "true" : undefined}
            lang={o.lang}
            className={cn(
              "rounded-full px-3 py-1 text-sm font-bold transition-colors",
              o.lang === "ur" && "leading-[1.6]",
              value === o.value ? "bg-ink text-paper" : "text-ink/70 hover:text-ink",
            )}
          >
            {o.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

/**
 * Filters as plain links (work without JavaScript, shareable URLs):
 * category + topic chips, Pakistan/Global, English/Urdu, latest/relevant.
 */
export function FilterBar({
  base,
  filters,
  catalog,
  names,
  showCategories = true,
  defaultSort = "latest",
}: {
  base: Base;
  filters: StoryFilters;
  catalog: InterestNode[];
  names: CategoryNames;
  showCategories?: boolean;
  defaultSort?: Sort;
}) {
  const href = (changes: Partial<StoryFilters>) => filterHref(base, filters, changes, { sort: defaultSort });
  const selected = catalog.find((t) => t.slug === filters.category);

  return (
    <div className="space-y-5">
      {showCategories && (
        <div>
          <span className="kicker text-[0.64rem] text-muted">Category</span>
          {/* Scrolls sideways inside itself on phones; wraps from tablet up. */}
          <div className="-mx-1 mt-1.5 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin] sm:flex-wrap sm:overflow-visible">
            <Chip href={href({ category: null, topic: null })} active={!filters.category}>
              All
            </Chip>
            {catalog.map((t) => (
              <Chip key={t.slug} href={href({ category: t.slug })} active={filters.category === t.slug} tone={categoryTag(t.slug, names.order)}>
                {t.name}
              </Chip>
            ))}
          </div>
          {selected && selected.subtopics.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5 border-l-4 border-ink/10 pl-3">
              <Chip href={href({ topic: null })} active={!filters.topic}>
                All {selected.name}
              </Chip>
              {selected.subtopics.map((s) => (
                <Chip key={s.slug} href={href({ topic: s.slug })} active={filters.topic === s.slug}>
                  {s.name}
                </Chip>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-x-6 gap-y-4">
        <Segmented
          label="Where"
          value={filters.geography}
          href={(v) => href({ geography: v })}
          options={[
            { value: null, label: "Everywhere" },
            { value: "pakistan", label: "Pakistan" },
            { value: "global", label: "Global" },
          ]}
        />
        <Segmented
          label="Language"
          value={filters.language}
          href={(v) => href({ language: v })}
          options={[
            { value: null, label: "Both" },
            { value: "en", label: "English" },
            { value: "ur", label: "اردو", lang: "ur" },
          ]}
        />
        <Segmented
          label="Sort"
          value={filters.sort}
          href={(v) => href({ sort: v })}
          options={[
            { value: "latest", label: "Latest" },
            { value: "relevant", label: "Most relevant" },
          ]}
        />
      </div>
    </div>
  );
}

/** Removable chips for active filters that aren't visible in the bar (search). */
export function ActiveFilters({
  base,
  filters,
  labels,
  defaultSort,
}: {
  base: Base;
  filters: StoryFilters;
  labels: { category?: string; topic?: string };
  defaultSort?: Sort;
}) {
  const href = (changes: Partial<StoryFilters>) => filterHref(base, filters, changes, { sort: defaultSort });
  const items = [
    filters.category && { key: "category", label: `Topic: ${labels.category ?? filters.category}`, href: href({ category: null, topic: null }) },
    filters.topic && { key: "topic", label: `Topic: ${labels.topic ?? filters.topic}`, href: href({ topic: null }) },
    filters.publisher && { key: "publisher", label: `Publisher: ${filters.publisher}`, href: href({ publisher: null }) },
  ].filter(Boolean) as { key: string; label: string; href: string }[];
  if (items.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Active filters">
      {items.map((i) => (
        <li key={i.key}>
          <Link
            href={i.href}
            className="inline-flex h-9 items-center gap-2 rounded-full bg-yellow pl-3.5 pr-2 text-sm font-bold hover:bg-yellow-deep"
            aria-label={`Remove ${i.label}`}
          >
            {i.label}
            <X className="size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Previous / next page links. */
export function Pager({ base, filters, hasMore, defaultSort }: { base: Base; filters: StoryFilters; hasMore: boolean; defaultSort?: Sort }) {
  if (filters.page === 1 && !hasMore) return null;
  const href = (page: number) => filterHref(base, filters, { page }, { sort: defaultSort });
  const cls = "inline-flex h-11 items-center rounded-full px-5 text-sm font-bold ring-2 ring-ink/15 transition-colors hover:bg-ink hover:text-paper hover:ring-ink";
  return (
    <nav aria-label="Pages" className="mt-12 flex items-center justify-between gap-3 border-t border-ink/12 pt-6">
      {filters.page > 1 ? (
        <Link href={href(filters.page - 1)} className={cls}>
          ← Previous
        </Link>
      ) : (
        <span />
      )}
      <span className="text-sm font-semibold text-muted">Page {filters.page}</span>
      {hasMore ? (
        <Link href={href(filters.page + 1)} className={cls}>
          Next page →
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
