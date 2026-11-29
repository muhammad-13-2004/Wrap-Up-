# WrapUp: working context

Handoff notes for whoever picks this up next (human or Claude). Keep this file
current: update it at the end of every stage or significant change.

Last updated: 2026-11-28 (Stage 8 built and migration 0007 applied; not deployed yet)

---

## The product in one paragraph

WrapUp is a personalized digital newspaper ("Your world. Your news. Your
WrapUp."). Users sign up, pick interests, geography (Pakistan / Global / both),
language (English / Urdu) and reading depth, and get a daily edition built from
real RSS news, grouped into stories and summarised by AI, with every story
linked to its original publishers. The full brief is the original prompt in the
first session; this file tracks what has actually been built.

## Working agreements (from the user)

1. **Build in stages and show each one before starting the next.** UI first so
   design issues are caught early.
2. **Every screen must be mobile responsive.** Check it at 375px (mobile),
   768px (tablet) and desktop before calling anything done. No horizontal
   scroll at any width.
3. **Nothing fake.** No mock news, fake auth or fake AI output. If something
   isn't connected, say so in the UI.
4. Design inspiration: https://endpage-nascon.vercel.app/ (take ideas, don't
   copy). The user approved the current WrapUp design direction.
5. User preferences live in normal Supabase tables, not embeddings.
   Embeddings are only for articles and stories (clustering and search).

## Stage status

| Stage | Scope                                                            | Status                                                                                        |
| ----- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| 1     | Design system, landing page, login / signup / forgot-password UI | **Done**, design approved                                                                     |
| 2     | Real Supabase Auth, tested end to end                            | **Done**, user-tested                                                                         |
| 3     | Onboarding (6 steps) + `/preferences`, saved in Supabase         | **Done**, user-tested + checked at 375 / 768 / desktop                                        |
| 4     | RSS ingestion, normalisation, dedupe                             | **Done**, live runs verified; hourly scheduling needs a deployment                            |
| 5     | AI provider layer, clustering, summaries                         | **Working**, live-tested on 41 articles. Open: Urdu-only summary quality with gpt-oss-20b     |
| 6     | Personalisation ranking + daily edition (`/newspaper`)           | **Done**, live edition checked at 375 / 768 / desktop, EN + UR; scheduling needs a deployment |
| 7     | Discover, story detail, search, saved                            | **Done**, migration 0006 applied; live-checked signed in at 375 / 768 / desktop               |
| 8     | PWA, hardening, tests, README, deploy docs                       | **Built**, migration 0007 applied + verified; offline checked on a production build; not deployed |

---

## What's done (Stage 1)

- Next.js 16.4 app (App Router, **Cache Components on**, Turbopack), React 19,
  TypeScript strict, Tailwind v4, GSAP + ScrollTrigger + SplitText,
  React Hook Form + Zod, Lucide.
- **Design tokens** in `src/app/globals.css`: the default Tailwind palette is
  cleared. Colours: paper, cream, ink, yellow, coral, teal, purple, muted,
  alert, success. Utilities: `display`, `kicker`, `halftone`, `wrap`,
  `numeral-outline`.
- **Fonts**: Fraunces (headlines), Manrope (UI), Noto Nastaliq Urdu (anything
  with `lang="ur"`).
- **Landing** `/`: dateline, sticky header with sliding nav indicator and
  mobile full-screen menu, hero, category marquee, How it works, Explore
  categories, Today's front page (honest empty state), About, final CTA,
  footer.
- **Auth UI** `/login`, `/signup`, `/forgot-password`: split colour-panel
  layout, validation, password rules, `?interest=` pre-select chip on signup.
  The forms call `src/lib/auth/auth-service.ts`, which currently returns a
  "not connected yet" error on purpose.
- `/not-found` page, a route transition in `src/app/template.tsx`, an SVG
  favicon.
- Verified: typecheck, lint and build pass; checked at 375 / 768 / desktop; no
  horizontal overflow.

## Stage 2 (Supabase Auth): status

Supabase project facts (checked via the public auth settings endpoint):
email confirmation is ON, Google provider is OFF, signups enabled.
`.env.local` has the URL + publishable key (values are quoted, which is fine).

Done:

- [x] `@supabase/supabase-js` 2.119 + `@supabase/ssr`.
- [x] `src/lib/supabase/env.ts` (env check + "not configured" message),
      `server.ts`, `client.ts`, `proxy.ts` (session refresh with `getClaims`).
- [x] `src/proxy.ts`: signed-out visitors on `/onboarding`, `/newspaper`,
      `/preferences`, `/saved`, `/reset-password` go to `/login?next=...`;
      signed-in users on `/login` and `/signup` go to `/newspaper`. Route lists
      are in `src/lib/auth/routes.ts`, which also has `safeNextPath`
      (blocks off-site redirects).
- [x] `src/lib/auth/dal.ts`: `getCurrentUser`, `requireUser`,
      `requireOnboardedUser`, `requireUserNeedingOnboarding`. Uses `getUser()`
      plus the profile row. Call these only inside `<Suspense>`.
- [x] `src/lib/auth/actions.ts` (server actions, inputs re-validated with
      Zod): signIn, signUp (sends `full_name` metadata,
      `emailRedirectTo=/auth/callback?next=/onboarding[?interest=]`),
      resendConfirmation, requestPasswordReset (doesn't reveal whether the
      account exists), updatePassword, signInWithGoogle, signOut.
      Error messages are in `src/lib/auth/errors.ts`.
- [x] `/auth/callback` handles a PKCE `code` and `token_hash` + `type`, and
      sends failures to `/login?error=link_invalid|access_denied|not_configured`.
- [x] `/reset-password` page + form. "Check your inbox" state with a 60s
      resend cooldown. Login offers a resend for unconfirmed emails.
- [x] `/onboarding` (welcome + labelled "coming next" steps, shows the
      `?interest=` chip) and `/newspaper` placeholders, `AppHeader` with
      log out, `src/app/error.tsx`.
