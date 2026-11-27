import { Check, KeyRound, Mail } from "lucide-react";
import { EditionDate } from "@/components/brand/edition-date";
import { cn } from "@/lib/utils";

function MiniPaper({ className, accent }: { className?: string; accent: string }) {
  return (
    <div className={cn("w-56 rounded-lg bg-paper p-3.5 text-ink shadow-[0_24px_40px_-24px_rgb(0_0_0/0.7)]", className)}>
      <div
        className="text-center font-serif text-xl font-[700] leading-none tracking-[-0.04em]"
        style={{ fontVariationSettings: '"opsz" 144, "SOFT" 60, "WONK" 1' }}
      >
        Wrap<span className="italic">Up</span>
      </div>
      <div className="mt-2 border-y-2 border-double border-ink py-0.5 text-center text-[0.5rem] font-bold uppercase tracking-widest">
        <EditionDate format="weekday" fallback="Daily" /> edition
      </div>
      <div className="mt-2.5 grid grid-cols-3 gap-2">
        <span className={cn("col-span-2 h-12 rounded", accent)} />
        <span className="space-y-1">
          <span className="block h-1.5 rounded-full bg-ink" />
          <span className="block h-1.5 w-3/4 rounded-full bg-ink" />
          <span className="block h-1 rounded-full bg-ink/20" />
          <span className="block h-1 w-1/2 rounded-full bg-ink/20" />
        </span>
      </div>
      <div className="mt-2 space-y-1">
        <span className="block h-1 rounded-full bg-ink/20" />
        <span className="block h-1 w-5/6 rounded-full bg-ink/20" />
      </div>
    </div>
  );
}

/** Fanned stack of editions for the login panel. */
export function LoginArt() {
  return (
    <div className="relative h-64">
      <MiniPaper accent="bg-coral" className="absolute left-0 top-6 -rotate-12" />
      <MiniPaper accent="bg-teal" className="absolute left-16 top-2 -rotate-3" />
      <MiniPaper accent="bg-yellow" className="absolute left-32 top-8 rotate-6" />
    </div>
  );
}

const SIGNUP_STEPS: { key: string; label: React.ReactNode }[] = [
  { key: "interests", label: "Choose your interests" },
  { key: "region", label: "Pakistan, global or both" },
  {
    key: "language",
    label: (
      <>
        English or <span lang="ur" className="text-base leading-none">اردو</span>
      </>
    ),
  },
  { key: "edition", label: "Your edition, every day" },
];

/** Onboarding preview for the signup panel. */
export function SignupArt() {
  return (
    <ol className="max-w-sm space-y-2.5">
      {SIGNUP_STEPS.map((step, i) => (
        <li
          key={step.key}
          className={cn(
            "flex items-center gap-3 rounded-2xl px-4 py-3 text-[0.95rem] font-bold",
            i === 0 ? "bg-ink text-paper" : "bg-paper/80 text-ink",
          )}
        >
          <span
            className={cn(
              "grid size-7 shrink-0 place-items-center rounded-full text-xs",
              i === 0 ? "bg-yellow text-ink" : "bg-ink/10",
            )}
          >
            {i === 0 ? <Check className="size-4" strokeWidth={3} /> : i + 1}
          </span>
          <span>{step.label}</span>
        </li>
      ))}
    </ol>
  );
}

/** Envelope and key for the password reset panel. */
export function ResetArt() {
  return (
    <div className="relative h-56">
      <div className="absolute left-0 top-4 grid h-40 w-60 -rotate-6 place-items-center rounded-2xl bg-paper text-ink shadow-[0_24px_40px_-24px_rgb(0_0_0/0.6)]">
        <Mail className="size-16" strokeWidth={1.4} />
      </div>
      <div className="absolute left-44 top-24 grid size-24 rotate-12 place-items-center rounded-full bg-yellow text-ink shadow-[0_24px_40px_-24px_rgb(0_0_0/0.6)]">
        <KeyRound className="size-10" strokeWidth={1.8} />
      </div>
    </div>
  );
}
