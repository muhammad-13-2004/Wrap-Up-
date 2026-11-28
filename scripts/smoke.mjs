// End-to-end smoke test against a running WrapUp server (dev, start, or a
// deployment). Checks what a signed-out visitor and the schedulers see:
// pages, redirects to login, API auth, security headers and the PWA files.
//
//   npm run smoke                                # http://localhost:3000
//   BASE_URL=https://wrapup.example.com npm run smoke
//
// Read-only. Exit code 1 if anything fails.

const BASE = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
let failures = 0;

function check(ok, label, detail = "") {
  if (!ok) failures += 1;
  console.log(`${ok ? "ok  " : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
}

const get = (path, init = {}) => fetch(`${BASE}${path}`, { redirect: "manual", ...init });

console.log(`Smoke test: ${BASE}\n`);

// 1. Public pages render.
for (const path of ["/", "/login", "/signup", "/forgot-password", "/offline"]) {
  const res = await get(path);
  const html = res.status === 200 ? await res.text() : "";
  check(res.status === 200 && html.includes("WrapUp"), `GET ${path}`, String(res.status));
}

// 2. A real story page renders; a bad id is a 404, not an error.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/^"|"$/g, "");
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim().replace(/^"|"$/g, "");
if (supabaseUrl && anonKey) {
  const [story] = await fetch(`${supabaseUrl}/rest/v1/stories?select=id,headline&limit=1`, { headers: { apikey: anonKey } }).then((r) => r.json());
  if (story) {
    const res = await get(`/story/${story.id}`);
    const html = await res.text();
    check(res.status === 200 && html.includes("Every source on this story"), "GET /story/<real id>", String(res.status));
  } else {
    console.log("skip  /story/<real id> (no stories yet)");
  }
}
{
  const res = await get("/story/not-a-real-id");
  check(res.status === 404, "GET /story/not-a-real-id is 404", String(res.status));
  // A well-formed id that doesn't exist: the page streams, so this is a
  // "soft" 404 (status 200, not-found page, noindex).
  const missing = await get("/story/00000000-0000-4000-8000-000000000000");
  const html = await missing.text();
  check((missing.status === 404 || missing.status === 200) && html.includes("noindex") && html.includes("make"), "GET /story/<unknown id> shows not-found + noindex", String(missing.status));
}

// 3. Signed-out visitors are sent to login, keeping where they were going.
for (const path of ["/newspaper", "/discover", "/search?q=petrol", "/saved", "/preferences", "/onboarding"]) {
  const res = await get(path);
  const location = res.headers.get("location") ?? "";
  const ok = res.status >= 300 && res.status < 400 && location.includes("/login?next=") && location.includes(encodeURIComponent(path.split("?")[0]));
  check(ok, `GET ${path} → login`, `${res.status} ${location}`);
}

// 4. APIs refuse callers without a session or the cron secret.
for (const [method, path] of [
  ["GET", "/api/edition/today"],
  ["POST", "/api/edition/refresh"],
  ["GET", "/api/ingest"],
  ["GET", "/api/process"],
  ["GET", "/api/editions/scheduled"],
]) {
  const res = await get(path, { method });
  check(res.status === 401 || res.status === 503, `${method} ${path} refused without auth`, String(res.status));
}
{
  const res = await get("/api/ingest", { headers: { Authorization: "Bearer not-the-secret-not-the-secret" } });
  check(res.status === 401 || res.status === 503, "GET /api/ingest refuses a wrong token", String(res.status));
}
{
  const res = await get("/api/search/suggest?q=pa");
  const body = res.status === 200 ? await res.json() : null;
  check(res.status === 200 && Array.isArray(body?.stories), "GET /api/search/suggest works", String(res.status));
}

// 5. Security headers.
{
  const res = await get("/");
  const h = (k) => res.headers.get(k) ?? "";
  check(h("x-content-type-options") === "nosniff", "X-Content-Type-Options: nosniff");
  check(h("x-frame-options") === "DENY", "X-Frame-Options: DENY");
  check(h("referrer-policy") === "strict-origin-when-cross-origin", "Referrer-Policy");
  check(h("content-security-policy").includes("frame-ancestors 'none'"), "CSP frame-ancestors");
  check(!h("x-powered-by"), "no X-Powered-By");
}

// 6. Installable app files.
{
  const res = await get("/manifest.webmanifest");
  const m = res.status === 200 ? await res.json() : {};
  const sizes = (m.icons ?? []).map((i) => i.sizes);
  check(res.status === 200 && m.display === "standalone" && sizes.includes("192x192") && sizes.includes("512x512"), "manifest is installable", `${res.status}`);
  for (const icon of m.icons ?? []) {
    const r = await get(icon.src);
    check(r.status === 200 && (r.headers.get("content-type") ?? "").includes("image/png"), `icon ${icon.src}`, String(r.status));
  }
  const sw = await get("/sw.js");
  check(sw.status === 200 && (sw.headers.get("cache-control") ?? "").includes("no-cache"), "sw.js served, never cached", `${sw.status} ${sw.headers.get("cache-control")}`);
}

console.log(failures ? `\n${failures} check(s) failed.` : "\nAll smoke checks passed.");
process.exit(failures ? 1 : 0);
