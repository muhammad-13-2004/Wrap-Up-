# WrapUp

**Your world. Your news. Your WrapUp.**

![WrapUp home page: "The news you care about. Curated for you."](assets/wrapup-home.png)

WrapUp is a personalised daily newspaper. Readers pick their interests, region
(Pakistan, global or both), language (English or Urdu) and reading depth, and
get an edition built around them from real reporting. Stories from different
publishers are grouped together, summarised by AI using only what those
publishers reported, and every story links back to its original sources.

Nothing is faked: no mock news, no invented AI output. When something isn't set
up yet, the app says so.

## What it does

- **Accounts**: sign up with email confirmation, log in, reset a password
  (Supabase Auth).
- **Onboarding and preferences**: 15 topics with 47 subtopics, coverage and
  region, English or Urdu, reading depth, edition time.
- **News collection**: 25 RSS feeds (Dawn, Express Tribune, Business Recorder,
  APP, Geo, Jang, Express Urdu, BBC Urdu, BBC, NPR, TechCrunch, The Verge, Ars
  Technica, ScienceDaily), normalised and de-duplicated.
- **AI processing**: multilingual embeddings group articles about the same
  event (English and Urdu together); an LLM writes the summary, why it
  matters, claims attributed to who made them, and what's still unclear.
  Spending caps per run and per day.
- **Daily edition** (`/newspaper`): ranked by interests, place, freshness,
  importance and variety, with a "why you're seeing this" note on each pick.
  Read it in English or Urdu.
- **Story page** (`/story/[id]`): the full story with every source.
- **Discover** (`/discover`), **Search** (`/search`), **Saved** (`/saved`).
- **Installable app**: works offline for pages you've opened and your saved
  stories.

## Stack

- Next.js 16 (App Router, Cache Components, Partial Prefetching), React 19,
  TypeScript (strict)
- Supabase: Postgres with Row Level Security, Auth, pgvector, full-text search
- Groq (`openai/gpt-oss-20b`) for summaries; Cloudflare Workers AI
  (`@cf/baai/bge-m3`) for embeddings; Ollama as a local alternative for both
- Tailwind CSS v4, GSAP, React Hook Form + Zod, Lucide
- Vitest

## Run it locally

You need Node 20+ and a Supabase project.

```bash
npm install
cp .env.example .env.local      # then fill it in (see below)
npm run dev                     # http://localhost:3000
```

1. **Database**: in the Supabase dashboard → SQL Editor, run every file in
   `supabase/migrations/` **in order** (0001 → 0007). Each is safe to run
   again.
2. **Environment**: fill in `.env.local`. The table in
   [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#3-environment-variables) explains
   every variable.
3. **News**: with the dev server running:
   ```bash
   npm run ingest                              # fetch the RSS feeds
   npm run process -- --limit 40 --summaries 10   # group + summarise (uses AI credits)
   ```
4. Sign up, confirm your email, finish onboarding, and your edition appears.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / server |
| `npm run typecheck` | Route types + TypeScript |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) |
| `npm run smoke` | End-to-end smoke test against a running server (`BASE_URL=…` for a deployment) |
| `npm run check:permissions` | Checks the live database's permissions as a signed-out visitor |
| `npm run ingest` | Runs one news collection on the local server |
| `npm run process` | Runs one AI processing batch (`--limit`, `--summaries`, `--sources`, `--stories`) |
| `npm run icons` | Regenerates the app icons from the logo mark |

## How it fits together

```
RSS feeds ──► /api/ingest ──► news_articles
                                   │
                    /api/process (embeddings + LLM, capped)
                                   ▼
                     stories ◄── story_sources
                                   │
          /api/editions/scheduled + on first visit (ranking, no AI)
                                   ▼
                     editions ──► /newspaper, /story, /discover, /search, /saved
```

The three `/api/*` jobs are protected by `CRON_SECRET` and meant to run hourly
(see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md#6-hourly-jobs)).

## Project layout

```
src/
  app/                 routes: landing, auth, onboarding, newspaper, story,
                       discover, search, saved, preferences, offline, api/*
  components/          UI by feature (newspaper, stories, preferences, pwa, …)
  lib/
    ai/                provider layer (Groq, Cloudflare, Ollama)
    auth/              server actions, session helpers, safe redirects
    editions/          building and scheduling daily editions
    http/              cron auth, rate limits
    ingestion/         feed registry, fetch, parse, normalise, de-duplicate
    personalization/   ranking (pure, tested)
    processing/        clustering, prompts, summaries
    pwa/               service worker messaging, install prompt
    stories/           story queries, filters, saved stories
public/sw.js           service worker (offline reading)
supabase/migrations/   database schema, policies and functions, in order
scripts/               ingest, process, smoke test, permission check, icons
context.md             build log: what's done, decisions, gotchas
```

## Security and privacy

- Every table has Row Level Security. Readers can only see and change their
  own preferences, editions and saved stories; news and stories are public.
  `npm run check:permissions` verifies this against the live database.
- The secret key and AI keys are server-only. Reader data is never sent to the
  AI; only public headlines and descriptions are.
- Rate limits on sign-in, sign-up, email links, saving, preferences, search
  suggestions and edition refreshes. They're shared through the database, and
  store hashed keys, never raw IP addresses or emails.
- Security headers on every response (no framing, no MIME sniffing, a strict
  referrer policy).
- Pages kept for offline reading are deleted on logout.

## Deploying

See **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**: Vercel, Supabase, environment
variables, email, and hourly scheduling for news collection, AI processing and
editions.
