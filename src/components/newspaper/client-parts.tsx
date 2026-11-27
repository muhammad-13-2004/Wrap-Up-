"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { gsap } from "@/lib/animation/gsap";
import { ease, useEditorialMotion } from "@/lib/animation/motion";
import { refreshEdition } from "@/lib/editions/actions";
import { cn } from "@/lib/utils";
import type { Lang } from "./labels";

const noopSubscribe = () => () => {};

/** "Good morning, Ayesha" in the reader's own local time. */
export function Greeting({ name, lang }: { name: string | null; lang: Lang }) {
  const hour = useSyncExternalStore(noopSubscribe, () => new Date().getHours(), () => null);
  const part = hour === null ? null : hour < 12 ? 0 : hour < 17 ? 1 : 2;
  const en = ["Good morning", "Good afternoon", "Good evening"];
  const ur = ["صبح بخیر", "سہ پہر بخیر", "شام بخیر"];
  if (part === null) return <span>&nbsp;</span>;
  const text = (lang === "ur" ? ur : en)[part];
  const comma = lang === "ur" ? "، " : ", ";
  return (
    <span>
      {text}
      {name ? (
        <>
          {comma}
          <bdi>{name}</bdi>
        </>
      ) : null}
    </span>
  );
}

/** Weekday in the reader's locale and timezone. */
export function Weekday({ lang }: { lang: Lang }) {
  const value = useSyncExternalStore(
    noopSubscribe,
    () => new Date().toLocaleDateString(lang === "ur" ? "ur-PK" : "en-GB", { weekday: "long" }),
    () => null,
  );
  return <>{value ?? (lang === "ur" ? "آج" : "Daily")}</>;
}

export function LongDate({ lang }: { lang: Lang }) {
  const value = useSyncExternalStore(
    noopSubscribe,
    () => new Date().toLocaleDateString(lang === "ur" ? "ur-PK" : "en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    () => null,
  );
  return <>{value ?? " "}</>;
}

export function LocalTime({ iso }: { iso: string }) {
  const value = useSyncExternalStore(
    noopSubscribe,
    () => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }),
    () => null,
  );
  return <time dateTime={iso}>{value ?? " "}</time>;
}

/** Rebuild today's edition from the latest stories (rate-limited server-side). */
export function RefreshButton({ availableAt, className }: { availableAt: string | null; className?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [waitUntil, setWaitUntil] = useState<number | null>(availableAt ? Date.parse(availableAt) : null);
  // Clock starts after hydration so server and client render the same label.
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    if (!waitUntil) return;
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 1000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [waitUntil]);

  const secondsLeft = waitUntil && now !== null ? Math.max(0, Math.ceil((waitUntil - now) / 1000)) : 0;
  const disabled = pending || secondsLeft > 0;

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={async () => {
          setPending(true);
          setMessage(null);
          const result = await refreshEdition();
          setPending(false);
          if (result.ok) {
            setWaitUntil(Date.now() + 2 * 60 * 1000);
            router.refresh();
          } else {
            setMessage(result.error);
            if (result.retryAt) setWaitUntil(Date.parse(result.retryAt));
          }
        }}
        className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold ring-2 ring-ink/15 transition-colors hover:bg-ink hover:text-paper hover:ring-ink disabled:pointer-events-none disabled:opacity-50"
      >
        {pending ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
        {pending ? "Refreshing…" : secondsLeft > 0 ? `Refresh in ${secondsLeft}s` : "Refresh edition"}
      </button>
      {message && (
        <p role="status" className="text-xs font-semibold text-alert">
          {message}
        </p>
      )}
    </div>
  );
}

/** Masthead title reveal and staggered story entrances. Respects reduced motion. */
export function NewspaperMotion({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEditorialMotion(ref, (root) => {
    const q = gsap.utils.selector(root);
    // The title holds a client-rendered weekday, so it's animated as a block
    // (splitting it into words would fight React's update after hydration).
    const title = q("[data-edition-title]")[0];
    if (title) {
      gsap.set(title, { visibility: "visible" });
      gsap.fromTo(title, { yPercent: 30, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 1, ease: ease.expo, delay: 0.1 });
    }
    gsap.fromTo(q("[data-masthead-part]"), { y: 16, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.06, ease: ease.out, delay: 0.3 });
    q("[data-reveal]").forEach((el) => {
      gsap.fromTo(
        el,
        { y: 40, autoAlpha: 0 },
        { y: 0, autoAlpha: 1, duration: 0.8, ease: ease.out, scrollTrigger: { trigger: el, start: "top 90%", once: true } },
      );
    });
  });
  return <div ref={ref}>{children}</div>;
}
