"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Clock, Hash, Loader2, Newspaper, Search, X } from "lucide-react";
import { cn } from "@/lib/utils";

export type TopicOption = { slug: string; name: string; nameUr: string | null; kind: "category" | "topic"; parent?: string };
export type PublisherOption = { name: string };

type Recent = { label: string; href: string };
type Option = { id: string; group: "recent" | "topic" | "publisher" | "story"; label: string; hint?: string; href: string; lang?: string };

const RECENT_KEY = "wrapup:recent-searches";
const MAX_RECENT = 6;

// --- Recent searches: per-device convenience in localStorage --------------
const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedList: Recent[] = [];

function readRecent(): Recent[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(RECENT_KEY);
  } catch {
    raw = null;
  }
  if (raw === cachedRaw) return cachedList;
  cachedRaw = raw;
  try {
    const parsed = JSON.parse(raw ?? "[]");
    cachedList = Array.isArray(parsed)
      ? parsed.filter((r): r is Recent => typeof r?.label === "string" && typeof r?.href === "string" && r.href.startsWith("/search")).slice(0, MAX_RECENT)
      : [];
  } catch {
    cachedList = [];
  }
  return cachedList;
}

function writeRecent(list: Recent[]) {
  try {
    if (list.length) window.localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
    else window.localStorage.removeItem(RECENT_KEY);
  } catch {
    // Storage blocked (private mode): recent searches just won't persist.
  }
  listeners.forEach((l) => l());
}