- [x] Migration written: `supabase/migrations/20261127000001_profiles.sql`
      (profiles, RLS owner read/update, signup trigger, updated_at trigger,
      backfill). Idempotent.
- [x] Verified signed-out flows with curl and the browser: protected-route
      redirects, callback errors, error alert on mobile, no overflow.
      typecheck, lint and build pass.

Confirmed working (2026-11-27):

- [x] Migration applied. A read of `profiles` with the publishable key returns
      401 / 42501, so the table exists and anon is blocked.
- [x] The user signed up in their own browser, clicked the confirmation link,
      `/auth/callback` exchanged the code, and they landed on `/onboarding`.
- [x] Fixed after that test:
  - Dev logs printed server action arguments, including the plaintext
    password. Now `logging.serverFunctions: false` in `next.config.ts`.
  - `/onboarding` threw "Date.now() while prerendering" from supabase-js.
    Now `await connection()` at the top of `getCurrentUser` in `dal.ts`.

- [x] User-tested and confirmed in the server log: `/onboarding` reloads
      cleanly after the fix; logout then login works; forgot password, email
      link, `/reset-password`, save, then `/onboarding` works. No action
      arguments in the log any more.
- [ ] Not done: Claude hasn't seen the signed-in pages at 375 / 768 (the
      user tested in their own browser). Do it at the start of Stage 3 once
      a session exists in the browser pane.

Known gaps / follow-ups:

- If an email link fails, Supabase may put the error in the URL hash
  (`#error=...`), which the server can't read; `/auth/callback` only handles
  query params. Consider a small client handler on `/login` if users hit it.
- The landing header always shows "Log in / Create your newspaper", even when
  signed in. It could show "My newspaper" (needs a client-side session check
  so the landing page stays static).
- No automated tests yet for `safeNextPath` / routing. Add them with Vitest in
  the testing stage.

## Stage 3 (Onboarding + Preferences): status

Done (code):

- [x] Migration `supabase/migrations/20261127000002_preferences.sql`:
  - `interests` (15 topics with Urdu names + 47 subtopics via
    `parent_slug`; public read).
  - `user_interests` (owner read / insert / delete).
  - `user_preferences` (coverage pakistan|global|both, region, language
    en|ur, reading_depth quick|balanced|in_depth, edition_time,
    timezone, onboarding_step 1-6; owner read / insert / update).
  - RPC `set_my_interests(text[])`: replaces a user's interests in one
    transaction, as the caller (RLS applies).
  - Idempotent seed.
- [x] `src/lib/content/preferences.ts`: option lists (coverage, regions,
      language, depth, edition times, tone cycle).
      `src/lib/validation/preferences.ts`: per-step discriminated union and
      the full `/preferences` form schema.
- [x] `src/lib/preferences/queries.ts`:
  - `getInterestCatalog()` uses `"use cache"` + `cacheLife("hours")` via a
    cookie-less client (`src/lib/supabase/public.ts`).
  - `getUserPreferences()` returns defaults when no row exists.
- [x] `src/lib/preferences/actions.ts`:
  - `saveOnboardingStep` (saves the step's data and advances
    `onboarding_step`).
  - `setOnboardingPosition` (Back).
  - `completeOnboarding` (checks a prefs row and at least one interest,
    then sets `profiles.onboarding_completed`).
  - `updatePreferences`.
  - Subtopics are only kept when their parent topic is selected.
- [x] Pickers in `src/components/preferences/`: interest cards with
      expanding subtopics, coverage + region select, language (Urdu card is
      RTL in Nastaliq), reading depth + edition time. The honest note is
      that scheduled delivery isn't on yet.
- [x] `PersonalEditionPreview`: the paper's structure built from real
      choices (sections, coverage, language with RTL masthead, depth,
      time). No invented headlines.
- [x] `/onboarding`: six steps.
  - GSAP progress bar and step entrance; focus moves to each step heading.
  - Fixed action bar.
  - Resumes at the saved step after a refresh.
  - `?interest=` pre-selects a topic when nothing is saved yet.
- [x] `/preferences`: all sections plus account (name, email, log out),
      sticky save bar with Discard, and an anchor nav on desktop.
- [x] `/newspaper` now shows the saved setup. The AppHeader has
      "My newspaper" / "Preferences" links once onboarded.
- [x] typecheck, lint and build pass. Signed-out redirect for `/preferences`
      works.

Verified (2026-11-27):

- [x] Migration 0002 applied by the user.
- [x] The user completed all six steps in their own browser, and the rows
      appear in `user_preferences` / `user_interests`. The server log shows
      five step saves, then complete, then `/newspaper`. Before the
      migration, the error page correctly showed the "run migration 0002"
      message.
- [x] Fixed a Next 16 warning: added `data-scroll-behavior="smooth"` to
      `<html>` (the site uses CSS smooth scroll).

- [x] Claude's check in the browser pane (the user is signed in there; never
      log them out):
  - `/newspaper` and `/preferences` at 375 / 768 / desktop with no
    horizontal scroll; the header collapses to icons on mobile.
  - Preferences save round-trip: a subtopic was added, saved, survived a
    reload, then removed and saved again. The server log shows both POSTs.
    The user's settings are back as they were.
  - Signed-in `/onboarding` and `/login` both redirect to `/newspaper`.
- [x] Fixed during that check:
  - Interest grid rows stretched unselected cards next to an expanded one
    (`items-start`).
  - The "Saved" notice stayed forever; it now auto-hides after 4s.

Not seen by Claude:

- [ ] The onboarding-only parts (progress bar, fixed action bar, step
      transitions, step-6 preview) at 375 / 768. The pickers inside them are
      the same components checked on `/preferences`. To re-walk onboarding:
      `update public.profiles set onboarding_completed = false where id = '<uuid>';`
      Saved choices are kept and the flow resumes at the saved step.

Not built yet (deliberately):

