"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

const toUrduDigits = (n: number) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);

function relative(iso: string, now: number, lang: "en" | "ur") {
  const minutes = Math.round((now - Date.parse(iso)) / 60_000);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  if (lang === "ur") {
    if (minutes < 1) return "ابھی";
    if (minutes < 60) return `${toUrduDigits(minutes)} منٹ پہلے`;
    if (hours < 24) return `${toUrduDigits(hours)} گھنٹے پہلے`;
    return days === 1 ? "کل" : `${toUrduDigits(days)} دن پہلے`;
  }
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (hours < 24) return `${hours}h ago`;
  return days === 1 ? "yesterday" : `${days} days ago`;
}

/**
 * "3h ago" / "۳ گھنٹے پہلے", computed in the reader's browser so the server
 * never guesses the time. Wrapped in <bdi> so it never scrambles mixed
 * left-to-right and right-to-left text.
 */
export function TimeAgo({ iso, lang = "en", className }: { iso: string; lang?: "en" | "ur"; className?: string }) {
  const label = useSyncExternalStore(
    noopSubscribe,
    () => relative(iso, Date.now(), lang),
    () => null,
  );
  return (
    <bdi>
      <time dateTime={iso} className={className}>
        {label ?? " "}
      </time>
    </bdi>
  );
}
