"use client";

import { useId, useState } from "react";
import { AlertCircle, CheckCircle2, Eye, EyeOff, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const inputBase = [
  "h-[3.25rem] w-full rounded-2xl border-2 border-ink/12 bg-white/70 px-4 text-[1rem] text-ink",
  "placeholder:text-muted/80 transition-[border-color,background-color,box-shadow] duration-200",
  "hover:border-ink/30 focus:border-ink focus:bg-white focus:outline-none focus:shadow-[0_0_0_4px_rgb(255_216_77/0.55)]",
  "aria-invalid:border-alert aria-invalid:focus:shadow-[0_0_0_4px_rgb(255_82_104/0.2)]",
].join(" ");

type FieldProps = {
  label: string;
  error?: string;
  hint?: React.ReactNode;
  children: (ids: { inputId: string; describedBy?: string; invalid: boolean }) => React.ReactNode;
  action?: React.ReactNode;
};

/** Label + control + hint/error, wired with matching ids for screen readers. */
export function Field({ label, error, hint, children, action }: FieldProps) {
  const id = useId();
  const inputId = `${id}-input`;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy = [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(" ") || undefined;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={inputId} className="text-sm font-bold">
          {label}
        </label>
        {action}
      </div>
      {children({ inputId, describedBy, invalid: Boolean(error) })}
      {hint && !error && (
        <div id={hintId} className="text-sm text-muted">
          {hint}
        </div>
      )}
      {error && (
        <p id={errorId} className="flex items-center gap-1.5 text-sm font-semibold text-alert">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({ className, ...props }: React.ComponentProps<"input">) {
  return <input className={cn(inputBase, className)} {...props} />;
}

export function PasswordInput({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? "text" : "password"}
        className={cn(inputBase, "pr-14", className)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute right-2 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-xl text-ink/60 transition-colors hover:bg-ink/6 hover:text-ink"
      >
        {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
      </button>
    </div>
  );
}

const ALERT_TONES = {
  error: { cls: "bg-coral/15 text-ink ring-coral/40", Icon: AlertCircle, iconCls: "text-alert" },
  success: { cls: "bg-teal/20 text-ink ring-teal/50", Icon: CheckCircle2, iconCls: "text-success" },
  info: { cls: "bg-yellow/40 text-ink ring-yellow-deep/60", Icon: Info, iconCls: "text-ink" },
} as const;

export function FormAlert({
  tone,
  title,
  children,
}: {
  tone: keyof typeof ALERT_TONES;
  title?: string;
  children: React.ReactNode;
}) {
  const { cls, Icon, iconCls } = ALERT_TONES[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-2xl p-4 text-sm leading-relaxed ring-1", cls)}
    >
      <Icon className={cn("mt-0.5 size-5 shrink-0", iconCls)} />
      <div>
        {title && <p className="font-bold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
