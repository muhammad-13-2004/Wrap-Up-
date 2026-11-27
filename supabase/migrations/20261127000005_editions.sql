-- WrapUp · Stage 6 · daily editions
-- Safe to run more than once. Requires 20261127000004_stories.sql.
-- Building an edition makes no AI calls: it ranks stories that already exist.

-- ---------------------------------------------------------------------------
-- editions: one per user per local day
-- ---------------------------------------------------------------------------
create table if not exists public.editions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users (id) on delete cascade,
  edition_date      date not null,
  preferences_hash  text not null,
  language          text not null check (language in ('en', 'ur')),
  reading_depth     text not null check (reading_depth in ('quick', 'balanced', 'in_depth')),
  story_count       integer not null default 0,
  source_count      integer not null default 0,
  reading_minutes   integer not null default 0,
  trigger           text not null default 'on_demand' check (trigger in ('on_demand', 'scheduled', 'refresh')),
  generated_at      timestamptz not null default now(),
  refresh_count     integer not null default 0,
  unique (user_id, edition_date)
);

create index if not exists editions_user_date_idx on public.editions (user_id, edition_date desc);

-- ---------------------------------------------------------------------------
-- edition_stories: which stories are in an edition, where, and why
-- ---------------------------------------------------------------------------
create table if not exists public.edition_stories (
  edition_id   uuid not null references public.editions (id) on delete cascade,
  story_id     uuid not null references public.stories (id) on delete cascade,
  section      text not null check (section in ('lead', 'briefing', 'topic', 'place', 'must_know')),
  section_key  text,
  position     integer not null,
  score        real not null,
  reasons      text[] not null default '{}',
  primary key (edition_id, story_id)
);

create index if not exists edition_stories_order_idx on public.edition_stories (edition_id, position);

-- ---------------------------------------------------------------------------
-- RLS: users only ever see and change their own editions
-- ---------------------------------------------------------------------------
alter table public.editions enable row level security;
alter table public.edition_stories enable row level security;
revoke all on public.editions, public.edition_stories from anon;
grant select, insert, update, delete on public.editions, public.edition_stories to authenticated;

drop policy if exists "Editions: owner can read" on public.editions;
create policy "Editions: owner can read" on public.editions for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Editions: owner can create" on public.editions;
create policy "Editions: owner can create" on public.editions for insert to authenticated
  with check ((select auth.uid()) = user_id);
drop policy if exists "Editions: owner can update" on public.editions;
create policy "Editions: owner can update" on public.editions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Editions: owner can delete" on public.editions;
create policy "Editions: owner can delete" on public.editions for delete to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Edition stories: owner can read" on public.edition_stories;
create policy "Edition stories: owner can read" on public.edition_stories for select to authenticated
  using (exists (select 1 from public.editions e where e.id = edition_id and e.user_id = (select auth.uid())));
drop policy if exists "Edition stories: owner can add" on public.edition_stories;
create policy "Edition stories: owner can add" on public.edition_stories for insert to authenticated
  with check (exists (select 1 from public.editions e where e.id = edition_id and e.user_id = (select auth.uid())));
drop policy if exists "Edition stories: owner can remove" on public.edition_stories;
create policy "Edition stories: owner can remove" on public.edition_stories for delete to authenticated
  using (exists (select 1 from public.editions e where e.id = edition_id and e.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- Candidate stories for an edition, with each story's closest semantic match
-- to the reader's chosen interests (shared interest embeddings; no user data
-- is embedded). Runs with the caller's rights.
-- ---------------------------------------------------------------------------
create or replace function public.edition_candidates(
  p_since           timestamptz,
  p_interest_slugs  text[],
  p_limit           integer default 150
)
returns table (
  id                  uuid,
  headline            text,
  category            text,
  topics              text[],
  geography           text,
  importance          smallint,
  source_count        integer,
  publisher_count     integer,
  lead_image_url      text,
  last_published_at   timestamptz,
  status              text,
  summary_en          text,
  interest_similarity double precision
)
language sql
stable
set search_path = ''
as $$
  select s.id, s.headline, s.category, s.topics, s.geography, s.importance,
         s.source_count, s.publisher_count, s.lead_image_url, s.last_published_at,
         s.status, s.summary_en,
         (select max(1 - (s.embedding operator(extensions.<=>) i.embedding))
            from public.interests i
           where i.slug = any (p_interest_slugs)
             and i.embedding is not null
             and s.embedding is not null) as interest_similarity
  from public.stories s
  where s.last_published_at >= p_since
  order by s.last_published_at desc
  limit greatest(1, least(p_limit, 300));
$$;

revoke all on function public.edition_candidates(timestamptz, text[], integer) from public, anon;
grant execute on function public.edition_candidates(timestamptz, text[], integer) to authenticated, service_role;
