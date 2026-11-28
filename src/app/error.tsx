"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RotateCcw } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { buttonStyles } from "@/components/ui/button";

/** Route-level error boundary. Shows the real message in development only. */
export default function RouteError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  /** Re-fetches the page's data and renders it again (most errors here are temporary). */
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const showDetail = process.env.NODE_ENV !== "production";

  return (
    <main className="flex min-h-dvh flex-col bg-cream">
      <div className="wrap flex h-[4.5rem] items-center">
        <Logo />
      </div>
      <div className="wrap flex flex-1 flex-col justify-center py-16">
        <p className="kicker text-coral-deep">Something went wrong</p>
        <h1 className="display mt-4 max-w-4xl text-[clamp(2.6rem,8vw,6.5rem)]">
          The presses <em className="font-[440]">jammed.</em>
        </h1>
        <p className="mt-6 max-w-lg text-lg text-ink/75">
          We couldn&apos;t load this page. Try again, and if it keeps happening,
          come back in a few minutes.
        </p>
        {!showDetail && error.digest && <p className="mt-3 text-xs text-muted">Reference: {error.digest}</p>}
        {showDetail && (
          <pre className="mt-6 max-w-2xl overflow-x-auto whitespace-pre-wrap rounded-2xl bg-ink/6 p-4 text-sm text-ink/80">
            {error.message}
          </pre>
        )}
        <div className="mt-10 flex flex-wrap gap-3">
          <button type="button" onClick={() => retry()} className={buttonStyles({ size: "lg" })}>
            <RotateCcw className="size-4" /> Try again
          </button>
          <Link href="/" className={buttonStyles({ variant: "ghost", size: "lg" })}>
            Front page
          </Link>
        </div>
      </div>
    </main>
  );
}