- The whole interface switching to Urdu when language = ur. Only the
  preview and the Urdu card are RTL so far. Full UI translation belongs
  with the newspaper / story screens.
- Scheduled edition delivery at `edition_time` (Stage 6 + cron).

## Stage 4 (News ingestion): status

Feed check on 2026-11-27 (results recorded in `src/lib/ingestion/sources.ts`):

- **Enabled (25 feeds):**
  - Pakistan English: Dawn (Pakistan, Business, World, Sport, Tech),
    Express Tribune (Pakistan, Business, Technology, Sports), Business
    Recorder, APP National, Geo English.
  - Pakistan Urdu: Jang, Express Urdu, BBC Urdu.
  - Global: BBC (World, Business, Tech, Science, Health), NPR World,
    TechCrunch, The Verge, Ars Technica, ScienceDaily.
- **Disabled, with reasons in the config:**
  - The News: stale feed, newest item Nov 2025.
  - Geo Urdu: no RSS, redirects to the homepage.
  - The Guardian: 403 to automated readers; respected, not bypassed.
    Their Open Platform API is the supported route.
  - Al Jazeera: connection reset from the dev network; re-check later.
- Reuters and AP have no public RSS.

Done (code):

- [x] Migration `20261127000003_news.sql`:
  - `news_sources`: definitions synced from config each run, plus runtime
    state (etag, last_modified, failures). Signed-in users can read safe
    columns only.
  - `news_articles`: unique `url`, `title_fingerprint`,
    `processing_status` (pending for Stage 5), generated `search`
    tsvector ('simple' config, so it works for Urdu too), and a pg_trgm
    title index for Stage 5 clustering. Readable by anon and
    authenticated.
  - `ingestion_runs`: per-run log with per-source details JSON; a partial
    unique index allows only one 'running' row. No client access.
- [x] `src/lib/ingestion/`:
  - `sources.ts`: the registry.
  - `fetch-feed.ts`: generic bot UA, ETag / If-Modified-Since, 10s timeout,
    3 MB cap, one retry on 5xx / 429 / network errors.
  - `parse-feed.ts`: rss-parser, with media:content, media:thumbnail and
    content:encoded.
  - `normalize.ts`:
    - safe URL canonicalisation (keeps protocol, host and path; strips
      tracking params and fragments; sorts params);
    - HTML stripping and entity decoding;
    - RFC 822 dates including two-digit years;
    - Urdu detection by script;
    - title fingerprint;
    - image extraction;
    - Zod validation; rejects items missing a title, URL or date, more than
      7 days old, or more than 6 hours in the future.
  - `dedupe.ts`: same URL, or same source and same fingerprint within 48h.
  - `run.ts`:
    - stale-run cleanup (15 min);
    - minimum 2-minute gap between runs;
    - 4 feeds at a time;
    - per-source state updates and run log.
- [x] `src/lib/supabase/admin.ts`: secret-key client (server-only, ingestion
      only).
- [x] `POST /api/ingest` (manual) and `GET /api/ingest` (schedulers):
  - Bearer `CRON_SECRET`, checked with timingSafeEqual.
  - 401 / 429 / 503 responses with clear messages.
  - `revalidateTag("articles", "max")` when new rows are inserted.
- [x] `npm run ingest` (`scripts/ingest.mjs`) calls the endpoint on the dev
      server and prints a per-source report. `CRON_SECRET` was generated into
      `.env.local`.
- [x] Landing "Today's front page" now reads real headlines:
  - `src/lib/news/queries.ts` uses `"use cache"` + tag `articles`; the
    landing page shows as ISR (1 min) in the build.
  - `pickFrontPage`: a lead with an image, at most 2 stories per
    publisher, plus Urdu headlines (RTL).
  - Clearly labelled "as the publishers wrote them, not yet summarised";
    links open the original in a new tab.
  - Falls back to the honest "presses aren't running" notice when there
    are no articles.
- [x] Vitest set up (`npm test`). 42 tests: normalisation, dates, Urdu,
      images, validation, dedupe, real feed shapes (CDATA / media / Atom),
      and the auth route helpers. All pass. typecheck, lint and build pass.
- [x] Verified: the endpoint returns 401 without or with a wrong token, and
      503 with a "run migration 0003" message while the tables are missing.

Verified live (2026-11-27, after the user ran migration 0003 and added
SUPABASE_SECRET_KEY):

- [x] Run 1: 25/25 sources ok in 13.3s, 650 inserted, 40 duplicates,
      133 rejected.
- [x] DB check:
  - 650 rows, 650 distinct URLs;
  - 533 English / 117 Urdu, and 0 items from Urdu sources tagged English;
  - 388 Pakistan / 262 global;
  - 447 with images, 641 with descriptions;
  - published range is the last 7 days;
  - all `pending` for Stage 5.
- [x] The `too_old` rejections are genuine: tribune-pakistan really
      contains 2020 items ("01 Apr 20").
- [x] The 2-minute gap returns 429 "too soon".
- [x] Run 2: 1 new (a fresh Verge item), 503 duplicates, 8 sources answered
      304 Not Modified (Tribune ×4, APP, TechCrunch, Ars, ScienceDaily).
- [x] Landing headlines checked at desktop and 375 with no overflow; the
      images load. Fixed two things during the check:
  - Grid cells in the lower rows were misaligned (the first-child border
    rule) and could double up with the section rule. Grid cells now use
    spacing only.
  - English "29 min ago" scrambled inside the RTL Urdu row. `TimeAgo` now
    takes `lang` ("۳۰ منٹ پہلے" with Urdu digits) and wraps in `<bdi>`.
- Visible proof Stage 5 is needed: Business Recorder and Dawn both carry
  "Petrol price reduced by Re1" as separate items. Cross-publisher grouping
  is Stage 5's job.

Scheduling (not set up yet; needs a deployed URL):

- Supabase `pg_cron` + `pg_net` calling
  `GET https://<deployment>/api/ingest` with
  `Authorization: Bearer <CRON_SECRET>` hourly.
