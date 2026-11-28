"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/** A date in the reader's own timezone and language ("28 Nov, 14:05"). */
export function LocalDate({ iso, lang = "en", withTime = true, className }: { iso: string; lang?: "en" | "ur"; withTime?: boolean; className?: string }) {
  const label = useSyncExternalStore(
    noopSubscribe,
    () =>
      new Date(iso).toLocaleString(lang === "ur" ? "ur-PK" : "en-GB", {
        day: "numeric",
        month: "short",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : { year: "numeric" }),
      }),
    () => null,
  );
  return (
    <bdi>
      <time dateTime={iso} className={className}>
        {label ?? " "}
      </time>
    </bdi>
  );
}