export function rememberSearch(item: Recent) {
  writeRecent([item, ...readRecent().filter((r) => r.href !== item.href)]);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key === RECENT_KEY && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const EMPTY: Recent[] = [];
function useRecent() {
  return useSyncExternalStore(subscribe, readRecent, () => EMPTY);
}

/** Records a search the reader landed on (e.g. from a link), once per URL. */
export function RememberSearch({ label, href }: Recent) {
  useEffect(() => {
    rememberSearch({ label, href });
  }, [label, href]);
  return null;
}

/** Recent searches as links, with a clear button. Hidden when there are none. */
export function RecentSearches() {
  const recent = useRecent();
  if (recent.length === 0) return null;
  return (
    <section aria-labelledby="recent-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-title" className="kicker text-muted">
          Recent searches
        </h2>
        <button type="button" onClick={() => writeRecent([])} className="text-xs font-bold text-muted underline underline-offset-2 hover:text-ink">
          Clear
        </button>
      </div>
      <ul className="mt-3 flex flex-wrap gap-2">
        {recent.map((r) => (
          <li key={r.href}>
            <Link href={r.href} className="inline-flex h-9 items-center gap-2 rounded-full bg-ink/6 px-3.5 text-sm font-bold text-ink/80 hover:bg-ink/12 hover:text-ink">
              <Clock aria-hidden className="size-3.5 text-muted" />
              <bdi>{r.label}</bdi>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

const normalise = (s: string) => s.toLocaleLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");

/**
 * Search input with suggestions: recent searches (when empty), matching
 * topics and publishers (instant, local), and matching headlines (from the
 * server, debounced). Full keyboard support via the ARIA combobox pattern.
 */
export function SearchBox({
  initialQuery,
  topics,
  publishers,
  autoFocus,
}: {
  initialQuery: string;
  topics: TopicOption[];
  publishers: PublisherOption[];
  autoFocus?: boolean;
}) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [remote, setRemote] = useState<{ q: string; stories: { id: string; headline: string }[] }>({ q: "", stories: [] });
  const [loading, setLoading] = useState(false);
  const recent = useRecent();

  const q = value.trim();

  // Headline suggestions, debounced, ignoring stale responses.
  useEffect(() => {
    if (!open || q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(q)}`, { signal: controller.signal });
        const body = (await res.json()) as { stories?: { id: string; headline: string }[] };
        setRemote({ q, stories: body.stories ?? [] });
      } catch {
        // Aborted or offline: keep the local suggestions only.
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 220);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [q, open]);

  const options = useMemo<Option[]>(() => {
    if (q.length === 0) {
      return recent.map((r, i) => ({ id: `recent-${i}`, group: "recent", label: r.label, href: r.href }));
    }
    const n = normalise(q);
    const topicHits = topics
      .filter((t) => normalise(t.name).includes(n) || (t.nameUr ?? "").includes(q))
      .sort((a, b) => Number(normalise(b.name).startsWith(n)) - Number(normalise(a.name).startsWith(n)))
      .slice(0, 4)
      .map<Option>((t) => ({
        id: `topic-${t.slug}`,
        group: "topic",
        label: t.name,
        hint: t.parent ? `in ${t.parent}` : "Topic",
        href: t.kind === "category" ? `/search?category=${t.slug}` : `/search?topic=${t.slug}`,
      }));
    const publisherHits = publishers
      .filter((p) => normalise(p.name).includes(n))
      .slice(0, 3)
      .map<Option>((p) => ({ id: `pub-${p.name}`, group: "publisher", label: p.name, hint: "Publisher", href: `/search?${new URLSearchParams({ publisher: p.name })}` }));
    const storyHits = (remote.q === q ? remote.stories : []).map<Option>((s) => ({
      id: `story-${s.id}`,
      group: "story",
      label: s.headline,
      href: `/story/${s.id}`,
    }));
    return [...topicHits, ...publisherHits, ...storyHits];
  }, [q, recent, topics, publishers, remote]);

  const showList = open && (options.length > 0 || (q.length >= 2 && loading));

  // Close when clicking outside.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function go(option: Option) {
    setOpen(false);
    if (option.group !== "story") rememberSearch({ label: option.label, href: option.href });
    router.push(option.href);
  }

  function submit() {
    if (active >= 0 && options[active]) return go(options[active]);
    if (!q) return;
    // Same encoding as filterHref, so recent searches don't duplicate.
    const href = `/search?${new URLSearchParams({ q })}`;
    rememberSearch({ label: q, href });
    setOpen(false);
    inputRef.current?.blur();
    router.push(href);
  }

  const groupLabel: Record<Option["group"], string> = { recent: "Recent searches", topic: "Topics", publisher: "Publishers", story: "Stories" };
  const GroupIcon = { recent: Clock, topic: Hash, publisher: Newspaper, story: Search };

  return (
    <div ref={boxRef} className="relative">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex h-16 items-center gap-3 rounded-full bg-white px-5 shadow-[inset_0_0_0_2px_var(--color-ink)] focus-within:shadow-[inset_0_0_0_3px_var(--color-ink),0_0_0_4px_var(--color-yellow)] sm:h-[4.5rem] sm:px-6"
      >
        <Search aria-hidden className="size-5 shrink-0 text-ink/60" />
        <label htmlFor={`${listId}-input`} className="sr-only">
          Search stories by keyword, topic or publisher
        </label>
        <input
          ref={inputRef}
          id={`${listId}-input`}
          type="search"
          role="combobox"
          aria-expanded={showList}
          aria-controls={`${listId}-list`}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 && options[active] ? `${listId}-${options[active].id}` : undefined}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus={autoFocus}
          maxLength={120}
          placeholder="Petrol prices, cricket, Dawn, بجٹ…"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setOpen(true);
              setActive((i) => (options.length ? (i + 1) % options.length : -1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (options.length ? (i <= 0 ? options.length - 1 : i - 1) : -1));
            } else if (e.key === "Escape") {
              setOpen(false);
              setActive(-1);
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:font-medium placeholder:text-ink/40 [&::-webkit-search-cancel-button]:hidden"
        />
        {open && loading && q.length >= 2 && <Loader2 aria-hidden className="size-4 shrink-0 animate-spin text-muted" />}
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setValue("");
              setActive(-1);
              inputRef.current?.focus();
            }}
            className="grid size-9 shrink-0 place-items-center rounded-full text-ink/60 hover:bg-ink/6 hover:text-ink"
          >
            <X className="size-4" />
          </button>
        )}
        <button type="submit" className="hidden h-11 shrink-0 rounded-full bg-ink px-5 text-sm font-bold text-paper hover:bg-ink-soft sm:inline-flex sm:items-center">
          Search
        </button>
      </form>

      <ul
        id={`${listId}-list`}
        role="listbox"
        aria-label="Suggestions"
        hidden={!showList}
        className="absolute inset-x-0 top-full z-30 mt-2 max-h-[min(26rem,60vh)] overflow-y-auto rounded-2xl bg-paper p-2 shadow-[0_0_0_2px_var(--color-ink),0_18px_40px_-12px_rgb(0_0_0/0.35)]"
      >
        {options.map((o, i) => {
          const Icon = GroupIcon[o.group];
          const first = i === 0 || options[i - 1].group !== o.group;
          return (
            <li key={o.id} role="presentation">
              {first && <p className="kicker px-3 pb-1 pt-2 text-[0.62rem] text-muted">{groupLabel[o.group]}</p>}
              <div
                id={`${listId}-${o.id}`}
                role="option"
                aria-selected={i === active}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => go(o)}
                onPointerMove={() => setActive(i)}
                className={cn("flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5", i === active ? "bg-yellow" : "hover:bg-ink/5")}
              >
                <Icon aria-hidden className="size-4 shrink-0 text-ink/55" />
                <span className={cn("min-w-0 flex-1", o.group === "story" ? "line-clamp-2 font-serif font-[600] leading-snug" : "truncate font-bold")}>
                  <bdi>{o.label}</bdi>
                </span>
                {o.hint && <span className="shrink-0 text-xs font-semibold text-muted">{o.hint}</span>}
              </div>
            </li>
          );
        })}
        {q.length >= 2 && loading && remote.q !== q && (
          <li role="presentation" className="px-3 py-2 text-sm text-muted">
            Looking for stories…
          </li>
        )}
      </ul>
    </div>
  );
}
