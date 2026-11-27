-- WrapUp · Stage 5 · embeddings, stories, story_sources, processing log
-- Safe to run more than once. Requires 20261127000003_news.sql.
-- Embeddings: Cloudflare @cf/baai/bge-m3 (1024 dimensions, multilingual).

create extension if not exists vector with schema extensions;

-- ---------------------------------------------------------------------------
-- Embeddings on articles and on the shared interest catalogue
-- ---------------------------------------------------------------------------
alter table public.news_articles add column if not exists embedding extensions.vector(1024);
alter table public.news_articles add column if not exists processing_error text;
alter table public.interests add column if not exists embedding extensions.vector(1024);

-- ---------------------------------------------------------------------------
-- stories: one per real-world event, summarised once and reused for everyone
-- ---------------------------------------------------------------------------
create table if not exists public.stories (
  id                        uuid primary key default gen_random_uuid(),
  headline                  text not null check (char_length(headline) between 3 and 400),
  summary_en                text,
  summary_ur                text,
  what_happened             text[] not null default '{}',
  why_it_matters            text,
  key_takeaways             text[] not null default '{}',
  reported_claims           jsonb not null default '[]'::jsonb,
  unknowns                  text[] not null default '{}',
  category                  text references public.interests (slug) on delete set null,
  topics                    text[] not null default '{}',
  geography                 text not null check (geography in ('pakistan', 'global')),
  importance                smallint check (importance between 1 and 5),
  languages                 text[] not null default '{}',
  source_count              integer not null default 0,
  publisher_count           integer not null default 0,
  summarized_source_count   integer not null default 0,
  lead_image_url            text,
  first_published_at        timestamptz not null,
  last_published_at         timestamptz not null,
  status                    text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  ai_model                  text,
  ai_error                  text,
  processed_at              timestamptz,
  embedding                 extensions.vector(1024),
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now(),
  search                    tsvector generated always as (
                              setweight(to_tsvector('simple', coalesce(headline, '')), 'A') ||
                              setweight(to_tsvector('simple', coalesce(summary_en, '')), 'B') ||
                              setweight(to_tsvector('simple', coalesce(summary_ur, '')), 'B')
                            ) stored
);

drop trigger if exists stories_set_updated_at on public.stories;
create trigger stories_set_updated_at
  before update on public.stories
  for each row execute function public.set_updated_at();

create index if not exists stories_last_published_idx on public.stories (last_published_at desc);
create index if not exists stories_status_idx on public.stories (status, last_published_at desc);
create index if not exists stories_category_idx on public.stories (category, last_published_at desc);
create index if not exists stories_search_idx on public.stories using gin (search);
create index if not exists stories_embedding_idx on public.stories using hnsw (embedding extensions.vector_cosine_ops);

-- ---------------------------------------------------------------------------
-- story_sources: which articles make up a story (an article is in one story)
-- ---------------------------------------------------------------------------
create table if not exists public.story_sources (
  story_id    uuid not null references public.stories (id) on delete cascade,
  article_id  uuid not null unique references public.news_articles (id) on delete cascade,
  similarity  real,
  added_at    timestamptz not null default now(),
  primary key (story_id, article_id)
);

-- ---------------------------------------------------------------------------
-- Public read access (stories come from public reporting); server-only writes
-- ---------------------------------------------------------------------------
alter table public.stories enable row level security;
alter table public.story_sources enable row level security;
grant select on public.stories, public.story_sources to anon, authenticated;

drop policy if exists "Stories: readable by everyone" on public.stories;
create policy "Stories: readable by everyone" on public.stories for select to anon, authenticated using (true);

drop policy if exists "Story sources: readable by everyone" on public.story_sources;
create policy "Story sources: readable by everyone" on public.story_sources for select to anon, authenticated using (true);

-- ---------------------------------------------------------------------------
-- Nearest stories to an embedding, within a time window (server use only)
-- ---------------------------------------------------------------------------
create or replace function public.match_stories(
  p_embedding extensions.vector(1024),
  p_since     timestamptz,
  p_count     integer default 5
)
returns table (id uuid, similarity double precision, headline text, last_published_at timestamptz, source_count integer)
language sql
stable
set search_path = ''
as $$
  select s.id,
         1 - (s.embedding operator(extensions.<=>) p_embedding) as similarity,
         s.headline,
         s.last_published_at,
         s.source_count
  from public.stories s
  where s.embedding is not null
    and s.last_published_at >= p_since
  order by s.embedding operator(extensions.<=>) p_embedding
  limit greatest(1, least(p_count, 20));
$$;

revoke all on function public.match_stories(extensions.vector, timestamptz, integer) from public, anon, authenticated;
grant execute on function public.match_stories(extensions.vector, timestamptz, integer) to service_role;

-- ---------------------------------------------------------------------------
-- processing_runs + ai_calls: logging, one-at-a-time runs, spending caps
-- ---------------------------------------------------------------------------
create table if not exists public.processing_runs (
  id              uuid primary key default gen_random_uuid(),
  trigger         text not null check (trigger in ('cron', 'manual')),
  status          text not null default 'running' check (status in ('running', 'succeeded', 'partial', 'failed')),
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,
  articles        integer not null default 0,
  stories_created integer not null default 0,
  stories_joined  integer not null default 0,
  summaries       integer not null default 0,
  ai_calls        integer not null default 0,
  input_tokens    integer not null default 0,
  output_tokens   integer not null default 0,
  details         jsonb not null default '{}'::jsonb,
  error           text
);
create unique index if not exists processing_runs_single_running
  on public.processing_runs ((true)) where status = 'running';

create table if not exists public.ai_calls (
  id             uuid primary key default gen_random_uuid(),
  run_id         uuid references public.processing_runs (id) on delete set null,
  purpose        text not null check (purpose in ('summarize', 'same_event', 'embed')),
  provider       text not null,
  model          text not null,
  ok             boolean not null,
  input_tokens   integer,
  output_tokens  integer,
  duration_ms    integer,
  error          text,
  created_at     timestamptz not null default now()
);
create index if not exists ai_calls_created_idx on public.ai_calls (created_at desc);

alter table public.processing_runs enable row level security;
alter table public.ai_calls enable row level security;
revoke all on public.processing_runs, public.ai_calls from anon, authenticated;
