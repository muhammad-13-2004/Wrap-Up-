"use client";

import { useRef } from "react";
import { LogOut } from "lucide-react";
import { buttonStyles } from "@/components/ui/button";
import { signOut } from "@/lib/auth/actions";
import { clearOfflineData } from "@/lib/pwa/client";
import { cn } from "@/lib/utils";

/**
 * Log out, first wiping the pages kept for offline reading, so the next person
 * on a shared device can't open the previous reader's edition.
 */
export function LogoutButton({ className, children }: { className?: string; children?: React.ReactNode }) {
  const formRef = useRef<HTMLFormElement>(null);
  const cleared = useRef(false);

  return (
    <form
      ref={formRef}
      action={signOut}
      onSubmit={(e) => {
        if (cleared.current) return;
        e.preventDefault();
        cleared.current = true;
        void clearOfflineData().finally(() => formRef.current?.requestSubmit());
      }}
    >
      <button
        type="submit"
        aria-label={children ? undefined : "Log out"}
        className={className ?? cn(buttonStyles({ variant: "ghost", size: "sm" }), "gap-2 px-3")}
      >
        {children ?? (
          <>
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Log out</span>
          </>
        )}
      </button>
    </form>
  );
}
