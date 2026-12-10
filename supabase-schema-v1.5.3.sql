-- ============================================================
-- PLUGIN MATCH v1.5.3
-- TOP 3 PLUGINS DEL MES
-- Run this AFTER v1.5.2.1 + the reply-recursion hotfix.
-- ============================================================

-- ------------------------------------------------------------
-- Eligible public catalogue plugins.
-- This prevents forged/fake plugin IDs from entering the ballot.
-- ------------------------------------------------------------
create table if not exists public.monthly_vote_candidates (
  plugin_id text primary key,
  name text not null,
  developer text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.monthly_vote_candidates enable row level security;
revoke all on public.monthly_vote_candidates from anon, authenticated;

insert into public.monthly_vote_candidates (plugin_id, name, developer, active)
values
  ('aero-acustica-audio', 'Aero', 'Acustica audio', true),
  ('amber-4-acustica-audio', 'Amber 4', 'Acustica audio', true),
  ('analog-lab-pro-arturia', 'Analog Lab Pro', 'Arturia', true),
  ('aquamarine-5-acustica-audio', 'Aquamarine 5', 'Acustica audio', true),
  ('arctic-acustica-audio', 'Arctic', 'Acustica audio', true),
  ('atoms-baby-audio', 'Atoms', 'Baby Audio', true),
  ('ba-1-baby-audio', 'BA-1', 'Baby Audio', true),
  ('baby-comeback-baby-audio', 'Baby Comeback', 'Baby Audio', true),
  ('beat-slammer-baby-audio', 'Beat Slammer', 'Baby Audio', true),
  ('brigade-arturia', 'BRIGADE', 'Arturia', true),
  ('bus-exciter-104-arturia', 'Bus EXCITER-104', 'Arturia', true),
  ('bus-force-arturia', 'Bus FORCE', 'Arturia', true),
  ('bus-peak-arturia', 'Bus PEAK', 'Arturia', true),
  ('ceil-big-ceil-acustica-audio', 'Ceil / Big Ceil', 'Acustica audio', true),
  ('cerise-acustica-audio', 'Cerise', 'Acustica audio', true),
  ('chorus-dimension-d-arturia', 'Chorus DIMENSION-D', 'Arturia', true),
  ('chorus-jun-6-arturia', 'Chorus JUN-6', 'Arturia', true),
  ('cobalt-2-acustica-audio', 'Cobalt 2', 'Acustica audio', true),
  ('coffee-acustica-audio', 'Coffee', 'Acustica audio', true),
  ('coldfire-arturia', 'COLDFIRE', 'Arturia', true),
  ('comeback-kid-baby-audio', 'Comeback Kid', 'Baby Audio', true),
  ('coral-2-acustica-audio', 'Coral 2', 'Acustica audio', true),
  ('crystalline-baby-audio', 'Crystalline', 'Baby Audio', true),
  ('diamond-color-eq-3-acustica-audio', 'Diamond Color EQ 3', 'Acustica audio', true),
  ('diode-609-arturia', 'DIODE-609', 'Arturia', true),
  ('dx7-v-arturia', 'DX7 V', 'Arturia', true),
  ('efx-fragments-arturia', 'Efx FRAGMENTS', 'Arturia', true),
  ('efx-motions-arturia', 'Efx MOTIONS', 'Arturia', true),
  ('efx-refract-arturia', 'Efx REFRACT', 'Arturia', true),
  ('el-rey-2-acustica-audio', 'El Rey 2', 'Acustica audio', true),
  ('emerald-2-acustica-audio', 'Emerald 2', 'Acustica audio', true),
  ('eminence-acustica-audio', 'Eminence', 'Acustica audio', true),
  ('erin-acustica-audio', 'Erin', 'Acustica audio', true),
  ('eternity-arturia', 'ETERNITY', 'Arturia', true),
  ('fet76-arturia', 'FET-76', 'Arturia', true),
  ('filter-m12-arturia', 'Filter M12', 'Arturia', true),
  ('filter-mini-arturia', 'Filter MINI', 'Arturia', true),
  ('fire-the-gold-acustica-audio', 'Fire The Gold', 'Acustica audio', true),
  ('flanger-bl-20-arturia', 'Flanger BL-20', 'Arturia', true),
  ('gold-6-acustica-audio', 'Gold 6', 'Acustica audio', true),
  ('grainferno-baby-audio', 'Grainferno', 'Baby Audio', true),
  ('humanoid-baby-audio', 'Humanoid', 'Baby Audio', true),
  ('i-heart-ny-v1-baby-audio', 'I Heart NY (V1)', 'Baby Audio', true),
  ('ihny-2-baby-audio', 'IHNY-2', 'Baby Audio', true),
  ('intensity-arturia', 'INTENSITY', 'Arturia', true),
  ('ivory-5-acustica-audio', 'Ivory 5', 'Acustica audio', true),
  ('jam-2-acustica-audio', 'Jam 2', 'Acustica audio', true),
  ('jet-acustica-audio', 'Jet', 'Acustica audio', true),
  ('jup-8-v-arturia', 'Jup-8 V', 'Arturia', true),
  ('keylay-baby-audio', 'Keylay', 'Baby Audio', true),
  ('lava-acustica-audio', 'Lava', 'Acustica audio', true),
  ('lime-3-acustica-audio', 'Lime 3', 'Acustica audio', true),
  ('lx-24-arturia', 'LX-24', 'Arturia', true),
  ('magenta-5-acustica-audio', 'Magenta 5', 'Acustica audio', true),
  ('magic-dice-baby-audio', 'Magic Dice', 'Baby Audio', true),
  ('magic-switch-baby-audio', 'Magic Switch', 'Baby Audio', true),
  ('mello-fi-arturia', 'MELLO-FI', 'Arturia', true),
  ('mini-v-arturia', 'Mini V', 'Arturia', true),
  ('ochre-acustica-audio', 'Ochre', 'Acustica audio', true),
  ('opamp-21-arturia', 'OPAMP-21', 'Arturia', true),
  ('parallel-aggressor-baby-audio', 'Parallel Aggressor', 'Baby Audio', true),
  ('phaser-bi-tron-arturia', 'Phaser BI-TRON', 'Arturia', true),
  ('piano-v-arturia', 'Piano V', 'Arturia', true),
  ('pigments-arturia', 'Pigments', 'Arturia', true),
  ('pink-4-acustica-audio', 'Pink 4', 'Acustica audio', true),
  ('pitch-drift-baby-audio', 'Pitch Drift', 'Baby Audio', true),
  ('plate-140-arturia', 'PLATE-140', 'Arturia', true),
  ('pre-1973-arturia', 'Pre 1973', 'Arturia', true),
  ('pre-trida-arturia', 'Pre TRIDA', 'Arturia', true),
  ('pre-v76-arturia', 'Pre V76', 'Arturia', true),
  ('pro-c-2-fabfilter', 'Pro-C 2', 'FabFilter', true),
  ('pro-c-3-fabfilter', 'Pro-C 3', 'FabFilter', true),
  ('pro-ds-fabfilter', 'Pro-DS', 'FabFilter', true),
  ('pro-g-fabfilter', 'Pro-G', 'FabFilter', true),
  ('pro-l-2-fabfilter', 'Pro-L 2', 'FabFilter', true),
  ('pro-mb-fabfilter', 'Pro-MB', 'FabFilter', true),
  ('pro-q-3-fabfilter', 'Pro-Q 3', 'FabFilter', true),
  ('pro-q-4-fabfilter', 'Pro-Q 4', 'FabFilter', true),
  ('pro-r-2-fabfilter', 'Pro-R 2', 'FabFilter', true),
  ('prophet-5-v-arturia', 'Prophet-5 V', 'Arturia', true),
  ('pureteq-acustica-audio', 'Pureteq', 'Acustica audio', true),
  ('purple-4-acustica-audio', 'Purple 4', 'Acustica audio', true),
  ('red-eq-acustica-audio', 'RED EQ', 'Acustica audio', true),
  ('sand-4-ultra-acustica-audio', 'Sand 4 Ultra', 'Acustica audio', true),
  ('saturn-2-fabfilter', 'Saturn 2', 'FabFilter', true),
  ('sienna-acustica-audio', 'Sienna', 'Acustica audio', true),
  ('sienna-free-acustica-audio', 'Sienna Free', 'Acustica audio', true),
  ('sitral-295-arturia', 'SITRAL-295', 'Arturia', true),
  ('smooth-operator-pro-baby-audio', 'Smooth Operator Pro', 'Baby Audio', true),
  ('smooth-operator-v1-baby-audio', 'Smooth Operator (V1)', 'Baby Audio', true),
  ('space-control-2-acustica-audio', 'Space Control 2', 'Acustica audio', true),
  ('spaced-out-baby-audio', 'Spaced Out', 'Baby Audio', true),
  ('spring-636-arturia', 'SPRING-636', 'Arturia', true),
  ('stage-73-v-arturia', 'Stage-73 V', 'Arturia', true),
  ('subculture-baby-audio', 'SubCulture', 'Baby Audio', true),
  ('super-vhs-baby-audio', 'Super VHS', 'Baby Audio', true),
  ('taip-baby-audio', 'TAIP', 'Baby Audio', true),
  ('tan-2-acustica-audio', 'TAN 2', 'Acustica audio', true),
  ('tape-201-arturia', 'TAPE-201', 'Arturia', true),
  ('tekno-baby-audio', 'Tekno', 'Baby Audio', true),
  ('th2-thing-2-acustica-audio', 'TH2 (Thing 2)', 'Acustica audio', true),
  ('timeless-3-fabfilter', 'Timeless 3', 'FabFilter', true),
  ('titanium-3-acustica-audio', 'Titanium 3', 'Acustica audio', true),
  ('transit-2-baby-audio', 'Transit 2', 'Baby Audio', true),
  ('transit-v1-baby-audio', 'Transit (V1)', 'Baby Audio', true),
  ('tube-culture-arturia', 'TUBE-CULTURE', 'Arturia', true),
  ('tube-sta-arturia', 'TUBE-STA', 'Arturia', true),
  ('twin-2-fabfilter', 'Twin 2', 'FabFilter', true),
  ('vca-65-arturia', 'VCA-65', 'Arturia', true),
  ('volcano-3-fabfilter', 'Volcano 3', 'FabFilter', true),
  ('warp-baby-audio', 'Warp', 'Baby Audio', true)
on conflict (plugin_id) do update
set name = excluded.name,
    developer = excluded.developer,
    active = true,
    updated_at = now();

create table if not exists public.monthly_votes (
  user_id uuid not null references auth.users(id) on delete cascade,
  voting_period date not null,
  plugin_id text not null,
  created_at timestamptz not null default now(),

  primary key (user_id, voting_period, plugin_id),

  constraint monthly_votes_period_is_month_start
    check (voting_period = date_trunc('month', voting_period)::date),

  constraint monthly_votes_plugin_id_length
    check (char_length(btrim(plugin_id)) between 1 and 180)
);

create index if not exists monthly_votes_period_plugin_idx
  on public.monthly_votes (voting_period, plugin_id);

create index if not exists monthly_votes_user_period_idx
  on public.monthly_votes (user_id, voting_period);

alter table public.monthly_votes enable row level security;

-- The browser never receives raw voting rows. All access goes through the
-- aggregate/user-scoped RPCs below so voter identities remain private.
revoke all on public.monthly_votes from anon, authenticated;

-- ------------------------------------------------------------
-- Voting status
-- Voting is open from the 1st through the 25th (inclusive).
-- ------------------------------------------------------------
create or replace function public.get_monthly_voting_status()
returns table (
  voting_period date,
  opens_on date,
  closes_on date,
  results_from date,
  is_open boolean,
  max_votes integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    date_trunc('month', (now() at time zone 'America/Santiago'))::date as voting_period,
    date_trunc('month', (now() at time zone 'America/Santiago'))::date as opens_on,
    (date_trunc('month', (now() at time zone 'America/Santiago'))::date + 24) as closes_on,
    (date_trunc('month', (now() at time zone 'America/Santiago'))::date + 25) as results_from,
    (now() at time zone 'America/Santiago')::date <= (date_trunc('month', (now() at time zone 'America/Santiago'))::date + 24) as is_open,
    3 as max_votes;
$$;

revoke all on function public.get_monthly_voting_status() from public;
grant execute on function public.get_monthly_voting_status() to anon, authenticated;

-- ------------------------------------------------------------
-- Return only the current signed-in user's selections.
-- ------------------------------------------------------------
create or replace function public.get_my_monthly_votes()
returns table (plugin_id text)
language sql
stable
security definer
set search_path = ''
as $$
  select mv.plugin_id
  from public.monthly_votes mv
  where mv.user_id = auth.uid()
    and mv.voting_period = date_trunc('month', (now() at time zone 'America/Santiago'))::date
  order by mv.created_at, mv.plugin_id;
$$;

revoke all on function public.get_my_monthly_votes() from public;
grant execute on function public.get_my_monthly_votes() to authenticated;

-- ------------------------------------------------------------
-- Atomically replace the user's current Top-3 ballot.
-- * accepts 0-3 unique plugin IDs
-- * only works during the active voting window
-- * direct table DML remains unavailable to browser clients
-- ------------------------------------------------------------
create or replace function public.set_monthly_votes(p_plugin_ids text[])
returns table (plugin_id text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  local_today date := (now() at time zone 'America/Santiago')::date;
  current_period date := date_trunc('month', local_today)::date;
  cleaned_ids text[];
begin
  if current_user_id is null then
    raise exception 'Authentication required';
  end if;

  if local_today > current_period + 24 then
    raise exception 'Voting is closed for this month';
  end if;

  if exists (
    select 1
    from unnest(coalesce(p_plugin_ids, '{}'::text[])) as item(value)
    where value is null
       or char_length(btrim(value)) < 1
       or char_length(btrim(value)) > 180
  ) then
    raise exception 'Invalid plugin selection';
  end if;

  select coalesce(
           array_agg(deduped.plugin_id order by deduped.first_ord),
           '{}'::text[]
         )
    into cleaned_ids
  from (
    select btrim(item.value) as plugin_id,
           min(item.ord) as first_ord
    from unnest(coalesce(p_plugin_ids, '{}'::text[]))
         with ordinality as item(value, ord)
    group by btrim(item.value)
  ) as deduped;

  if coalesce(array_length(cleaned_ids, 1), 0) > 3 then
    raise exception 'You can select up to 3 plugins';
  end if;

  if exists (
    select 1
    from unnest(cleaned_ids) as selected(selected_plugin_id)
    left join public.monthly_vote_candidates as candidate
      on candidate.plugin_id = selected.selected_plugin_id
     and candidate.active = true
    where candidate.plugin_id is null
  ) then
    raise exception 'One or more plugins are not eligible for this ballot';
  end if;

  delete from public.monthly_votes as mv
  where mv.user_id = current_user_id
    and mv.voting_period = current_period;

  insert into public.monthly_votes (user_id, voting_period, plugin_id)
  select current_user_id, current_period, selected.selected_plugin_id
  from unnest(cleaned_ids) as selected(selected_plugin_id);

  return query
    select mv.plugin_id
    from public.monthly_votes as mv
    where mv.user_id = current_user_id
      and mv.voting_period = current_period
    order by mv.created_at, mv.plugin_id;
end;
$$;

revoke all on function public.set_monthly_votes(text[]) from public;
grant execute on function public.set_monthly_votes(text[]) to authenticated;

-- ------------------------------------------------------------
-- Public aggregate Top 3. No user IDs are exposed.
-- p_period may be any date inside the requested month.
-- ------------------------------------------------------------
create or replace function public.get_monthly_top_plugins(p_period date default null)
returns table (
  voting_period date,
  "position" smallint,
  plugin_id text,
  vote_count bigint,
  is_tied boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with requested as (
    select date_trunc('month', coalesce(p_period, (now() at time zone 'America/Santiago')::date))::date as period
  ),
  counts as (
    select mv.voting_period,
           mv.plugin_id,
           count(*)::bigint as vote_count
    from public.monthly_votes mv
    join requested r on r.period = mv.voting_period
    where r.period <= date_trunc('month', (now() at time zone 'America/Santiago'))::date
    group by mv.voting_period, mv.plugin_id
  ),
  ranked as (
    select c.*,
           row_number() over (
             order by c.vote_count desc, c.plugin_id asc
           ) as row_position,
           count(*) over (partition by c.vote_count) > 1 as tied
    from counts c
  )
  select r.voting_period,
         r.row_position::smallint,
         r.plugin_id,
         r.vote_count,
         r.tied
  from ranked r
  where r.row_position <= 3
  order by r.row_position;
$$;

revoke all on function public.get_monthly_top_plugins(date) from public;
grant execute on function public.get_monthly_top_plugins(date) to anon, authenticated;

-- ------------------------------------------------------------
-- Closed-month archive. Since users can only mutate the current month while
-- it is open, previous months are permanently frozen.
-- ------------------------------------------------------------
create or replace function public.get_monthly_top3_archive(p_months integer default 6)
returns table (
  voting_period date,
  "position" smallint,
  plugin_id text,
  vote_count bigint,
  is_tied boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with periods as (
    select distinct mv.voting_period
    from public.monthly_votes mv
    where mv.voting_period < date_trunc('month', (now() at time zone 'America/Santiago'))::date
    order by mv.voting_period desc
    limit greatest(1, least(coalesce(p_months, 6), 24))
  ),
  counts as (
    select mv.voting_period,
           mv.plugin_id,
           count(*)::bigint as vote_count
    from public.monthly_votes mv
    join periods p on p.voting_period = mv.voting_period
    group by mv.voting_period, mv.plugin_id
  ),
  ranked as (
    select c.*,
           row_number() over (
             partition by c.voting_period
             order by c.vote_count desc, c.plugin_id asc
           ) as row_position,
           count(*) over (
             partition by c.voting_period, c.vote_count
           ) > 1 as tied
    from counts c
  )
  select r.voting_period,
         r.row_position::smallint,
         r.plugin_id,
         r.vote_count,
         r.tied
  from ranked r
  where r.row_position <= 3
  order by r.voting_period desc, r.row_position;
$$;

revoke all on function public.get_monthly_top3_archive(integer) from public;
grant execute on function public.get_monthly_top3_archive(integer) to anon, authenticated;

-- ------------------------------------------------------------
-- Permanent awards for one plugin (closed months only).
-- ------------------------------------------------------------
create or replace function public.get_plugin_monthly_awards(p_plugin_id text)
returns table (
  voting_period date,
  "position" smallint,
  vote_count bigint,
  is_tied boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  with counts as (
    select mv.voting_period,
           mv.plugin_id,
           count(*)::bigint as vote_count
    from public.monthly_votes mv
    where mv.voting_period < date_trunc('month', (now() at time zone 'America/Santiago'))::date
    group by mv.voting_period, mv.plugin_id
  ),
  ranked as (
    select c.*,
           row_number() over (
             partition by c.voting_period
             order by c.vote_count desc, c.plugin_id asc
           ) as row_position,
           count(*) over (
             partition by c.voting_period, c.vote_count
           ) > 1 as tied
    from counts c
  )
  select r.voting_period,
         r.row_position::smallint,
         r.vote_count,
         r.tied
  from ranked r
  where r.row_position <= 3
    and r.plugin_id = btrim(p_plugin_id)
  order by r.voting_period desc;
$$;

revoke all on function public.get_plugin_monthly_awards(text) from public;
grant execute on function public.get_plugin_monthly_awards(text) to anon, authenticated;