- Vercel Hobby cron only runs daily.

## Stage 5 (AI: grouping + summaries): status

Decisions (from the user):

- LLM: **Groq** with `openai/gpt-oss-20b` (instead of Mistral, for now).
- Embeddings: **Cloudflare Workers AI** `@cf/baai/bge-m3` (1024 dims,
  multilingual).
- **Keep live testing small**: the model costs money. Use `--limit` /
  `--summaries` and the caps `AI_MAX_CALLS_PER_RUN=12`,
  `AI_MAX_CALLS_PER_DAY=200` in `.env.local`.
- Preferences matching (Stage 6) uses the LLM's category/topic labels from
  our fixed list, plus embedding similarity to the shared interest
  catalogue as a secondary signal. User data is never embedded or sent to
  the AI.

Facts checked:

- Groq docs: gpt-oss-20b supports strict `json_schema`. All fields must be
  required and `additionalProperties:false`; use nulls, not optional
  fields. `reasoning_effort` low/medium/high. $0.075 / $0.30 per million
  in/out tokens.
- Cloudflare REST: `POST /accounts/{id}/ai/run/@cf/baai/bge-m3`, body
  `{ text: string[] }`, returns `result.data: number[][]`. The free tier
  is 10k neurons per day.
- Live smoke test (2026-11-27):
  - Embeddings are 1024 dims.
  - EN vs UR petrol story = **0.811**; petrol vs cricket = 0.33 / 0.30.
  - Groq strict JSON via AI SDK 7 works: 248 tokens, 0.5s.
  - So cross-language pairs land just under the 0.82 auto-join line and go
    to the LLM same-event check (intended).

Done (code):

- [x] Migration `20261127000004_stories.sql`:
  - pgvector; `news_articles.embedding` / `processing_error`;
    `interests.embedding`.
  - `stories`: summaries en/ur, what_happened, why_it_matters,
    key_takeaways, reported_claims jsonb, unknowns, category / topics /
    geography / importance, source / publisher counts,
    summarized_source_count, status, ai_model / ai_error, centroid
    embedding with an HNSW index, search tsvector.
  - `story_sources`: an article belongs to exactly one story.
  - `match_stories()` RPC (service_role only).
  - `processing_runs` (one running at a time) and `ai_calls` (every call
    logged with tokens).
  - Public read on stories and story_sources.
- [x] `src/lib/ai/`:
  - `types.ts` (LanguageProvider / EmbeddingProvider / AIProviderError);
  - providers `groq.ts` (AI SDK 7 `generateText` + `Output.object`, strict
    JSON, reasoningEffort low, 60s timeout), `cloudflare.ts` (batches of
    50, one retry), `ollama.ts` (local option);
  - `index.ts` picks providers from env and reports missing keys clearly.
  - To add Mistral later, write one adapter.
- [x] `src/lib/processing/`:
  - `cluster.ts` rules:
    - similarity ≥ 0.82 and ≤ 48h apart → join;
    - 0.70–0.82, or ≥ 0.82 but 48–72h apart → LLM same-event check;
    - below that → new story;
    - more than 72h apart → never joined.
    - If the check can't run (budget, rate limit), a new story is
      created; we never merge without a verdict.
  - `story-schema.ts`: a loose schema for the model, then
    `finalizeStory`, which drops invented source IDs (rejecting output
    with none), filters topics to the catalogue, clamps importance, and
    keeps no Urdu summary rather than a non-Urdu one.
  - `prompts.ts`:
    - only titles and descriptions are sent, with short refs A1, A2…;
    - anti-fabrication rules; attributed claims;
    - repetition is not confirmation; list unknowns.
  - `summarize.ts`: AiBudget; one retry that tells the model what was
    wrong; stops on rate limit.
  - `run.ts`: embeds interests once, embeds a limited batch, clusters
    oldest first, summarises up to `maxSummaries`, logs everything and
    estimates cost.
- [x] `POST /api/process` (body `{articleLimit, sources, maxSummaries}`)
      and `GET` (cron defaults 40 / 10). Shared bearer check in
      `src/lib/http/cron-auth.ts`. `npm run process -- --limit N --summaries N --sources a,b`
      prints decisions with similarities and reasons, summaries, tokens and
      cost.
- [x] Landing: `getFrontPageStories()` (tag `stories`). With at least 3
      processed stories, "Today's front page" switches to story cards:
      category, outlets count, summary, "Reported by …" linking each
      original, the Urdu lead summary, and an AI disclosure note.
      Otherwise it falls back to raw headlines.
- [x] Tests: 64 pass. Fake provider covers retry, give-up, rate limit and
      budget; also clustering bands / time window, the source-ID guard,
      the Urdu guard, prompts, and the Cloudflare response parser. Vitest
      aliases `server-only` to a stub.

Live testing (2026-11-27, migration 0004 applied by the user). Kept small
on purpose; total AI spend about $0.004.

- **Run 1** (28 articles; Dawn Business / Pakistan, Business Recorder,
  Express Urdu):
  - 23 stories. 5 correct cross-publisher merges: petrol, Makkah pact,
    Karachi rescue, SBP coin, ADB loan. No wrong merges; unrelated pairs
    scored 0.28–0.56.
  - 7/8 summaries ok; $0.0016; 82s.
  - The 4 multi-source summaries were checked by hand against their sources:
    numbers, names and places all match, claims are attributed, and every
    source ID was valid.
