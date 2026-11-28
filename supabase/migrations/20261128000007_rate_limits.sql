-- WrapUp · Stage 8 · rate limits shared by every server instance
-- Safe to run more than once. Server-only: no client role can touch it.
-- Keys are hashed on the server (never raw IP addresses or emails).

create table if not exists public.rate_limits (
  key           text primary key check (char_length(key) <= 200),
  window_start  timestamptz not null default now(),
  count         integer not null default 0
);

create index if not exists rate_limits_window_idx on public.rate_limits (window_start);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;

-- Counts one hit for p_key in a fixed window. Returns the count so far and
-- when the window resets; the caller decides whether that's over its limit.
create or replace function public.rate_limit_hit(p_key text, p_window_seconds integer)
returns table (hits integer, resets_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window interval := make_interval(secs => greatest(1, least(p_window_seconds, 86400)));
  v_hits   integer;
  v_resets timestamptz;
begin
  -- Occasional cleanup of windows that ended over a day ago.
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;

  insert into public.rate_limits as r (key, window_start, count)
  values (left(p_key, 200), now(), 1)
  on conflict (key) do update set
    count        = case when r.window_start <= now() - v_window then 1 else r.count + 1 end,
    window_start = case when r.window_start <= now() - v_window then now() else r.window_start end
  returning r.count, r.window_start + v_window into v_hits, v_resets;

  hits := v_hits;
  resets_at := v_resets;
  return next;
end;
$$;

revoke all on function public.rate_limit_hit(text, integer) from public, anon, authenticated;
grant execute on function public.rate_limit_hit(text, integer) to service_role;
