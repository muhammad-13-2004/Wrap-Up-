-- WrapUp · Stage 7 · saved stories, browse/search, related stories
-- Safe to run more than once. Requires 20261127000004_stories.sql.
-- Read-only functions run as the caller (security invoker), so RLS applies.

-- ---------------------------------------------------------------------------
-- saved_stories: a reader's bookmarks. Owner-only.
-- ---------------------------------------------------------------------------
create table if not exists public.saved_stories (
  user_id   uuid not null references auth.users (id) on delete cascade,
  story_id  uuid not null references public.stories (id) on delete cascade,
  saved_at  timestamptz not null default now(),
  primary key (user_id, story_id)
);

create index if not exists saved_stories_user_saved_idx on public.saved_stories (user_id, saved_at desc);

alter table public.saved_stories enable row level security;
revoke all on public.saved_stories from anon;
grant select, insert, delete on public.saved_stories to authenticated;

drop policy if exists "Saved stories: owner can read" on public.saved_stories;
create policy "Saved stories: owner can read" on public.saved_stories
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Saved stories: owner can add" on public.saved_stories;
create policy "Saved stories: owner can add" on public.saved_stories
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "Saved stories: owner can remove" on public.saved_stories;
create policy "Saved stories: owner can remove" on public.saved_stories
  for delete to authenticated using ((select auth.uid()) = user_id);

-- Article lookups by story, used by the filters below.
create index if not exists story_sources_story_idx on public.story_sources (story_id);
create index if not exists news_articles_publisher_idx on public.news_articles (publisher);
create index if not exists stories_languages_idx on public.stories using gin (languages);
create index if not exists stories_topics_idx on public.stories using gin (topics);

-- ---------------------------------------------------------------------------
-- Turns free text into a prefix tsquery ("petrol pri" -> 'petrol':* & 'pri':*).
-- Operator characters are stripped, so user input can never break the query.
-- Returns null when nothing searchable is left.
-- ---------------------------------------------------------------------------
create or replace function public.search_tsquery(p_query text)
returns tsquery
language sql
stable
set search_path = ''
as $$
  select case when t is null then null else pg_catalog.to_tsquery('simple', t) end
  from (
    select string_agg(w || ':*', ' & ') as t
    from (
      select regexp_replace(part, '[&|!():*<>''"\\,.;?“”،۔؟]', '', 'g') as w
      from regexp_split_to_table(lower(trim(coalesce(left(p_query, 200), ''))), '\s+') as part
    ) words
    where w <> ''
  ) x;
$$;

grant execute on function public.search_tsquery(text) to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- browse_stories: Discover and Search in one place.
--  * p_query matches the story (headline, summaries) or any of its articles
--    (title, description, publisher).
--  * p_category matches the AI label, or for not-yet-summarised stories the
--    feed section of one of their articles.
--  * p_sort 'latest' = newest first. 'relevant' = text rank when searching,
--    otherwise the reader's interests + importance + outlets + freshness.
-- Returns stories rows so PostgREST can embed story_sources.
-- ---------------------------------------------------------------------------
create or replace function public.browse_stories(
  p_query      text    default null,
  p_category   text    default null,
  p_topic      text    default null,
  p_geography  text    default null,
  p_language   text    default null,
  p_publisher  text    default null,
  p_interests  text[]  default '{}',
  p_sort       text    default 'latest',
  p_limit      integer default 24,
  p_offset     integer default 0
)
returns setof public.stories
language sql
stable
set search_path = ''
as $$
  with q as (
    select public.search_tsquery(p_query) as tsq,
           nullif(trim(coalesce(p_query, '')), '') is not null as wanted
  ),
  matched as (
    select s.id,
           case when q.tsq is null then 0 else
             ts_rank(s.search, q.tsq) + 0.8 * coalesce((
               select max(ts_rank(a.search, q.tsq))
               from public.story_sources ss
               join public.news_articles a on a.id = ss.article_id
               where ss.story_id = s.id and a.search @@ q.tsq
             ), 0)
           end as text_rank
    from public.stories s, q
    where (not q.wanted or q.tsq is not null)
      and (q.tsq is null
           or s.search @@ q.tsq
           or exists (select 1 from public.story_sources ss
                      join public.news_articles a on a.id = ss.article_id
                      where ss.story_id = s.id and a.search @@ q.tsq))
      and (p_geography is null or s.geography = p_geography)
      and (p_language is null or p_language = any (s.languages))
      and (p_topic is null or p_topic = any (s.topics))
      and (p_category is null
           or s.category = p_category
           or (s.category is null and exists (
                 select 1 from public.story_sources ss
                 join public.news_articles a on a.id = ss.article_id
                 where ss.story_id = s.id and a.category_hint = p_category)))
      and (p_publisher is null or exists (
             select 1 from public.story_sources ss
             join public.news_articles a on a.id = ss.article_id
             where ss.story_id = s.id and a.publisher = p_publisher))
  )
  select s.*
  from matched m
  join public.stories s on s.id = m.id
  order by
    case when p_sort = 'relevant' then
      case when (select tsq from q) is not null then m.text_rank
      else (case when s.category = any (p_interests) or s.topics && p_interests then 2 else 0 end)
           + coalesce(s.importance, 2) / 5.0
           + least(s.publisher_count, 5) / 5.0
           + exp(greatest(-50, -extract(epoch from (now() - s.last_published_at)) / 86400.0))
      end
    else 0 end desc,
    s.last_published_at desc,
    s.id
  limit greatest(1, least(p_limit, 60))
  offset greatest(0, least(p_offset, 2000));
$$;

grant execute on function public.browse_stories(text, text, text, text, text, text, text[], text, integer, integer)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------
-- related_stories: nearby stories by meaning (not the same event: those are
-- already merged), from the week around the story. Falls back to the same
-- category when the story has no embedding yet.
-- ---------------------------------------------------------------------------
create or replace function public.related_stories(p_story_id uuid, p_count integer default 4)
returns setof public.stories
language sql
stable
set search_path = ''
as $$
  with me as (
    select id, embedding, category, last_published_at from public.stories where id = p_story_id
  )
  select s.*
  from public.stories s, me
  where s.id <> me.id
    and s.last_published_at between me.last_published_at - interval '7 days' and me.last_published_at + interval '7 days'
    and (
      (me.embedding is not null and s.embedding is not null
        and (s.embedding operator(extensions.<=>) me.embedding) < 0.4)
      or (me.embedding is null and me.category is not null and s.category = me.category)
    )
  order by
    case when me.embedding is not null and s.embedding is not null
         then s.embedding operator(extensions.<=>) me.embedding else 1 end,
    s.last_published_at desc
  limit greatest(1, least(p_count, 12));
$$;

grant execute on function public.related_stories(uuid, integer) to anon, authenticated, service_role;