- Problems found in run 1, and the fixes (each has a test built from the real
  case):
  - Building rescue filed as business/companies; a crime story failed on a
    made-up category. `category` is now nullable ("null if nothing
    fits").
  - Makkah-pact story tagged `ai-policy`. Topics are now kept only if
    their parent is the chosen category; embeddings cover cross-category
    relevance in Stage 6.
  - Urdu summary used "قتل" (murder) for collapse deaths. A prompt rule now
    requires جاں بحق / ہلاک.
  - Groq "does not match the expected schema" was treated as a provider
    error, so no retry. It's now `invalid_output`, retried with feedback.
  - Urdu petrol (0.637) never reached a same-event check.
    `considerCrossLanguage: 0.60` when the candidate story has no
    article in the article's language.
  - 82s run. Summaries now run in parallel (2), article status updates
    are batched, and the last targeted run took 10s.
  - Groq tokens-per-minute limit hit at 3 parallel summaries. Now waits
    once for Groq's "try again in Xs" (≤ 20s); the concurrency is 2.
- **Run 2** (12 Urdu articles): cross-language merges confirmed with LLM
  reasons:
  - Jang Zardari → Dawn story (0.658);
  - BBC Urdu and Express Urdu Makkah → English story (0.725, 0.764).
  - The LLM wrongly split the Express Urdu Karachi rescue ("Admin Society"
    vs "Baloch Colony", the same rescued man Adil). The prompt now says
    neighbouring place names plus the same named people mean the same
    event. That article was reset to pending; not re-tested yet.
- **Run 3** (targeted, `--stories`):
  - The Urdu petrol article merged into the English petrol story via the
    LLM check (now Dawn, BR and Express Urdu).
  - 3 Urdu-only summaries re-written: improved but still wrong.
    "Prime Minister and FM Ishaq Dar" (should be Deputy PM), "Senator
    **Asif** Dar" (should be Ishaq), "Maki Arthur" (should be Mickey).
- **Conclusion: gpt-oss-20b is accurate on English-sourced stories, but
  unreliable with names and titles when the only source is Urdu.**
  Options for the user: try `openai/gpt-oss-120b` (also strict-JSON
  capable; check price) on the same 3 stories via `--stories`, or don't
  write English summaries for Urdu-only stories (show the original
  headline instead).
- Landing story mode checked at desktop and 375, no overflow. "Reported
  by …" links work, and the Zardari lead summary matches Dawn exactly.
  Note: in dev, a `"use cache"` entry created before the migration kept
  serving `[]` until a server restart. Production refreshes on cacheLife
  plus `revalidateTag`.
- Added `storyIds` to `/api/process` (`npm run process -- --stories a,b`)
  to (re)summarise specific stories first.
- Old data: "Man rescued alive…" still has category business (summarised
  before the fix). It refreshes when it gains 2+ sources, or via
  `--stories`.

Test helpers used (scratchpad, not in the repo): a feed checker, an ingest
verifier, a story reviewer, an Urdu-petrol reset, and a re-test prep.

## Stage 6 (Personalised edition): status

User instruction: keep AI API usage low. Edition building makes **no** AI
calls; only processing runs do, and those are capped.

Done (code):

- [x] Migration `20261127000005_editions.sql`:
  - `editions`: one per user per local day (unique). Stores the
    preferences hash, language, depth, counts, reading minutes, trigger
    (on_demand / scheduled / refresh), generated_at and refresh_count.
  - `edition_stories`: section (lead / briefing / topic / place /
    must_know), section_key, position, score and reasons.
  - Owner-only RLS on both.
  - RPC `edition_candidates(since, interest_slugs, limit)` returns
    stories from the last 48h with `interest_similarity`: the max cosine
    to the reader's chosen interest embeddings, computed in SQL.
- [x] `src/lib/personalization/rank.ts`: pure and explainable.
  - Score = 0.40 interest + 0.20 geography + 0.20 freshness
    (half-life 12h) + 0.10 importance + 0.10 diversity (greedy re-score).
  - Interest:
    - followed subtopic = 1;
    - followed category = 0.85;
    - otherwise the semantic similarity mapped from 0.38–0.62 onto at
      most 0.70.
  - Geography: the reader's region or city named in the text = 1, plus a
    coverage match.
  - Unsummarised stories are weighted ×0.85.
  - The main paper only takes stories with interest ≥ 0.3. Thin days are
    topped up to 3 with regional important stories, labelled.
  - Must Know: up to 3 non-picked stories with importance ≥ 4 or 3+
    sources.
  - Size by depth: quick 8, balanced 12, in-depth 16.
  - Every pick carries reasons ("You follow Cricket", "Reported by 3
    outlets"…).
- [x] `src/lib/editions/service.ts` `getTodayEdition(db, userId, mode)`:
  - local date via Intl; the preferences hash covers interests,
    coverage, region, language and depth (not edition time).
  - **view** reuses today's edition unless the hash changed.
  - **refresh** rebuilds, with a 2-minute cooldown and 20 per day.
  - **scheduled** builds if missing.
  - Works with the user's client (RLS) or the admin client.
- [x] Routes:
  - `GET /api/edition/today` and `POST /api/edition/refresh` (auth; 401
    when signed out, verified);
  - `GET /api/editions/scheduled` (CRON_SECRET; 401 without, verified);
  - server action `refreshEdition`.
- [x] Scheduling: `src/lib/editions/scheduled.ts` builds editions for
      users whose local time is within an hour after their `edition_time`
      and who have no edition yet. Needs a deployed URL and an hourly
      scheduler. The preferences hint text was updated to say so.
- [x] `/newspaper`:
  - masthead with local date, "Your {weekday} Edition", greeting by local
    time, reading minutes, story / source counts, and an EN / اردو view
    switch (`?lang=`, view only);
  - lead (image, summary, depth extras, sources, "Read at …", "Why
    you're seeing this");
  - Today's briefing (feature + list);
  - a section per followed topic, then Pakistan Today / Global
    Developments;
  - a Must Know ink box;
  - an edition footer (stories, sources, printed time, Refresh button
    with cooldown, Preferences).
  - Depth: quick shows the summary; balanced adds why it matters;
    in-depth adds what happened, takeaways and unknowns.
  - Urdu view: the original Urdu source headline when one exists
    (attributed via sources) plus `summary_ur`, falling back to English.
  - Honest empty state when nothing matches.
  - GSAP: masthead block reveal (not SplitText, because the weekday is
    client-rendered) and scroll reveals.
- [x] Tests: 86 pass (ranking 11, scheduling / hash 6, plus earlier).
      typecheck, lint and build pass.

Data at this point:

- One more small processing run: 60 articles → 50 new stories, 10
  joined; 9 same-event checks (7 same); 3 summaries; $0.0016.
  About 13 summarised + about 70 unsummarised stories; editions show both.
- Noticed: 4 different Verge "Black Friday deals" posts merged into one
  story (same-publisher listicles embed alike). Low priority; possible
  fix is to require the LLM check for same-publisher pairs.
- Processing 60 articles took 71s; keep cron batches ≤ 40 for Vercel's
  60s limit (the GET default is 40).

Live check (2026-11-28, after the user ran migration 0005; browser pane,
user signed in):

- The edition was built for a reader following technology, AI, politics,
  sports and world affairs; both regions; Islamabad; balanced depth.
  13 stories, 8 sources, 7 min.
  - Lead: the Makkah Alliance meeting in Islamabad (You follow Politics ·
    About Islamabad · 5 outlets).
  - Briefing: tech, sports and politics.
  - Politics section; Must Know: the petrol price (3 outlets).
- Fixed after review (tests added from the real cases):
  - Unsummarised stories were filed under "Pakistan Today" by feed region
    (e.g. England v Australia T20, Serbia). Region sections now take AI-
    labelled stories only; the rest go under "More from your sources"
    (section `place`, key `more`).
  - A weak semantic pick (interest 0.32) showed no reason. The relevance
    threshold is now 0.35, the same as the reason threshold.
  - "Major story today" on an importance-2 story. It now says "Widely
    reported today" unless importance ≥ 4.
  - Geo News images return HTML when embedded. A new `PublisherImage`
    client component falls back to the halftone on error; used on the
    newspaper and the landing page.
  - The kicker said "1 outlets" for 4 articles from one publisher. It now
    counts distinct publishers.
  - The Urdu greeting punctuation now uses ، and ۔; the name sits in
    `<bdi>`.
- Refresh button verified: rebuilds the edition (trigger=refresh), then
  shows "Refresh in 119s" (cooldown). No AI calls.
- Verified at desktop and 375 / 768: no horizontal overflow. Urdu view
  `?lang=ur`: "آپ کا ہفتہ ایڈیشن", Urdu section names, the lead headline
  from the Urdu source, RTL.
- 89 tests pass; typecheck, lint and build pass.

Still open (later):

- Urdu-only summaries with gpt-oss-20b (see Stage 5).
- The Verge listicle over-merge.
- Must Know and the place sections depend on AI labels. With only about 13
  summarised stories, many picks are "not yet summarised". More
  processing runs fill this out (each about $0.002).
- The story detail page (Stage 7): "Read the story" currently links to the
  publisher instead.

## Stage 7 (Discover, story page, search, saved): status

Done (code):

- [x] Migration `20261128000006_discover.sql`:
  - `saved_stories` (user_id, story_id, saved_at), owner-only RLS
    (select / insert / delete). anon revoked.
  - `search_tsquery(text)`: free text to a prefix tsquery
    ("petrol pri" → `'petrol':* & 'pri':*`); tsquery operator characters
    are stripped so user input can't break the query.
  - `browse_stories(...)`: one function for Discover and Search. Filters:
    text (story headline/summaries **or** any article's title /
    description / publisher), category (AI label, or the feed section for
    unsummarised stories), subtopic, geography, language (`languages`
    array), publisher. Sort `latest`, or `relevant` = text rank when
    searching, else followed interest + importance + outlets + freshness.
    Returns `setof stories`, so PostgREST embeds `story_sources`.
  - `related_stories(id, n)`: cosine distance < 0.4 (similarity > 0.6)
    within ±7 days; same category if the story has no embedding.
  - Indexes for story_sources(story_id), publisher, languages, topics.
  - All functions are security invoker (RLS applies).
- [x] `src/lib/stories/`: `filters.ts` (pure URL parsing / building,
      tested), `queries.ts` (`browseStories`, `suggestStories`, `getStory`,
      `getRelatedStories` cached under tag `stories`; `getSavedIds`,
      `listSavedStories` with the reader's client), `actions.ts`
      (`setStorySaved`, idempotent), `publishers.ts` (from the feed registry).
- [x] `/story/[id]` (public, so stories can be shared): kicker, headline
      (Urdu source headline in `?lang=ur`, attributed), first reported /
      updated / "N reports from M outlets", Save, "Read at" (prefers a
      source in the reading language), image, summary, What happened,
      Why it matters, Claims as reported (quote cards with who said it),
      What's still unclear (says so honestly when empty), Key takeaways,
      AI note with model and "N of M reports", every source oldest first
      (title, time, Urdu badge, description), related stories.
      Unsummarised stories get an honest yellow note plus all sources.
      Signed-out visitors see a guest header; Save links to login.
- [x] `/discover`: category chips (scroll sideways on phones, wrap from
      `sm`), subtopic chips, Where / Language / Sort segmented links,
      pager. All filters are plain links in the URL.
- [x] `/search`: combobox search box (ARIA, arrow keys, Escape) with
      recent searches (localStorage, per device), topic and publisher
      matches (local), headline matches from `GET /api/search/suggest`
      (debounced 220ms). Results use the same filters plus removable
      topic / publisher chips. Empty state shows recent searches and
      topic / publisher chips.
- [x] `/saved`: newest first, "Saved <date>", pager, empty state.
- [x] Bookmark button (`SaveButton`, optimistic with rollback) on story
      cards, the story page, and the newspaper's lead / briefing / section
      stories. Headlines everywhere (newspaper, landing, cards) link to
      `/story/[id]`; the lead has a "Full story" button.
- [x] App navigation: Edition / Discover / Search / Saved / Settings. Top
      bar from `md` (icons, labels at `xl`), a bottom tab bar on phones
      (`data-bottom-nav`; globals.css pads the body for it).
- [x] `/discover` and `/search` added to protected routes.
- [x] 99 tests pass (10 new for filters). typecheck, lint and build pass.

Checked by Claude (2026-11-28, signed out in the browser pane):

- Story page EN and UR at desktop, 768 and 375: no horizontal overflow.
  Fixed: Urdu meta row needed `dir="rtl"`; "Read at" picked the oldest
  (Urdu) source in English view.
- `/discover?category=sports` signed out → `/login?next=...` (kept).

Verified live (2026-11-28, after the user ran migration 0006; user signed
in to the browser pane):

- [x] RPCs: latest, text ("petrol" → the 3-outlet petrol story), prefix
      ("bab" → Babar Azam), Urdu text, junk input (`&|!():*<>'\` → no
      error, no rows), publisher, language, category, relevant + interests
      (politics first). `related_stories` on the Makkah story returns 4
      sensible neighbours. anon reading `saved_stories` → 401 / 42501.
- [x] Discover: category chip → subtopic row appears, filters combine
      (Pakistan + اردو + Most relevant → 17 Urdu cards, politics first).
- [x] Search: typing "pak" suggests a topic, a publisher and 5 headlines;
      ArrowDown + Enter opens the topic; recent searches recorded and shown
      on the empty search page; publisher search works.
- [x] Save from Discover → appears on /saved with "Saved 28 Nov, 14:15" →
      unsave → gone after reload. (The test save was removed again.)
- [x] No horizontal overflow at 375 / 768 on Discover, Search, Saved,
      the story page, /newspaper and /preferences; desktop checked at 1280.
      Tab bar at < 768 with body padding; icon nav from 768.
- Fixed during the check:
  - **Search missed most news**: 579 of 679 articles weren't grouped into
    stories yet, so "cricket" found nothing. Search now also lists
    matching *ungrouped* headlines ("Latest headlines, not grouped yet",
    linking to the publisher), via `searchUngroupedHeadlines` and the
    articles' existing `search` column with `prefixTsquery` (same rules as
    the SQL function, tested).
  - "No results" heading above those headlines → "Results".
  - Search box fetched suggestions on page load; now only while open.
  - Urdu "رپورٹ:" sources line had commas in the wrong places (LTR line,
    commas inside the English names). Now RTL with "، " outside the names.
    This also fixes the newspaper's Urdu view.
  - Recent searches could duplicate (`%20` vs `+`); one encoding now.
- Browser-pane gotchas: screenshots sometimes stay stale until a resize;
  a *background* tab never swaps in streamed Suspense content (React waits
  for requestAnimationFrame), so front the tab before reading it.

Noticed, not fixed (clustering, Stage 5):

- Related stories for the Makkah story include "Pakistan, KSA, Turkiye
  reaffirm commitment to collective defence…", which is the same event and
  should have been merged.

## Stage 8 (PWA, hardening, tests, docs): status

User instruction (2026-11-28): **never commit**; the user does all git
commits themselves.

PWA (done, checked on `next build && next start` at :3001, launch config
`wrapup-prod`):

- [x] `src/app/manifest.ts`: standalone, start `/newspaper?source=pwa`,
      paper theme colour, shortcuts (Edition / Discover / Search / Saved).
      Icons in `public/icons/` generated by `npm run icons`
      (`scripts/make-icons.mjs`, sharp): 192, 512, maskable 512 (mark in
      the safe zone), apple-touch 180 (also `src/app/apple-icon.png`).
      `appleWebApp` metadata in the root layout.
- [x] `public/sw.js` (hand-written, no dependency), registered in
      production only by `ServiceWorkerRegister` (root layout, in Suspense):
  - `/_next/static`, icons: cache first (hashed names, never stale).
  - Navigations: network first. `/`, `/newspaper`, `/saved`,
    `/story/<uuid>` are stored (only 200, same-origin, not redirected,
    text/html) with the JS/CSS they reference; otherwise `/offline`.
  - Never intercepts non-GET, `/api/*`, `/auth/*`, RSC/prefetch requests or
    other origins (tested in a vm sandbox).
  - Pages opened by in-app navigation are kept too: the client posts
    `cache-pages` after each route change (worker skips copies < 10 min
    old). `/saved` posts all saved story URLs (`OfflineSync`, "Available
    offline on this device").
  - Stored copies keep only content headers: the body is already
    decompressed, so copying `content-encoding`, `transfer-encoding` or
    `vary` was wrong (found in testing, fixed).
  - Logout (`LogoutButton`, header and Preferences) posts
    `clear-user-data` first: the page cache is deleted, app files kept.
  - Bump `VERSION` in sw.js to drop old caches.
- [x] `/offline`: static, cached at install, lists what's on the device
      (titles read from cached HTML). `OfflineBanner` in the root layout
      when `navigator.onLine` is false.
- [x] `InstallApp`: button when `beforeinstallprompt` fired (captured at
      module load), Share → Add to Home Screen text on iOS, hidden when
      installed or unsupported. In the edition footer and Preferences.
- Verified offline (server stopped): unknown page → `/offline` with the
  library; cached story (including one never opened, fetched via
  `cache-pages`) renders with all sources; the cached edition renders
  12 stories with working bookmarks; `cache-pages` refuses `/preferences`
  and other origins; `clear-user-data` deletes the 5 cached pages.
- **Browser-pane gotcha (important):** while the pane is hidden,
  `requestAnimationFrame` never fires even though `visibilityState` says
  "visible". React reveals streamed Suspense content in a rAF, so pages
  look stuck on their skeleton. Check with
  `await new Promise(r => { requestAnimationFrame(() => r(true)); setTimeout(() => r(false), 2000) })`;
  calling `window.$RV(window.$RB)` runs the queued reveal by hand.
  Not an app bug.

Hardening (done):

- [x] Migration `20261128000007_rate_limits.sql` (**not run yet**):
      `rate_limits` table + `rate_limit_hit(key, window)` (security
      definer, service_role only), fixed window, 1% chance cleanup.
- [x] `src/lib/http/rate-limit.ts`: limits in one `LIMITS` table; keys are
      sha256(salt | parts), never raw IPs/emails; falls back to a memory
      counter (warns once) when the DB isn't available. Applied to sign-in
      (IP+email, plus a 3× per-IP cap), sign-up, email links, password
      update, preferences save, story save, search suggestions (429 +
      Retry-After), edition API, and edition refresh (25/day server-side,
      because a reader can reset `editions.refresh_count` on their own row
      through PostgREST).
- [x] Security headers (`next.config.ts`): nosniff, X-Frame-Options DENY,
      strict referrer, Permissions-Policy, HSTS, CSP
      `frame-ancestors 'none'; base-uri 'self'; object-src 'none'` (no
      script-src: would need nonces and make every page dynamic);
      `poweredByHeader: false`; sw.js served no-cache.
- [x] `error.tsx` uses `retry` (re-fetches; Next 16.3+) and shows the
      digest in production. New `global-error.tsx` (inline styles).
- [x] Malformed `/story/<id>` → real 404 from the proxy. Unknown but
      well-formed ids are a streamed "soft 404" (200 + not-found page +
      noindex), expected with PPR.
- [x] Permission review of every policy: all private tables owner-only or
      server-only; public tables read-only. `npm run check:permissions`
      (26 checks as anon against the live DB) passes.

Tests (done): 113 pass. New: rate limiter (windows, hashing, memory
fallback), service worker routing (vm sandbox), publishers list,
`prefixTsquery`. `npm run smoke` (34 checks: pages, login redirects with
`next`, API auth incl. wrong cron token, headers, manifest/icons/sw.js)
passes on dev and on the production build.

Docs (done): README rewritten; `docs/DEPLOYMENT.md` (Supabase migrations,
Auth URLs + SMTP, env var table, Vercel, first run, **pg_cron + pg_net
hourly jobs with secrets in Vault** at :05 ingest / :20 process / :40
editions, PWA notes, troubleshooting). `.env.example` lists every variable.

Still to do for Stage 8:

- [x] Migration 0007 run by the user (2026-11-28). `check:permissions`:
      all pass, `rate_limits` / `rate_limit_hit` now 401 for anon (was 404
      before the migration). Service-role test: hits 1 → 2 → 3, reset in
      ~60s; test row deleted. The dev server's suggest endpoint now writes
      a hashed `suggest:…` row (shared limits active, no memory fallback).
- [ ] Deploy (user): Vercel + env vars + Supabase Auth URLs + SMTP +
      pg_cron SQL from docs/DEPLOYMENT.md §6, then
      `BASE_URL=https://… npm run smoke`.
- [ ] Install prompt can't be tested in the embedded pane (no
      `beforeinstallprompt`); check on a phone after deploying.

## Later stages: notes to remember

- Landing category slugs in `src/lib/content/categories.ts` match the
  `interests` slugs.
- Supabase's built-in email sender is heavily rate-limited (a few per hour).
  Production needs custom SMTP.
- **Vercel Hobby cron runs only once a day.** For hourly ingestion use
  Supabase `pg_cron` + `pg_net` calling a protected route (`CRON_SECRET`).
- Verify each RSS feed before adding it. Reuters and AP have no public RSS.
- Secret key (`SUPABASE_SECRET_KEY`, `sb_secret_...`) is needed from Stage 4
  for server-side ingestion. Never `NEXT_PUBLIC_`.

## Gotchas learned so far

- **Cache Components**: `new Date()` or `Math.random()` in a Server Component
  breaks prerendering. Show dates via the client component
  `src/components/brand/edition-date.tsx`. `useSearchParams` needs a
  `<Suspense>` boundary.
- **Route types**: `LayoutProps` / `PageProps` are generated. Run
  `npm run typecheck` (it runs `next typegen` first).
- **GSAP rules** (see `src/lib/animation/motion.ts`):
  - Wrap motion in `useEditorialMotion`; it respects reduced motion and
    cleans up.
  - Use `fromTo` with explicit end values for scroll entrances. A plain
    `from()` can get stuck mid-way after React's dev double-mount.
  - Never let GSAP animate an element that also has a CSS
    `transition-transform`; animate a wrapper instead.
  - Never animate nodes owned by a Suspense-streamed child (hydration
    mismatch); animate the parent's wrapper.
  - Add `data-intro` to elements that should start hidden until their intro
    animation runs.
- **Mobile overflow**: rotated or offset elements waiting for a scroll
  entrance widen the mobile viewport. Sections with them need
  `overflow-x-clip` (body/html clip alone isn't enough in mobile Chrome).
- The in-app browser pane throttles animation when hidden. Long waits are
  needed when checking motion there.
- **Never log secrets**: Next 16 dev logs every Server Function call with its
  arguments. It's disabled in `next.config.ts`; keep it off while auth
  actions take passwords.
- **supabase-js and prerendering**: it calls `Date.now()`, so every
  request-time Supabase read must come after `await connection()` (or
  `cookies()`), inside `<Suspense>`.
- **Auth with Cache Components**: never read the session in a layout or at
  the top of a page. Put it in an async child inside `<Suspense>` (see
  `src/app/onboarding/page.tsx`). `redirect()` inside that child is fine.
- Supabase's new key names are `sb_publishable_...` (public) and
  `sb_secret_...` (server only); env vars are
  `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and `SUPABASE_SECRET_KEY`.
- The `profiles` table revokes anon access, so checking it with the
  publishable key returns 401/permission denied once it exists, and
  404 PGRST205 when it doesn't. Useful as a quick "is the migration applied"
  test.

## Not verified yet

- Reduced-motion rendering (the code path exists, but couldn't be emulated).
- Real-device mobile Safari.
- Nothing is committed to git yet. The repo exists (`git init` done by the
  scaffold); commit when the user asks.

## Commands

```bash
npm run dev        # http://localhost:3000
npm run typecheck  # next typegen + tsc
npm run lint
npm run build
```
done 