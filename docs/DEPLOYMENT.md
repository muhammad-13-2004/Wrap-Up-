# Deploying WrapUp

This guide takes WrapUp from a fresh Supabase project to a live site on
Vercel, with news collected, processed and turned into editions every hour.

Allow about 30 minutes. You'll need accounts on
[Supabase](https://supabase.com), [Vercel](https://vercel.com),
[Groq](https://console.groq.com) and [Cloudflare](https://dash.cloudflare.com)
(Workers AI, for embeddings).

---

## 1. Supabase project

1. Create a project. Pick the region closest to your readers (for Pakistan,
   Mumbai `ap-south-1` or Singapore).
2. **Run the migrations.** SQL Editor → New query → paste each file from
   `supabase/migrations/` and run it, **in order**:

   | File | Adds |
   | --- | --- |
   | `20261127000001_profiles.sql` | profiles, signup trigger |
   | `20261127000002_preferences.sql` | interests catalogue, reader preferences |
   | `20261127000003_news.sql` | news sources, articles, ingestion log |
   | `20261127000004_stories.sql` | pgvector, stories, processing log, AI call log |
   | `20261127000005_editions.sql` | daily editions |
   | `20261128000006_discover.sql` | saved stories, search, related stories |
   | `20261128000007_rate_limits.sql` | shared rate limits |

   Every file is safe to run again.
3. **Check permissions** from your machine (uses the public key only):
   ```bash
   npm run check:permissions
   ```
   Every line should say `ok`.

## 2. Supabase Auth

Authentication → **URL Configuration**:

- **Site URL**: your production address, e.g. `https://wrapup.vercel.app`.
- **Redirect URLs**: add
  - `https://wrapup.vercel.app/**`
  - `http://localhost:3000/**` (for local development)
  - optionally your Vercel preview pattern, e.g.
    `https://*-your-team.vercel.app/**`

WrapUp asks Supabase to send each email link to `SITE_URL` (localhost in
development, your Vercel address in production). **Supabase only does that
if the address matches a Redirect URL above; otherwise it silently uses the
Site URL instead.** That's why emails point at localhost when the Site URL is
still `http://localhost:3000` or the Vercel address isn't in the list.

Authentication → **Providers → Email**: keep *Confirm email* on.

**Email sending.** Supabase's built-in sender only allows a few emails an
hour, which isn't enough for real sign-ups. Under Authentication → **Emails →
SMTP Settings**, connect a provider (Resend, Postmark, SES, Brevo…) and set
the sender to an address on your own domain.

**Google sign-in (optional).** Authentication → Providers → Google, add your
Google OAuth client, then set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true`.

## 3. Environment variables

Set these in Vercel → Project → Settings → **Environment Variables**
(Production, and Preview if you use previews), and in `.env.local` for local
development. Never prefix a secret with `NEXT_PUBLIC_`: those are sent to the
browser.

| Variable | Required | Where it comes from / what it does |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | yes | Same page, publishable key (`sb_publishable_…`). Public by design; data is protected by RLS |
| `SUPABASE_SECRET_KEY` | yes | API Keys → secret key (`sb_secret_…`). **Server only.** Used by the news jobs, scheduled editions and rate limits |
| `SITE_URL` | yes | Address used in confirmation and reset emails. `.env.local`: `http://localhost:3000`. Vercel (Production): your deployed address, e.g. `https://wrapup.vercel.app`. If unset on Vercel, Vercel's own production URL is used; a localhost value is ignored there. (`NEXT_PUBLIC_SITE_URL` is the older name and still works.) |
| `CRON_SECRET` | yes | A long random string (at least 24 characters) that protects the hourly jobs. Generate one: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `GROQ_API_KEY` | yes | console.groq.com → API Keys |
| `AI_PROVIDER` | no | `groq` (default) or `ollama` |
| `AI_MODEL` | no | Default `openai/gpt-oss-20b` |
| `CLOUDFLARE_ACCOUNT_ID` | yes | Cloudflare dashboard → Account ID |
| `CLOUDFLARE_API_TOKEN` | yes | My Profile → API Tokens → *Workers AI* template |
| `EMBEDDING_PROVIDER` | no | `cloudflare` (default) or `ollama` |
| `EMBEDDING_MODEL` | no | Default `@cf/baai/bge-m3` (must produce 1024 dimensions) |
| `AI_MAX_CALLS_PER_RUN` | recommended | Spending guard per processing run, e.g. `12` |
| `AI_MAX_CALLS_PER_DAY` | recommended | Spending guard per day, e.g. `200` |
| `AI_PRICE_INPUT_PER_M`, `AI_PRICE_OUTPUT_PER_M` | no | Prices per million tokens, only for the cost estimate in logs |
| `RATE_LIMIT_SALT` | no | Salt for hashed rate-limit keys. Defaults to `CRON_SECRET` |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | no | `true` only after Google OAuth is set up |
| `OLLAMA_BASE_URL` | no | Only with the Ollama providers |

## 4. Vercel

1. Push the repository to GitHub and import it in Vercel. The framework is
   detected as Next.js; no build settings need changing.
2. Add the environment variables from step 3.
3. Deploy. Then add your domain under Settings → Domains, and make sure
   `SITE_URL` and the Supabase URL settings (step 2) use it. Environment
   variable changes take effect on the next deployment (Deployments → ⋯ →
   Redeploy).
4. The three job routes set `maxDuration = 60` seconds. That fits the Hobby
   plan; keep processing batches at about 40 articles so a run finishes in
   time.

## 5. First run

Fill the database once by hand, so the site has news before the schedule
starts (replace the address and secret):

```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://wrapup.example.com/api/ingest
curl -H "Authorization: Bearer $CRON_SECRET" https://wrapup.example.com/api/process
```

`/api/process` handles about 40 articles and 10 summaries per call. Repeat it
a few times to work through the first batch. Each call's JSON says what it
did and roughly what it cost.

Then check the deployment from your machine:

```bash
BASE_URL=https://wrapup.example.com npm run smoke
```

## 6. Hourly jobs

Three jobs keep WrapUp fresh. Each is a `GET` with
`Authorization: Bearer <CRON_SECRET>`:

| Job | Route | When | Does |
| --- | --- | --- | --- |
| Collect news | `/api/ingest` | every hour at :05 | Reads all feeds (only fetches what changed), stores new articles |
| Process | `/api/process` | every hour at :20 | Groups new articles into stories, writes summaries (capped) |
| Editions | `/api/editions/scheduled` | every hour at :40 | Builds today's edition for readers whose edition time has passed (no AI) |

Vercel Hobby crons run only once a day, so schedule these from **Supabase**
with `pg_cron` + `pg_net` (free, runs inside your database). In the SQL
Editor, run this once, after replacing the two values in the first lines:

```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- Store the address and secret in Supabase Vault (encrypted), not in the job text.
select vault.create_secret('https://wrapup.example.com', 'wrapup_url');
select vault.create_secret('<your CRON_SECRET>', 'wrapup_cron_secret');

create or replace function public.wrapup_call(p_path text)
returns bigint
language sql
security definer
set search_path = ''
as $$
  select net.http_get(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'wrapup_url') || p_path,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'wrapup_cron_secret')
    ),
    timeout_milliseconds := 60000
  );
$$;
revoke all on function public.wrapup_call(text) from public, anon, authenticated;

select cron.schedule('wrapup-ingest',   '5 * * * *',  $$ select public.wrapup_call('/api/ingest') $$);
select cron.schedule('wrapup-process',  '20 * * * *', $$ select public.wrapup_call('/api/process') $$);
select cron.schedule('wrapup-editions', '40 * * * *', $$ select public.wrapup_call('/api/editions/scheduled') $$);
```

Check that they run:

```sql
-- Jobs and their schedules
select jobname, schedule, active from cron.job;
-- Latest runs (status of the SQL call)
select jobid, status, start_time, return_message from cron.job_run_details order by start_time desc limit 10;
-- HTTP responses from your app
select id, status_code, left(content::text, 200) from net._http_response order by created desc limit 10;
-- WrapUp's own logs
select started_at, status, inserted, duplicates from public.ingestion_runs order by started_at desc limit 5;
select started_at, status, articles, summaries, ai_calls from public.processing_runs order by started_at desc limit 5;
```

To change or stop a job: `select cron.unschedule('wrapup-process');` and
schedule it again.

**Costs.** Ingestion and editions make no AI calls. Processing is capped by
`AI_MAX_CALLS_PER_RUN` and `AI_MAX_CALLS_PER_DAY`; every call is logged in
`ai_calls` with its token counts. With `gpt-oss-20b`, a run of 10 summaries
cost about $0.002 in testing.

## 7. Installable app (PWA)

Nothing to configure. On HTTPS, browsers offer to install WrapUp. Readers can
also use **Install the app** in their edition footer or Preferences (on
iPhone: Share → Add to Home Screen). The service worker (`public/sw.js`):

- keeps the edition, saved stories and opened stories readable offline;
- caches app files, which are renamed on every build, so updates are never
  blocked by an old copy;
- never touches APIs, sign-in or form submissions;
- deletes the reader's offline pages on logout.

After changing `public/sw.js`, bump its `VERSION` so old caches are cleared.

## 8. Updating

- **Code**: push to the production branch; Vercel deploys it.
- **Database**: add a new numbered file to `supabase/migrations/`, run it in
  the SQL Editor (it should be safe to re-run), then
  `npm run check:permissions`.
- **Feeds**: edit `src/lib/ingestion/sources.ts`. Check a feed by hand first;
  the next ingestion run syncs the list.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| A page says to run a migration | That migration hasn't been run in this Supabase project |
| Sign-up email never arrives | Built-in email limit reached: set up SMTP (step 2) |
| Email link goes to localhost | The Vercel address isn't in Supabase's Redirect URLs (Supabase then falls back to its Site URL), or the Site URL is still localhost. Also check `SITE_URL` in Vercel and redeploy |
| `/api/ingest` returns 503 | `CRON_SECRET` or `SUPABASE_SECRET_KEY` isn't set in Vercel |
| `/api/process` says the daily AI limit is reached | `AI_MAX_CALLS_PER_DAY` reached; resets at midnight UTC |
| Editions are empty | No processed stories yet: run `/api/process` a few times |
| Rate-limit warnings in logs mention memory | Migration 0007 isn't run, or `SUPABASE_SECRET_KEY` is missing |
