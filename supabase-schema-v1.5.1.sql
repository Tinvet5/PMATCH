-- ============================================================
-- PLUGIN MATCH v1.5.1
-- CLOUD PERSONAL LIBRARY
-- Run this AFTER supabase-schema-v1.5.0.sql
-- ============================================================

create table if not exists public.saved_plugins (
  user_id uuid not null references auth.users(id) on delete cascade,
  plugin_id text not null,
  saved_at timestamptz not null default now(),
  primary key (user_id, plugin_id)
);

create index if not exists saved_plugins_user_saved_at_idx
  on public.saved_plugins (user_id, saved_at desc);

alter table public.saved_plugins enable row level security;

grant select, insert, update, delete on public.saved_plugins to authenticated;
revoke all on public.saved_plugins from anon;

drop policy if exists "Users can read their own saved plugins" on public.saved_plugins;
create policy "Users can read their own saved plugins"
  on public.saved_plugins
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own saved plugins" on public.saved_plugins;
create policy "Users can insert their own saved plugins"
  on public.saved_plugins
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own saved plugins" on public.saved_plugins;
create policy "Users can update their own saved plugins"
  on public.saved_plugins
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own saved plugins" on public.saved_plugins;
create policy "Users can delete their own saved plugins"
  on public.saved_plugins
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);


create table if not exists public.recently_viewed (
  user_id uuid not null references auth.users(id) on delete cascade,
  plugin_id text not null,
  viewed_at timestamptz not null default now(),
  primary key (user_id, plugin_id)
);

create index if not exists recently_viewed_user_viewed_at_idx
  on public.recently_viewed (user_id, viewed_at desc);

alter table public.recently_viewed enable row level security;

grant select, insert, update, delete on public.recently_viewed to authenticated;
revoke all on public.recently_viewed from anon;

drop policy if exists "Users can read their own recently viewed" on public.recently_viewed;
create policy "Users can read their own recently viewed"
  on public.recently_viewed
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can insert their own recently viewed" on public.recently_viewed;
create policy "Users can insert their own recently viewed"
  on public.recently_viewed
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own recently viewed" on public.recently_viewed;
create policy "Users can update their own recently viewed"
  on public.recently_viewed
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own recently viewed" on public.recently_viewed;
create policy "Users can delete their own recently viewed"
  on public.recently_viewed
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
