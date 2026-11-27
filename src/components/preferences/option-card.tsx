"use client";

import { Check, ChevronDown } from "lucide-react";
import type { Tone } from "@/lib/content/categories";
import { cn } from "@/lib/utils";

const SELECTED: Record<Tone, string> = {
  yellow: "bg-yellow text-ink ring-ink",
  coral: "bg-coral text-ink ring-ink",
  teal: "bg-teal text-ink ring-ink",
  purple: "bg-purple text-paper ring-ink",
};

/** A large radio-style choice card. Use inside an element with role="radiogroup". */
export function OptionCard({
  selected,
  tone,
  onSelect,
  title,
  children,
  className,
  dir,
  lang,
}: {
  selected: boolean;
  tone: Tone;
  onSelect: () => void;
  title: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
  dir?: "rtl" | "ltr";
  lang?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      dir={dir}
      lang={lang}
      className={cn(
        "group relative flex w-full flex-col items-start gap-2 rounded-[1.5rem] p-5 text-start ring-2 transition-[background-color,box-shadow,color,translate] duration-300 ease-[var(--ease-editorial)] sm:p-6",
        "hover:-translate-y-0.5 focus-visible:outline-offset-4",
        selected ? SELECTED[tone] : "bg-white/70 text-ink ring-ink/10 hover:ring-ink/30",
        className,
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute top-4 grid size-7 place-items-center rounded-full transition-[background-color,scale] duration-300",
          dir === "rtl" ? "left-4" : "right-4",
          selected ? "scale-100 bg-ink text-paper" : "scale-90 bg-ink/8 text-transparent",
        )}
      >
        <Check className="size-4" strokeWidth={3} />
      </span>
      <span className={cn("display text-[1.7rem] leading-none sm:text-[2rem]", dir === "rtl" ? "pl-10" : "pr-10")}>{title}</span>
      {children && <span className="text-[0.95rem] leading-relaxed opacity-80">{children}</span>}
    </button>
  );
}

/** Native select styled to match the form fields. */
export function SelectField({
  id,
  label,
  value,
  onChange,
  children,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
  hint?: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-bold">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-[3.25rem] w-full appearance-none rounded-2xl border-2 border-ink/12 bg-white/70 pl-4 pr-12 text-[1rem] text-ink transition-[border-color,box-shadow] hover:border-ink/30 focus:border-ink focus:shadow-[0_0_0_4px_rgb(255_216_77/0.55)] focus:outline-none"
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-ink/60" />
      </div>
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}
