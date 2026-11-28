/* WrapUp service worker: installable app + offline reading.
 *
 * - App files (/_next/static, icons): cache first. Their names change on every
 *   build, so a cached copy is never stale.
 * - Reading pages (/newspaper, /saved, /story/<id>, /): network first. A copy
 *   is kept so they open offline. Everything else falls back to /offline.
 * - APIs, auth, server actions (POST) and other sites: never intercepted.
 * - Reader pages are personal, so their cache is wiped on logout
 *   ({type: "clear-user-data"} from the page).
 *
 * Bump VERSION to drop every old cache on the next visit.
 */
const VERSION = "v1";
const STATIC_CACHE = `wrapup-static-${VERSION}`;
const PAGE_CACHE = `wrapup-pages-${VERSION}`;
const OFFLINE_URL = "/offline";
const PAGE_LIMIT = 60;
const FRESH_MS = 10 * 60 * 1000;
const PRECACHE = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png", "/icon.svg"];

const READING_PAGES = [/^\/$/, /^\/newspaper$/, /^\/saved$/, /^\/story\/[0-9a-f-]{36}$/i];

const isReadingPage = (url) => url.origin === self.location.origin && READING_PAGES.some((re) => re.test(url.pathname));
const isStaticAsset = (url) =>
  url.origin === self.location.origin &&
  (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/icon.svg");

/** Cache key for a page: path plus meaningful params (drops ?source=pwa etc.). */
function pageKey(url) {
  const u = new URL(url, self.location.origin);
  const keep = new URLSearchParams();
  for (const k of ["lang", "page"]) if (u.searchParams.has(k)) keep.set(k, u.searchParams.get(k));
  const qs = keep.toString();
  return `${u.origin}${u.pathname}${qs ? `?${qs}` : ""}`;
}

/** Caches the JS/CSS a cached page needs, so it can hydrate offline. */
async function cacheAssetsOf(html) {
  const found = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) ?? []);
  const cache = await caches.open(STATIC_CACHE);
  await Promise.all(
    [...found].slice(0, 80).map(async (path) => {
      if (await cache.match(path)) return;
      try {
        const res = await fetch(path);
        if (res.ok) await cache.put(path, res);
      } catch {
        /* offline or gone: skip */
      }
    }),
  );
}

async function trimPages() {
  const cache = await caches.open(PAGE_CACHE);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - PAGE_LIMIT))) await cache.delete(key);
}

/** Stores a successful, same-origin, non-redirected page response. */
async function storePage(url, response) {
  if (!response.ok || response.redirected || response.type !== "basic") return false;
  if (!(response.headers.get("content-type") ?? "").includes("text/html")) return false;
  const html = await response.clone().text();
  // Keep only headers that describe the stored text. The body is already
  // decompressed, so encoding / length / connection headers would be wrong,
  // and Vary would make later lookups miss.
  const headers = new Headers();
  for (const name of ["content-type", "content-security-policy", "x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy", "link"]) {
    const value = response.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set("cache-control", "no-store");
  headers.set("x-wrapup-cached-at", String(Date.now()));
  const cache = await caches.open(PAGE_CACHE);
  await cache.delete(pageKey(url));
  await cache.put(pageKey(url), new Response(html, { status: 200, headers }));
  await Promise.all([trimPages(), cacheAssetsOf(html)]);
  return true;
}

async function fetchAndStore(url) {
  const key = pageKey(url);
  const cache = await caches.open(PAGE_CACHE);
  const existing = await cache.match(key);
  const at = Number(existing?.headers.get("x-wrapup-cached-at") ?? 0);
  if (existing && Date.now() - at < FRESH_MS) return true;
  const res = await fetch(url, { credentials: "same-origin", redirect: "follow" });
  return storePage(url, res);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      await cache.addAll(PRECACHE);
      const offline = await cache.match(OFFLINE_URL);
      if (offline) await cacheAssetsOf(await offline.text());
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, PAGE_CACHE]);
      for (const name of await caches.keys()) if (name.startsWith("wrapup-") && !keep.has(name)) await caches.delete(name);
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      await self.clients.claim();
    })(),
  );
});

async function handleNavigation(event) {
  const url = new URL(event.request.url);
  try {
    const response = (await event.preloadResponse) || (await fetch(event.request));
    if (isReadingPage(url)) event.waitUntil(storePage(url, response.clone()).catch(() => {}));
    return response;
  } catch {
    const cache = await caches.open(PAGE_CACHE);
    const cached = (await cache.match(pageKey(url))) || (await cache.match(pageKey(url), { ignoreSearch: true }));
    if (cached) return cached;
    return (await caches.match(OFFLINE_URL)) || new Response("You're offline.", { status: 503, headers: { "content-type": "text/plain" } });
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") cache.put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
  } else if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
  // Everything else (RSC data, prefetches, manifest) goes straight to the network.
});

self.addEventListener("message", (event) => {
  const data = event.data ?? {};
  const reply = (payload) => event.ports?.[0]?.postMessage(payload);

  if (data.type === "clear-user-data") {
    event.waitUntil(caches.delete(PAGE_CACHE).then(() => reply({ ok: true })));
  } else if (data.type === "cache-pages" && Array.isArray(data.urls)) {
    const urls = data.urls
      .map((u) => {
        try {
          return new URL(u, self.location.origin);
        } catch {
          return null;
        }
      })
      .filter((u) => u && isReadingPage(u))
      .slice(0, 40);
    event.waitUntil(
      (async () => {
        let saved = 0;
        for (const u of urls) {
          try {
            if (await fetchAndStore(u.href)) saved += 1;
          } catch {
            /* offline or failed: keep going */
          }
        }
        reply({ ok: true, saved, total: urls.length });
      })(),
    );
  }
});
