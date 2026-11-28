"use client";

import { useEffect, useState } from "react";
import { BookOpen, RotateCcw } from "lucide-react";

type Entry = { href: string; title: string; cachedAt: number };

const PAGE_CACHE_PREFIX = "wrapup-pages-";

/** Reads the service worker's page cache: what can be opened without a connection. */
async function readLibrary(): Promise<Entry[]> {
  if (!("caches" in window)) return [];
  const names = (await caches.keys()).filter((n) => n.startsWith(PAGE_CACHE_PREFIX));
  const entries: Entry[] = [];
  for (const name of names) {
    const cache = await caches.open(name);
    for (const request of await cache.keys()) {
      const res = await cache.match(request);
      if (!res) continue;
      const html = await res.text();
      const raw = html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? "";
      const title = raw
        .replace(/&amp;/g, "&")
        .replace(/&#x27;|&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/\s·\sWrapUp$/, "")
        .trim();
      const url = new URL(request.url);
      entries.push({ href: url.pathname + url.search, title: title || url.pathname, cachedAt: Number(res.headers.get("x-wrapup-cached-at") ?? 0) });
    }
  }
  const rank = (h: string) => (h.startsWith("/newspaper") ? 0 : h.startsWith("/saved") ? 1 : 2);
  return entries.sort((a, b) => rank(a.href) - rank(b.href) || b.cachedAt - a.cachedAt);
}

export function OfflineLibrary() {
  const [entries, setEntries] = useState<Entry[] | null>(null);

  useEffect(() => {
    let alive = true;
    readLibrary()
      .then((e) => alive && setEntries(e))
      .catch(() => alive && setEntries([]));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section className="mt-12 max-w-3xl" aria-labelledby="library-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="library-title" className="display text-[clamp(1.6rem,4vw,2.2rem)]">
          Available offline
        </h2>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ring-2 ring-ink/15 hover:bg-ink hover:text-paper hover:ring-ink"
        >
          <RotateCcw className="size-4" /> Try again
        </button>
      </div>
      {entries === null ? (
        <p className="mt-4 text-sm text-muted">Checking this device…</p>
      ) : entries.length === 0 ? (
        <p className="mt-4 leading-relaxed text-ink/75">
          Nothing is saved on this device yet. Next time you&apos;re online, open your edition or your saved stories and
          they&apos;ll be kept here.
        </p>
      ) : (
        <ul className="mt-5 divide-y divide-ink/12 border-y-2 border-ink">
          {entries.map((e) => (
            <li key={e.href}>
              {/* A full page load, so the service worker serves the saved copy. */}
              <a href={e.href} className="group flex items-start gap-3 py-4">
                <BookOpen aria-hidden className="mt-1 size-4 shrink-0 text-muted group-hover:text-ink" />
                <span className="min-w-0">
                  <span className="block break-words font-serif text-[1.1rem] font-[650] leading-snug decoration-coral decoration-2 underline-offset-2 group-hover:underline">
                    <bdi>{e.title}</bdi>
                  </span>
                  {e.cachedAt > 0 && (
                    <span className="text-xs font-semibold text-muted">
                      Saved on this device {new Date(e.cachedAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                    </span>
                  )}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
