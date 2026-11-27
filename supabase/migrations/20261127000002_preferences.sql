-- WrapUp · Stage 3 · interests, user_interests, user_preferences
-- Safe to run more than once. Requires 20261127000001_profiles.sql.

-- ---------------------------------------------------------------------------
-- interests: the shared catalogue of topics and subtopics (public data)
-- ---------------------------------------------------------------------------
create table if not exists public.interests (
  slug         text primary key check (slug ~ '^[a-z][a-z-]{1,39}$'),
  parent_slug  text references public.interests (slug) on delete cascade,
  name         text not null,
  name_ur      text,
  description  text,
  sort_order   smallint not null default 0,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now()
);

create index if not exists interests_parent_idx on public.interests (parent_slug, sort_order);

alter table public.interests enable row level security;
grant select on public.interests to anon, authenticated;

drop policy if exists "Interests: readable by everyone" on public.interests;
create policy "Interests: readable by everyone"
  on public.interests for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- user_interests: which interests (topics or subtopics) a user follows
-- ---------------------------------------------------------------------------
create table if not exists public.user_interests (
  user_id        uuid not null references auth.users (id) on delete cascade,
  interest_slug  text not null references public.interests (slug) on delete cascade,
  created_at     timestamptz not null default now(),
  primary key (user_id, interest_slug)
);

create index if not exists user_interests_interest_idx on public.user_interests (interest_slug);

alter table public.user_interests enable row level security;
revoke all on public.user_interests from anon;
grant select, insert, delete on public.user_interests to authenticated;

drop policy if exists "User interests: owner can read" on public.user_interests;
create policy "User interests: owner can read"
  on public.user_interests for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "User interests: owner can add" on public.user_interests;
create policy "User interests: owner can add"
  on public.user_interests for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "User interests: owner can remove" on public.user_interests;
create policy "User interests: owner can remove"
  on public.user_interests for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Replace the caller's interests in one transaction. Runs as the caller, so
-- RLS above still applies.
create or replace function public.set_my_interests(p_slugs text[])
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  if coalesce(array_length(p_slugs, 1), 0) > 40 then
    raise exception 'too many interests' using errcode = '22023';
  end if;

  delete from public.user_interests
  where user_id = uid
    and not (interest_slug = any (coalesce(p_slugs, '{}')));

  insert into public.user_interests (user_id, interest_slug)
  select uid, s from unnest(coalesce(p_slugs, '{}')) as s
  on conflict do nothing;
end;
$$;

revoke all on function public.set_my_interests(text[]) from public, anon;
grant execute on function public.set_my_interests(text[]) to authenticated;

