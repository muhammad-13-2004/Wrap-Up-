# WrapUp: working context

Handoff notes for whoever picks this up next (human or Claude). Keep this file
current: update it at the end of every stage or significant change.

Last updated: 2026-11-27 (end of Stage 2)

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

| Stage | Scope | Status |
| --- | --- | --- |
| 1 | Design system, landing page, login / signup / forgot-password UI | **Done**, design approved |
| 2 | Real Supabase Auth, tested end to end | **Done**, user-tested |
| 3 | Onboarding (6 steps) + `/preferences`, saved in Supabase | **Next** |
| 4 | RSS ingestion, normalisation, dedupe | Planned |
| 5 | AI provider layer (Mistral / Ollama / Cloudflare), clustering, summaries | Planned |
| 6 | Personalisation ranking + daily edition (`/newspaper`) | Planned |
| 7 | Discover, story detail, search, saved | Planned |
| 8 | PWA, hardening, tests, README, deploy docs | Planned |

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

## Later stages: notes to remember

- **Stage 3 tables**: `interests` (seeded: technology, artificial-intelligence,
  startups, business, finance, politics, science, health, education, culture,
  arts, entertainment, sports, world-affairs, environment, plus subtopics),
  `user_interests`, `user_preferences` (coverage, city, language, depth,
  edition_time, timezone, onboarding_step). Landing category slugs in
  `src/lib/content/categories.ts` already match these slugs. Signup's
  `?interest=` should pre-select that interest in onboarding.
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
