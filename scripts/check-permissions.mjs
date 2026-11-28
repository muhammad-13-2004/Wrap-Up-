// Checks the live database's permissions as a signed-out visitor (anon key).
// Read-only except one no-op update (a story's headline set to its own value),
// which must be refused.
//
//   npm run check:permissions
//
// Exit code 1 if anything is more open than it should be.

const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/^"|"$/g, "");
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim().replace(/^"|"$/g, "");
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (in .env.local).");
  process.exit(2);
}

const headers = { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" };
const rest = (path, init = {}) => fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...headers, ...init.headers } });

const DENIED = (status) => status === 401 || status === 403 || status === 404;
let failures = 0;
const report = (ok, label, detail) => {
  if (!ok) failures += 1;
  console.log(`${ok ? "ok  " : "FAIL"}  ${label}${detail ? `  (${detail})` : ""}`);
};

// 1. Private tables: a signed-out visitor must not be able to read them at all.
const PRIVATE = [
  "profiles",
  "user_interests",
  "user_preferences",
  "editions",
  "edition_stories",
  "saved_stories",
  "news_sources",
  "ingestion_runs",
  "processing_runs",
  "ai_calls",
  "rate_limits",
];
for (const table of PRIVATE) {
  const res = await rest(`${table}?select=*&limit=1`);
  const body = await res.text();
  const ok = DENIED(res.status) || (res.status === 200 && body === "[]");
  report(ok, `anon cannot read ${table}`, `${res.status}`);
}

// 2. Public tables: readable (the app depends on it).
for (const table of ["interests", "news_articles", "stories", "story_sources"]) {
  const res = await rest(`${table}?select=*&limit=1`);
  report(res.status === 200, `anon can read ${table}`, `${res.status}`);
}

// 3. Public tables are read-only for visitors.
const inserts = {
  stories: { headline: "permission check", geography: "global", first_published_at: new Date().toISOString(), last_published_at: new Date().toISOString() },
  interests: { slug: "permission-check", name: "Permission check" },
  saved_stories: { user_id: "00000000-0000-0000-0000-000000000000", story_id: "00000000-0000-0000-0000-000000000000" },
  rate_limits: { key: "permission-check" },
};
for (const [table, row] of Object.entries(inserts)) {
  const res = await rest(table, { method: "POST", body: JSON.stringify(row), headers: { Prefer: "return=minimal" } });
  report(DENIED(res.status) || res.status === 400, `anon cannot insert into ${table}`, `${res.status}`);
}

// A no-op update on a real story: must change zero rows.
const [story] = await rest("stories?select=id,headline&limit=1").then((r) => r.json());
if (story) {
  const res = await rest(`stories?id=eq.${story.id}`, {
    method: "PATCH",
    body: JSON.stringify({ headline: story.headline }),
    headers: { Prefer: "return=representation" },
  });
  const body = res.status === 200 ? await res.json() : [];
  report(DENIED(res.status) || (Array.isArray(body) && body.length === 0), "anon cannot update stories", `${res.status}, ${body.length ?? 0} rows`);
}

// 4. Functions: server-only ones refuse visitors; public ones work.
const rpc = (fn, args) => rest(`rpc/${fn}`, { method: "POST", body: JSON.stringify(args) });
const zeros = Array(1024).fill(0);
for (const [fn, args] of [
  ["match_stories", { p_embedding: zeros, p_since: new Date().toISOString(), p_count: 1 }],
  ["edition_candidates", { p_since: new Date().toISOString(), p_interest_slugs: [], p_limit: 1 }],
  ["rate_limit_hit", { p_key: "permission-check", p_window_seconds: 60 }],
  ["set_my_interests", { p_slugs: [] }],
]) {
  const res = await rpc(fn, args);
  report(DENIED(res.status) || res.status === 400, `anon cannot call ${fn}`, `${res.status}`);
}
for (const [fn, args] of [
  ["browse_stories", { p_limit: 1 }],
  ["related_stories", { p_story_id: story?.id ?? "00000000-0000-0000-0000-000000000000", p_count: 1 }],
]) {
  const res = await rpc(fn, args);
  report(res.status === 200, `anon can call ${fn}`, `${res.status}`);
}

console.log(failures ? `\n${failures} check(s) failed.` : "\nAll permission checks passed.");
process.exit(failures ? 1 : 0);
