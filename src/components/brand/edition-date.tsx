"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

type Format = "long" | "weekday" | "short";

function formatToday(format: Format) {
  const now = new Date();
  if (format === "weekday") {
    return now.toLocaleDateString("en-GB", { weekday: "long" });
  }
  if (format === "short") {
    return now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  return now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/**
 * Today's date in the reader's own timezone. Rendered on the client only so
 * the server never guesses the reader's day; `fallback` shows until hydration.
 */
export function EditionDate({
  format = "long",
  fallback = "Today",
  className,
}: {
  format?: Format;
  fallback?: string;
  className?: string;
}) {
  const value = useSyncExternalStore(
    noopSubscribe,
    () => formatToday(format),
    () => null,
  );
  return <span className={className}>{value ?? fallback}</span>;
}
