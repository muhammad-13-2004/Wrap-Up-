"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { setStorySaved } from "@/lib/stories/actions";
import { cn } from "@/lib/utils";

/**
 * Bookmark toggle. Updates instantly and rolls back if the server says no.
 * Signed-out readers get a link to log in and come back to this story.
 */
export function SaveButton({
  storyId,
  initialSaved,
  signedIn,
  variant = "icon",
  className,
}: {
  storyId: string;
  initialSaved: boolean;
  signedIn: boolean;
  variant?: "icon" | "pill";
  className?: string;
}) {
  const [saved, setSaved] = useState(initialSaved);
  const [optimistic, setOptimistic] = useOptimistic(saved);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const label = optimistic ? "Saved" : "Save";
  const Icon = optimistic ? BookmarkCheck : Bookmark;
  const base =
    variant === "pill"
      ? "inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-bold ring-2 transition-colors"
      : "grid size-10 shrink-0 place-items-center rounded-full transition-colors";
  const tone = optimistic
    ? variant === "pill"
      ? "bg-yellow ring-yellow hover:bg-yellow-deep hover:ring-yellow-deep"
      : "bg-yellow text-ink hover:bg-yellow-deep"
    : variant === "pill"
      ? "ring-ink/15 hover:bg-ink hover:text-paper hover:ring-ink"
      : "text-ink/70 hover:bg-ink/6 hover:text-ink";

  if (!signedIn) {
    return (
      <Link
        href={`/login?next=${encodeURIComponent(`/story/${storyId}`)}`}
        aria-label="Log in to save this story"
        className={cn(base, tone, className)}
      >
        <Bookmark className="size-4" />
        {variant === "pill" && <span>Save</span>}
      </Link>
    );
  }

  return (
    <span className={cn("relative inline-flex flex-col items-start", className)}>
      <button
        type="button"
        aria-pressed={optimistic}
        aria-label={variant === "icon" ? (optimistic ? "Remove from saved" : "Save story") : undefined}
        title={optimistic ? "Remove from saved" : "Save for later"}
        disabled={pending}
        onClick={() => {
          const next = !optimistic;
          setError(null);
          startTransition(async () => {
            setOptimistic(next);
            const result = await setStorySaved(storyId, next);
            if (result.ok) setSaved(result.saved);
            else setError(result.error);
          });
        }}
        className={cn(base, tone, "disabled:cursor-wait")}
      >
        <Icon className="size-4" />
        {variant === "pill" && <span>{label}</span>}
      </button>
      {error && (
        <span role="status" className="absolute right-0 top-full z-10 mt-1 w-56 rounded-lg bg-ink px-3 py-2 text-xs font-semibold text-paper">
          {error}
        </span>
      )}
    </span>
  );
}
