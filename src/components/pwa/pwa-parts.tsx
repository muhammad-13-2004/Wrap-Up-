"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Download, Share, WifiOff } from "lucide-react";
import { captureInstallPrompt, keepForOffline, promptInstall, useInstallState, useIsOffline } from "@/lib/pwa/client";
import { cn } from "@/lib/utils";

// Registered at module load so the one-time `beforeinstallprompt` isn't missed.
if (typeof window !== "undefined") captureInstallPrompt();

/** Pages that are worth keeping for offline reading once the reader has opened them. */
const OFFLINE_WORTHY = [/^\/newspaper$/, /^\/saved$/, /^\/story\/[0-9a-f-]{36}$/i];

/**
 * Registers the service worker (production only: in development it would
 * cache hot-reloaded files) and keeps each reading page the reader opens
 * available offline, including ones reached by in-app navigation.
 */
export function ServiceWorkerRegister() {
  const pathname = usePathname();

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((error) => {
      console.warn("[pwa] service worker registration failed", error);
    });
  }, []);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !navigator.onLine) return;
    if (!OFFLINE_WORTHY.some((re) => re.test(pathname))) return;
    // Let the page settle first; the worker skips pages it cached recently.
    const t = window.setTimeout(() => void keepForOffline([window.location.pathname + window.location.search]), 1500);
    return () => window.clearTimeout(t);
  }, [pathname]);

  return null;
}

/** A slim bar while the device is offline. */
export function OfflineBanner() {
  const offline = useIsOffline();
  if (!offline) return null;
  return (
    <div role="status" className="sticky top-0 z-50 bg-ink text-paper">
      <p className="wrap flex items-center gap-2 py-2 text-sm font-semibold">
        <WifiOff aria-hidden className="size-4 shrink-0 text-yellow" />
        You&apos;re offline. You can read pages you&apos;ve opened before; anything new waits for the connection.
      </p>
    </div>
  );
}

/**
 * "Install WrapUp" button where the browser supports it, Add to Home Screen
 * steps on iPhone / iPad, nothing once installed or where it isn't possible.
 */
export function InstallApp({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const state = useInstallState();
  const [message, setMessage] = useState<string | null>(null);

  if (state === "installed" || state === "unavailable") return null;

  if (state === "ios") {
    return (
      <p className={cn("flex items-start gap-2 text-sm leading-relaxed", tone === "dark" ? "text-paper/75" : "text-ink/70", className)}>
        <Share aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          Install WrapUp: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.
        </span>
      </p>
    );
  }

  return (
    <div className={cn("flex flex-col items-start gap-1", className)}>
      <button
        type="button"
        onClick={async () => {
          const accepted = await promptInstall();
          setMessage(accepted ? "Installing WrapUp…" : null);
        }}
        className={cn(
          "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors",
          tone === "dark" ? "bg-yellow text-ink hover:bg-yellow-deep" : "ring-2 ring-ink/15 hover:bg-ink hover:text-paper hover:ring-ink",
        )}
      >
        <Download className="size-4" /> Install the app
      </button>
      {message && (
        <p role="status" className="text-xs font-semibold text-muted">
          {message}
        </p>
      )}
    </div>
  );
}