-- ---------------------------------------------------------------------------
-- user_preferences: one row per user
-- ---------------------------------------------------------------------------
create table if not exists public.user_preferences (
  user_id          uuid primary key references auth.users (id) on delete cascade,
  coverage         text not null default 'both' check (coverage in ('pakistan', 'global', 'both')),
  region           text check (region is null or char_length(region) <= 60),
  language         text not null default 'en' check (language in ('en', 'ur')),
  reading_depth    text not null default 'balanced' check (reading_depth in ('quick', 'balanced', 'in_depth')),
  edition_time     time not null default '07:00',
  timezone         text not null default 'Asia/Karachi' check (char_length(timezone) <= 64),
  onboarding_step  smallint not null default 1 check (onboarding_step between 1 and 6),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

comment on column public.user_preferences.edition_time is
  'Preferred local time for the daily edition. Scheduled generation is built in a later stage.';

alter table public.user_preferences enable row level security;
revoke all on public.user_preferences from anon;
grant select, insert, update on public.user_preferences to authenticated;

drop policy if exists "Preferences: owner can read" on public.user_preferences;
create policy "Preferences: owner can read"
  on public.user_preferences for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Preferences: owner can create" on public.user_preferences;
create policy "Preferences: owner can create"
  on public.user_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Preferences: owner can update" on public.user_preferences;
create policy "Preferences: owner can update"
  on public.user_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop trigger if exists user_preferences_set_updated_at on public.user_preferences;
create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Seed the catalogue (idempotent: updates names/order if re-run)
-- ---------------------------------------------------------------------------
insert into public.interests (slug, parent_slug, name, name_ur, description, sort_order) values
  ('technology',              null, 'Technology',              'ٹیکنالوجی',     'Software, devices, telecoms and the companies building them.', 10),
  ('artificial-intelligence', null, 'Artificial Intelligence', 'مصنوعی ذہانت',  'AI research, products, policy and how it changes work.',       20),
  ('startups',                null, 'Startups',                'اسٹارٹ اپس',     'Founders, funding rounds and new companies.',                  30),
  ('business',                null, 'Business',                'کاروبار',        'Companies, trade and the wider economy.',                      40),
  ('finance',                 null, 'Finance',                 'مالیات',         'Markets, banking, inflation and your money.',                  50),
  ('politics',                null, 'Politics',                'سیاست',          'Parliament, elections, policy and governance.',                60),
  ('science',                 null, 'Science',                 'سائنس',          'Discoveries, space and research.',                             70),
  ('health',                  null, 'Health',                  'صحت',            'Public health, medicine and wellbeing.',                       80),
  ('education',               null, 'Education',               'تعلیم',          'Schools, universities and learning.',                          90),
  ('culture',                 null, 'Culture',                 'ثقافت',          'Heritage, books, food and society.',                          100),
  ('arts',                    null, 'Arts',                    'فنون',           'Visual arts, literature and theatre.',                        110),
  ('entertainment',           null, 'Entertainment',           'تفریح',          'Film, television, music and streaming.',                      120),
  ('sports',                  null, 'Sports',                  'کھیل',           'Cricket, football and results worth knowing.',                130),
  ('world-affairs',           null, 'World Affairs',           'عالمی امور',     'Diplomacy, conflicts and developments across borders.',       140),
  ('environment',             null, 'Environment',             'ماحولیات',       'Climate, energy, water and nature.',                          150)
on conflict (slug) do update set
  parent_slug = excluded.parent_slug, name = excluded.name, name_ur = excluded.name_ur,
  description = excluded.description, sort_order = excluded.sort_order;

insert into public.interests (slug, parent_slug, name, sort_order) values
  ('software',            'technology',              'Software',             1),
  ('gadgets',             'technology',              'Gadgets',              2),
  ('cybersecurity',       'technology',              'Cybersecurity',        3),
  ('telecom',             'technology',              'Telecom',              4),
  ('generative-ai',       'artificial-intelligence', 'Generative AI',        1),
  ('ai-policy',           'artificial-intelligence', 'AI policy',            2),
  ('robotics',            'artificial-intelligence', 'Robotics',             3),
  ('venture-funding',     'startups',                'Funding',              1),
  ('founders',            'startups',                'Founders',             2),
  ('fintech',             'startups',                'Fintech',              3),
  ('companies',           'business',                'Companies',            1),
  ('economy',             'business',                'Economy',              2),
  ('trade',               'business',                'Trade',                3),
  ('markets',             'finance',                 'Markets',              1),
  ('banking',             'finance',                 'Banking',              2),
  ('personal-finance',    'finance',                 'Personal finance',     3),
  ('pakistan-politics',   'politics',                'Pakistan politics',    1),
  ('elections',           'politics',                'Elections',            2),
  ('governance',          'politics',                'Governance',           3),
  ('space',               'science',                 'Space',                1),
  ('research',            'science',                 'Research',             2),
  ('climate-science',     'science',                 'Climate science',      3),
  ('public-health',       'health',                  'Public health',        1),
  ('medicine',            'health',                  'Medicine',             2),
  ('wellbeing',           'health',                  'Wellbeing',            3),
  ('universities',        'education',               'Universities',         1),
  ('schools',             'education',               'Schools',              2),
  ('heritage',            'culture',                 'Heritage',             1),
  ('books',               'culture',                 'Books',                2),
  ('food',                'culture',                 'Food',                 3),
  ('visual-arts',         'arts',                    'Visual arts',          1),
  ('literature',          'arts',                    'Literature',           2),
  ('theatre',             'arts',                    'Theatre',              3),
  ('film',                'entertainment',           'Film',                 1),
  ('television',          'entertainment',           'Television',           2),
  ('music',               'entertainment',           'Music',                3),
  ('cricket',             'sports',                  'Cricket',              1),
  ('football',            'sports',                  'Football',             2),
  ('hockey',              'sports',                  'Hockey',               3),
  ('tennis',              'sports',                  'Tennis',               4),
  ('south-asia',          'world-affairs',           'South Asia',           1),
  ('middle-east',         'world-affairs',           'Middle East',          2),
  ('diplomacy',           'world-affairs',           'Diplomacy',            3),
  ('conflict-security',   'world-affairs',           'Conflict & security',  4),
  ('climate-change',      'environment',             'Climate change',       1),
  ('energy',              'environment',             'Energy',               2),
  ('water',               'environment',             'Water',                3)
on conflict (slug) do update set
  parent_slug = excluded.parent_slug, name = excluded.name, sort_order = excluded.sort_order;
