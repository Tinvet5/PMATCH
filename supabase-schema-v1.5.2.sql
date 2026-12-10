-- ============================================================
-- PLUGIN MATCH v1.5.2
-- COMMUNITY COMMENTS + REACTIONS + REPORTS
-- Run this AFTER supabase-schema-v1.5.0.sql and v1.5.1.sql
-- ============================================================

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plugin_id text not null,
  body text not null,
  category text not null default 'general',
  status text not null default 'visible',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint comments_plugin_id_length
    check (char_length(plugin_id) between 1 and 160),
  constraint comments_body_length
    check (char_length(trim(body)) between 2 and 1200),
  constraint comments_category_allowed
    check (category in ('general', 'tecnica', 'caso_uso', 'compatibilidad')),
  constraint comments_status_allowed
    check (status in ('visible', 'hidden', 'removed', 'pending'))
);

create index if not exists comments_plugin_created_idx
  on public.comments (plugin_id, created_at desc);
create index if not exists comments_user_created_idx
  on public.comments (user_id, created_at desc);
create index if not exists comments_status_idx
  on public.comments (status);

alter table public.comments enable row level security;

revoke all on public.comments from anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (user_id, plugin_id, body, category) on public.comments to authenticated;
grant update (body, category) on public.comments to authenticated;
grant delete on public.comments to authenticated;

drop policy if exists "Visible comments are publicly readable" on public.comments;
create policy "Visible comments are publicly readable"
  on public.comments
  for select
  to anon, authenticated
  using (status = 'visible');

drop policy if exists "Users can read their own comments" on public.comments;
create policy "Users can read their own comments"
  on public.comments
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own comments" on public.comments;
create policy "Users can create their own comments"
  on public.comments
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can edit their own visible comments" on public.comments;
create policy "Users can edit their own visible comments"
  on public.comments
  for update
  to authenticated
  using ((select auth.uid()) = user_id and status = 'visible')
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own comments" on public.comments;
create policy "Users can delete their own comments"
  on public.comments
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.update_comment_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists update_comments_timestamp on public.comments;
create trigger update_comments_timestamp
before update on public.comments
for each row
execute function public.update_comment_timestamp();


-- ------------------------------------------------------------
-- One "ÚTIL" reaction per account per comment
-- ------------------------------------------------------------
create table if not exists public.comment_reactions (
  user_id uuid not null references public.profiles(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, comment_id)
);

create index if not exists comment_reactions_comment_idx
  on public.comment_reactions (comment_id);

alter table public.comment_reactions enable row level security;

revoke all on public.comment_reactions from anon, authenticated;
grant select on public.comment_reactions to authenticated;
grant insert (user_id, comment_id) on public.comment_reactions to authenticated;
grant delete on public.comment_reactions to authenticated;

drop policy if exists "Users can read their own reactions" on public.comment_reactions;
create policy "Users can read their own reactions"
  on public.comment_reactions
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can add their own reactions" on public.comment_reactions;
create policy "Users can add their own reactions"
  on public.comment_reactions
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.comments c
      where c.id = comment_id
        and c.status = 'visible'
        and c.user_id <> (select auth.uid())
    )
  );

drop policy if exists "Users can remove their own reactions" on public.comment_reactions;
create policy "Users can remove their own reactions"
  on public.comment_reactions
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Public, privacy-preserving aggregate for reaction counts.
-- Raw reaction ownership remains private to each authenticated user.
create or replace function public.get_comment_reaction_counts(target_plugin_id text)
returns table(comment_id uuid, reaction_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select r.comment_id, count(*)::bigint
  from public.comment_reactions r
  join public.comments c on c.id = r.comment_id
  where c.plugin_id = target_plugin_id
    and c.status = 'visible'
  group by r.comment_id;
$$;

revoke all on function public.get_comment_reaction_counts(text) from public;
grant execute on function public.get_comment_reaction_counts(text) to anon, authenticated;


-- ------------------------------------------------------------
-- Comment reports (moderation-ready)
-- ------------------------------------------------------------
create table if not exists public.comment_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  comment_id uuid not null references public.comments(id) on delete cascade,
  reason text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),

  constraint comment_reports_reason_allowed
    check (reason in ('spam', 'inapropiado', 'ofensivo', 'desinformacion', 'otro')),
  constraint comment_reports_status_allowed
    check (status in ('pending', 'reviewed', 'dismissed', 'actioned')),
  constraint comment_reports_one_per_user unique (reporter_id, comment_id)
);

create index if not exists comment_reports_status_created_idx
  on public.comment_reports (status, created_at asc);
create index if not exists comment_reports_comment_idx
  on public.comment_reports (comment_id);

alter table public.comment_reports enable row level security;

revoke all on public.comment_reports from anon, authenticated;
grant select on public.comment_reports to authenticated;
grant insert (reporter_id, comment_id, reason) on public.comment_reports to authenticated;

drop policy if exists "Users can read their own reports" on public.comment_reports;
create policy "Users can read their own reports"
  on public.comment_reports
  for select
  to authenticated
  using ((select auth.uid()) = reporter_id);

drop policy if exists "Users can report visible comments" on public.comment_reports;
create policy "Users can report visible comments"
  on public.comment_reports
  for insert
  to authenticated
  with check (
    (select auth.uid()) = reporter_id
    and exists (
      select 1
      from public.comments c
      where c.id = comment_id
        and c.status = 'visible'
        and c.user_id <> (select auth.uid())
    )
  );
