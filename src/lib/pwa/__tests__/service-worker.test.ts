import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

/**
 * Runs public/sw.js in a sandbox with a fake `self`, then sends it fetch
 * events to check what it intercepts. The worker's own caching is exercised
 * in the browser; this guards the rules that keep it out of the way.
 */
const source = readFileSync(fileURLToPath(new URL("../../../../public/sw.js", import.meta.url)), "utf8");

type Listener = (event: unknown) => void;

function loadWorker() {
  const listeners: Record<string, Listener> = {};
  const self = {
    location: { origin: "https://wrapup.test" },
    addEventListener: (type: string, fn: Listener) => (listeners[type] = fn),
    registration: {},
    clients: { claim: async () => {} },
    skipWaiting: async () => {},
  };
  const emptyCache = { match: async () => undefined, put: async () => {}, delete: async () => true, keys: async () => [] };
  const caches = { open: async () => emptyCache, match: async () => undefined, keys: async () => [], delete: async () => true };
  const context = vm.createContext({ self, URL, URLSearchParams, Headers, Response, Set, Promise, console, caches, fetch: async () => new Response("") });
  vm.runInContext(`${source}\n;globalThis.__test = { pageKey, isReadingPage, isStaticAsset };`, context);
  return { listeners, helpers: (context as { __test: { pageKey: (u: string) => string; isReadingPage: (u: URL) => boolean; isStaticAsset: (u: URL) => boolean } }).__test };
}

/** Sends a fake fetch event; returns whether the worker answered it. */
function intercepts(listeners: Record<string, Listener>, url: string, init: { method?: string; mode?: string } = {}) {
  let responded = false;
  listeners.fetch({
    request: { url, method: init.method ?? "GET", mode: init.mode ?? "cors" },
    respondWith: () => (responded = true),
    waitUntil: () => {},
    preloadResponse: Promise.resolve(undefined),
  });
  return responded;
}

describe("service worker routing", () => {
  const { listeners, helpers } = loadWorker();
  const origin = "https://wrapup.test";

  it("handles page navigations and app files", () => {
    expect(intercepts(listeners, `${origin}/newspaper`, { mode: "navigate" })).toBe(true);
    expect(intercepts(listeners, `${origin}/discover`, { mode: "navigate" })).toBe(true);
    expect(intercepts(listeners, `${origin}/_next/static/chunks/app.js`)).toBe(true);
    expect(intercepts(listeners, `${origin}/icons/icon-192.png`)).toBe(true);
  });

  it("never touches APIs, auth callbacks, form posts, data requests or other sites", () => {
    expect(intercepts(listeners, `${origin}/api/search/suggest?q=pa`)).toBe(false);
    expect(intercepts(listeners, `${origin}/auth/callback?code=x`, { mode: "navigate" })).toBe(false);
    expect(intercepts(listeners, `${origin}/newspaper`, { method: "POST", mode: "navigate" })).toBe(false);
    expect(intercepts(listeners, `${origin}/story/abc?_rsc=1`)).toBe(false);
    expect(intercepts(listeners, "https://images.publisher.example/photo.jpg")).toBe(false);
    expect(intercepts(listeners, "https://project.supabase.co/rest/v1/stories")).toBe(false);
  });

  it("keeps only reading pages for offline", () => {
    const yes = ["/", "/newspaper", "/saved", "/story/0b5c1f2e-3d4a-4b6c-8d9e-0f1a2b3c4d5e"];
    const no = ["/discover", "/search", "/preferences", "/login", "/onboarding", "/story/../preferences", "/newspaper/extra"];
    for (const p of yes) expect(helpers.isReadingPage(new URL(p, origin)), p).toBe(true);
    for (const p of no) expect(helpers.isReadingPage(new URL(p, origin)), p).toBe(false);
    expect(helpers.isReadingPage(new URL("https://elsewhere.test/newspaper"))).toBe(false);
  });

  it("stores pages without the original transfer headers", () => {
    expect(source).toMatch(/const headers = new Headers\(\);/);
    expect(source).not.toMatch(/new Headers\(response\.headers\)/);
  });

  it("keys cached pages by path plus meaningful params only", () => {
    expect(helpers.pageKey(`${origin}/newspaper?source=pwa`)).toBe(`${origin}/newspaper`);
    expect(helpers.pageKey(`${origin}/newspaper?lang=ur&utm_source=x`)).toBe(`${origin}/newspaper?lang=ur`);
    expect(helpers.pageKey(`${origin}/saved?page=2`)).toBe(`${origin}/saved?page=2`);
  });
});
