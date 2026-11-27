"use client";

import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import type { AuthResult } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";

const COOLDOWN_SECONDS = 60;

/** "We sent you a link" state, with a rate-limited resend. */
export function CheckEmail({
  email,
  title,
  children,
  onResend,
  onBack,
  backLabel = "Use a different email",
}: {
  email: string;
  title: string;
  children: React.ReactNode;
  onResend?: () => Promise<AuthResult>;
  onBack?: () => void;
  backLabel?: string;
}) {
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setInterval(() => setCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [cooldown]);

  return (
    <div className="space-y-6" role="status" aria-live="polite">
      <span className="grid size-16 place-items-center rounded-2xl bg-teal">
        <MailCheck className="size-8" />
      </span>
      <h2 className="display text-[2.4rem] sm:text-[2.6rem]">{title}</h2>
      <div className="space-y-3 text-muted">
        <p>
          We sent a link to <strong className="break-all text-ink">{email}</strong>.
        </p>
        {children}
        <p className="text-sm">
          Can&apos;t find it? Check your spam folder. Open the link in this same browser.
        </p>
      </div>

      {notice && <FormAlert tone={notice.tone}>{notice.text}</FormAlert>}

      <div className="flex flex-wrap gap-3">
        {onResend && (
          <button
            type="button"
            disabled={cooldown > 0 || sending}
            onClick={async () => {
              setSending(true);
              setNotice(null);
              const result = await onResend();
              setSending(false);
              if (result.ok) {
                setNotice({ tone: "success", text: "Sent again. It can take a minute to arrive." });
                setCooldown(COOLDOWN_SECONDS);
              } else {
                setNotice({ tone: "error", text: result.error });
              }
            }}
            className={buttonStyles({ size: "md" })}
          >
            {sending ? "Sending..." : cooldown > 0 ? `Resend in ${cooldown}s` : "Resend the link"}
          </button>
        )}
        {onBack && (
          <button type="button" onClick={onBack} className={cn(buttonStyles({ variant: "ghost", size: "md" }))}>
            {backLabel}
          </button>
        )}
      </div>
    </div>
  );
}
