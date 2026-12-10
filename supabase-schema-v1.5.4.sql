-- ============================================================
-- PLUGIN MATCH v1.5.4 — COMMUNITY RATINGS
-- Incremental migration for v1.5.3.1+
-- One authenticated user = one integer rating (1–5) per plugin.
-- Raw rating rows are private; public clients receive aggregates only.
-- ============================================================

create table if not exists public.plugin_ratings (
  user_id uuid not null references auth.users(id) on delete cascade,
  plugin_id text not null references public.monthly_vote_candidates(plugin_id) on update cascade on delete restrict,
  rating smallint not null check (rating between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, plugin_id)
);

create index if not exists plugin_ratings_plugin_idx
  on public.plugin_ratings (plugin_id);

create index if not exists plugin_ratings_plugin_rating_idx
  on public.plugin_ratings (plugin_id, rating);

alter table public.plugin_ratings enable row level security;

-- Raw ratings stay private. All browser access goes through RPC functions below.
revoke all on public.plugin_ratings from anon, authenticated;

-- Keep updated_at accurate even when a user changes an existing rating.
create or replace function public.touch_plugin_rating_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists plugin_ratings_touch_updated_at on public.plugin_ratings;
create trigger plugin_ratings_touch_updated_at
before update on public.plugin_ratings
for each row execute function public.touch_plugin_rating_updated_at();

-- ------------------------------------------------------------
-- Public aggregate for one plugin.
-- No voter identities are returned.
-- ------------------------------------------------------------
create or replace function public.get_plugin_community_rating(p_plugin_id text)
returns table (
  average_rating numeric,
  rating_count bigint,
  star_1 bigint,
  star_2 bigint,
  star_3 bigint,
  star_4 bigint,
  star_5 bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    coalesce(round(avg(pr.rating)::numeric, 2), 0::numeric) as average_rating,
    count(*)::bigint as rating_count,
    count(*) filter (where pr.rating = 1)::bigint as star_1,
    count(*) filter (where pr.rating = 2)::bigint as star_2,
    count(*) filter (where pr.rating = 3)::bigint as star_3,
    count(*) filter (where pr.rating = 4)::bigint as star_4,
    count(*) filter (where pr.rating = 5)::bigint as star_5
  from public.plugin_ratings as pr
  where pr.plugin_id = btrim(p_plugin_id);
$$;

revoke all on function public.get_plugin_community_rating(text) from public;
grant execute on function public.get_plugin_community_rating(text) to anon, authenticated;

-- ------------------------------------------------------------
-- Public aggregate for a list of plugins (catalogue / compare).
-- Limited to 150 IDs per request to keep browser calls bounded.
-- ------------------------------------------------------------
create or replace function public.get_community_rating_summaries(p_plugin_ids text[])
returns table (
  plugin_id text,
  average_rating numeric,
  rating_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  cleaned_ids text[];
begin
  select coalesce(array_agg(distinct btrim(item.value)), '{}'::text[])
    into cleaned_ids
  from unnest(coalesce(p_plugin_ids, '{}'::text[])) as item(value)
  where item.value is not null
    and char_length(btrim(item.value)) between 1 and 180;

  if coalesce(array_length(cleaned_ids, 1), 0) > 150 then
    raise exception 'Too many plugin IDs requested';
  end if;

  return query
    select
      pr.plugin_id,
      round(avg(pr.rating)::numeric, 2) as average_rating,
      count(*)::bigint as rating_count
    from public.plugin_ratings as pr
    where pr.plugin_id = any(cleaned_ids)
    group by pr.plugin_id;
end;
$$;

revoke all on function public.get_community_rating_summaries(text[]) from public;
grant execute on function public.get_community_rating_summaries(text[]) to anon, authenticated;

-- ------------------------------------------------------------
-- Return only the current authenticated user's own rating.
-- ------------------------------------------------------------
create or replace function public.get_my_plugin_rating(p_plugin_id text)
returns smallint
language sql
stable
security definer
set search_path = ''
as $$
  select pr.rating
  from public.plugin_ratings as pr
  where pr.user_id = auth.uid()
    and pr.plugin_id = btrim(p_plugin_id)
  limit 1;
$$;

revoke all on function public.get_my_plugin_rating(text) from public;
grant execute on function public.get_my_plugin_rating(text) to authenticated;

-- ------------------------------------------------------------
-- Create or replace the current user's rating.
-- Eligibility is checked against the server-side plugin registry.
-- ------------------------------------------------------------
create or replace function public.set_my_plugin_rating(
  p_plugin_id text,
  p_rating integer
)
returns smallint
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  clean_plugin_id text := btrim(p_plugin_id);
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_rating is null or p_rating < 1 or p_rating > 5 then
    raise exception 'Rating must be between 1 and 5';
  end if;

  if clean_plugin_id is null or char_length(clean_plugin_id) < 1 or char_length(clean_plugin_id) > 180 then
    raise exception 'Invalid plugin ID';
  end if;

  if not exists (
    select 1
    from public.monthly_vote_candidates as candidate
    where candidate.plugin_id = clean_plugin_id
      and candidate.active = true
  ) then
    raise exception 'Plugin is not eligible for community ratings';
  end if;

  insert into public.plugin_ratings (user_id, plugin_id, rating)
  values (current_user_id, clean_plugin_id, p_rating)
  on conflict (user_id, plugin_id)
  do update set rating = excluded.rating;

  return p_rating::smallint;
end;
$$;

revoke all on function public.set_my_plugin_rating(text, integer) from public;
grant execute on function public.set_my_plugin_rating(text, integer) to authenticated;

-- ------------------------------------------------------------
-- Remove the current user's rating without touching anyone else.
-- ------------------------------------------------------------
create or replace function public.clear_my_plugin_rating(p_plugin_id text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  removed_count integer := 0;
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  delete from public.plugin_ratings as pr
  where pr.user_id = current_user_id
    and pr.plugin_id = btrim(p_plugin_id);

  get diagnostics removed_count = row_count;
  return removed_count > 0;
end;
$$;

revoke all on function public.clear_my_plugin_rating(text) from public;
grant execute on function public.clear_my_plugin_rating(text) to authenticated;
