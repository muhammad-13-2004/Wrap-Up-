-- WrapUp · Stage 4 · news_sources, news_articles, ingestion_runs
-- Safe to run more than once. Requires 20261127000002_preferences.sql (interests).
-- Writes happen only from the server with the secret key (bypasses RLS).

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- news_sources: one row per RSS feed. Definitions come from
-- src/lib/ingestion/sources.ts (synced on every run); the rest is runtime state.
-- ---------------------------------------------------------------------------
create table if not exists public.news_sources (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,59}$'),
  publisher             text not null,
  name                  text not null,
  homepage_url          text not null,
  feed_url              text not null unique,
  language              text not null check (language in ('en', 'ur')),
  geography             text not null check (geography in ('pakistan', 'global')),
  category_hint         text references public.interests (slug) on delete set null,
  enabled               boolean not null default true,
  disabled_reason       text,
  etag                  text,
  last_modified         text,
  last_fetched_at       timestamptz,
  last_success_at       timestamptz,
  consecutive_failures  integer not null default 0,
  last_error            text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

drop trigger if exists news_sources_set_updated_at on public.news_sources;
create trigger news_sources_set_updated_at
  before update on public.news_sources
  for each row execute function public.set_updated_at();

alter table public.news_sources enable row level security;
revoke all on public.news_sources from anon;
grant select (id, slug, publisher, name, homepage_url, language, geography, category_hint, enabled)
  on public.news_sources to authenticated;

drop policy if exists "News sources: readable when signed in" on public.news_sources;
create policy "News sources: readable when signed in"
  on public.news_sources for select to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- news_articles: normalised feed items. Only what the feed itself provides
-- (title, short description, link, image link) is stored; never full text.
-- ---------------------------------------------------------------------------
create table if not exists public.news_articles (
  id                 uuid primary key default gen_random_uuid(),
  source_id          uuid not null references public.news_sources (id) on delete cascade,
  publisher          text not null,
  url                text not null unique check (url ~ '^https?://'),
  guid               text,
  title              text not null check (char_length(title) between 3 and 400),
  description        text check (description is null or char_length(description) <= 1200),
  image_url          text check (image_url is null or image_url ~ '^https?://'),
  author             text,
  feed_categories    text[] not null default '{}',
  language           text not null check (language in ('en', 'ur')),
  geography          text not null check (geography in ('pakistan', 'global')),
  category_hint      text references public.interests (slug) on delete set null,
  published_at       timestamptz not null,
  fetched_at         timestamptz not null default now(),
  title_fingerprint  text not null,
  processing_status  text not null default 'pending'
                       check (processing_status in ('pending', 'processed', 'failed', 'skipped')),
  search             tsvector generated always as (
                       setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
                       setweight(to_tsvector('simple', coalesce(description, '')), 'B') ||
                       setweight(to_tsvector('simple', coalesce(publisher, '')), 'C')
                     ) stored
);

create index if not exists news_articles_published_idx on public.news_articles (published_at desc);
create index if not exists news_articles_source_published_idx on public.news_articles (source_id, published_at desc);
create index if not exists news_articles_source_fingerprint_idx on public.news_articles (source_id, title_fingerprint);
create index if not exists news_articles_pending_idx on public.news_articles (published_at desc) where processing_status = 'pending';
create index if not exists news_articles_lang_geo_idx on public.news_articles (language, geography, published_at desc);
create index if not exists news_articles_search_idx on public.news_articles using gin (search);
create index if not exists news_articles_title_trgm_idx on public.news_articles using gin (title extensions.gin_trgm_ops);

alter table public.news_articles enable row level security;
-- Headlines are public (they come from public feeds), so the landing page can
-- show them to visitors. Writes are server-only.
grant select on public.news_articles to anon, authenticated;

drop policy if exists "News articles: readable by everyone" on public.news_articles;
create policy "News articles: readable by everyone"
  on public.news_articles for select to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- ingestion_runs: one row per run, for logging and to prevent overlap.
-- No client access at all.
-- ---------------------------------------------------------------------------
create table if not exists public.ingestion_runs (
  id            uuid primary key default gen_random_uuid(),
  trigger       text not null check (trigger in ('cron', 'manual')),
  status        text not null default 'running' check (status in ('running', 'succeeded', 'partial', 'failed')),
  started_at    timestamptz not null default now(),
  finished_at   timestamptz,
  sources_ok    integer not null default 0,
  sources_failed integer not null default 0,
  items_seen    integer not null default 0,
  inserted      integer not null default 0,
  duplicates    integer not null default 0,
  rejected      integer not null default 0,
  details       jsonb not null default '[]'::jsonb,
  error         text
);

-- Only one run may be "running" at a time.
create unique index if not exists ingestion_runs_single_running
  on public.ingestion_runs ((true)) where status = 'running';
create index if not exists ingestion_runs_started_idx on public.ingestion_runs (started_at desc);

alter table public.ingestion_runs enable row level security;
revoke all on public.ingestion_runs from anon, authenticated;
