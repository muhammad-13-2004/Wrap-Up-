import Link from "next/link";
import { cn } from "@/lib/utils";

/** The WrapUp mark: a folded page with its corner turned. */
export function LogoMark({
  className,
  tone = "ink",
}: {
  className?: string;
  tone?: "ink" | "yellow";
}) {
  const bg = tone === "ink" ? "var(--color-ink)" : "var(--color-yellow)";
  const page = tone === "ink" ? "var(--color-paper)" : "var(--color-paper)";
  const fold = tone === "ink" ? "var(--color-yellow)" : "var(--color-coral)";
  return (
    <svg
      viewBox="0 0 32 32"
      aria-hidden
      className={cn("size-8 shrink-0", className)}
    >
      <rect x="1" y="1" width="30" height="30" rx="8" fill={bg} />
      <path d="M8.5 7.5h10.5l5 5v12h-15.5z" fill={page} />
      <path d="M19 7.5v5h5z" fill={fold} />
      <rect x="11.5" y="14.5" width="9.5" height="2" rx="1" fill="var(--color-ink)" />
      <rect x="11.5" y="18.5" width="9.5" height="1.4" rx="0.7" fill="var(--color-ink)" opacity=".55" />
      <rect x="11.5" y="21.3" width="6" height="1.4" rx="0.7" fill="var(--color-ink)" opacity=".55" />
    </svg>
  );
}

export function Wordmark({
  className,
  accentClassName = "text-coral",
}: {
  className?: string;
  accentClassName?: string;
}) {
  return (
    <span
      className={cn(
        "font-serif text-[1.55rem] font-[680] leading-none tracking-[-0.04em]",
        className,
      )}
      style={{ fontVariationSettings: '"opsz" 72, "SOFT" 50, "WONK" 1' }}
    >
      Wrap<span className={cn("italic", accentClassName)}>Up</span>
    </span>
  );
}

export function Logo({
  className,
  markTone = "ink",
  accentClassName,
}: {
  className?: string;
  markTone?: "ink" | "yellow";
  accentClassName?: string;
}) {
  return (
    <Link
      href="/"
      aria-label="WrapUp home"
      className={cn("inline-flex items-center gap-2.5 rounded-lg", className)}
    >
      <LogoMark tone={markTone} />
      <Wordmark accentClassName={accentClassName} />
    </Link>
  );
}
