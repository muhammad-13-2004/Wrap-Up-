"use client";

import { useSyncExternalStore } from "react";

/**
 * Browser-side helpers for the service worker (public/sw.js): messaging,
 * online status, and the install prompt. All of them no-op where a feature
 * isn't supported, so the app works the same without them.
 */

type SwReply = { ok: boolean; saved?: number; total?: number };

/** Sends a message to the active service worker and waits for its reply. */
export async function postToServiceWorker(message: Record<string, unknown>, timeoutMs = 20_000): Promise<SwReply | null> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  const worker = navigator.serviceWorker.controller ?? registration?.active;
  if (!worker) return null;
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const timer = window.setTimeout(() => resolve(null), timeoutMs);
    channel.port1.onmessage = (e) => {
      window.clearTimeout(timer);
      resolve(e.data as SwReply);
    };
    worker.postMessage(message, [channel.port2]);
  });
}

/** Removes the reader's cached pages (call before logging out). */
export function clearOfflineData() {
  return postToServiceWorker({ type: "clear-user-data" }, 3_000);
}

/** Asks the service worker to keep these pages for offline reading. */
export function keepForOffline(urls: string[]) {
  return postToServiceWorker({ type: "cache-pages", urls });
}

// --- Online status ---------------------------------------------------------
function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

/** True when the browser reports no network. Always false on the server. */
export function useIsOffline() {
  return useSyncExternalStore(
    subscribeOnline,
    () => !navigator.onLine,
    () => false,
  );
}

// --- Install prompt --------------------------------------------------------
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
const installListeners = new Set<() => void>();
const notifyInstall = () => installListeners.forEach((l) => l());

/** Call once, as early as possible: the browser fires the event only once. */
export function captureInstallPrompt() {
  if (typeof window === "undefined") return;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it for our own button
    deferredPrompt = e as BeforeInstallPromptEvent;
    notifyInstall();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferredPrompt = null;
    notifyInstall();
  });
}

export type InstallState = "installed" | "prompt" | "ios" | "unavailable";

function installState(): InstallState {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (installed || standalone) return "installed";
  if (deferredPrompt) return "prompt";
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "unavailable";
}

export function useInstallState() {
  return useSyncExternalStore(
    (cb) => {
      installListeners.add(cb);
      return () => installListeners.delete(cb);
    },
    installState,
    () => "unavailable" as InstallState,
  );
}

/** Shows the browser's install dialog. Returns whether the reader accepted. */
export async function promptInstall() {
  const prompt = deferredPrompt;
  if (!prompt) return false;
  await prompt.prompt();
  const { outcome } = await prompt.userChoice;
  deferredPrompt = null;
  notifyInstall();
  return outcome === "accepted";
}
