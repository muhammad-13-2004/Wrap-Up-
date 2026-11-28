import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { OfflineLibrary } from "@/components/pwa/offline-library";

export const metadata: Metadata = { title: "Offline", robots: { index: false } };

/**
 * Shown by the service worker when a page isn't available offline. Static,
 * so it's cached when the app is installed.
 */
export default function OfflinePage() {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="border-b border-ink/10">
        <div className="wrap flex h-[4.5rem] items-center">
          <Logo />
        </div>
      </header>
      <main className="wrap py-12 sm:py-16">
        <div className="max-w-xl -rotate-1 rounded-2xl bg-yellow p-6 sm:p-8">
          <p className="kicker flex items-center gap-2">
            <WifiOff aria-hidden className="size-4" /> No connection
          </p>
          <h1 className="display mt-3 text-[clamp(2rem,6vw,3.2rem)] leading-[0.98]">The presses can&apos;t reach you right now.</h1>
          <p className="mt-3 leading-relaxed text-ink/80">
            This page hasn&apos;t been saved on this device. Pages you&apos;ve opened before, and your saved stories, can still be
            read below. New stories arrive once you&apos;re back online.
          </p>
        </div>
        <OfflineLibrary />
      </main>
    </div>
  );
}
