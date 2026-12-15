-- ============================================================
-- PLUGIN MATCH v1.8.1 — UNIFIED STUDIO + MODERATION
-- Incremental migration for v1.8.0+ projects.
--
-- Adds:
--   * Admin moderation metadata for plugin + article comments
--   * Unified moderation feed RPC
--   * Admin comment moderation RPC
--   * Studio dashboard statistics RPC
--
-- IMPORTANT:
-- Run this AFTER the corrected v1.8.0 Stack migration.
-- ============================================================

alter table public.comments
  add column if not exists deleted_by_admin boolean not null default false,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid;

alter table public.article_comments
  add column if not exists deleted_by_admin boolean not null default false,
  add column if not exists moderated_at timestamptz,
  add column if not exists moderated_by uuid;

create index if not exists comments_moderation_idx
  on public.comments (deleted_by_admin, moderated_at desc nulls last);
create index if not exists article_comments_moderation_idx
  on public.article_comments (deleted_by_admin, moderated_at desc nulls last);

create or replace function public.studio_get_moderation_feed(p_limit integer default 250)
returns table (
  source_kind text,
  comment_id uuid,
  parent_comment_id uuid,
  content_ref text,
  content_label text,
  body text,
  category text,
  comment_status text,
  is_deleted boolean,
  deleted_by_admin boolean,
  username text,
  display_name text,
  created_at timestamptz,
  updated_at timestamptz,
  report_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_studio_admin() then
    raise exception 'Studio admin required';
  end if;

  return query
  with plugin_rows as (
    select
      'plugin'::text as source_kind,
      c.id as comment_id,
      c.parent_comment_id,
      c.plugin_id::text as content_ref,
      coalesce(
        nullif(pm.published_content->>'name',''),
        nullif(pm.draft_content->>'name',''),
        c.plugin_id::text
      )::text as content_label,
      c.body,
      c.category,
      c.status as comment_status,
      c.is_deleted,
      coalesce(c.deleted_by_admin,false) as deleted_by_admin,
      p.username,
      p.display_name,
      c.created_at,
      c.updated_at,
      (select count(*)::bigint from public.comment_reports r where r.comment_id = c.id and r.status = 'pending') as report_count
    from public.comments c
    left join public.profiles p on p.id = c.user_id
    left join public.plugin_modules pm on pm.plugin_id = c.plugin_id
  ),
  article_rows as (
    select
      'article'::text as source_kind,
      c.id as comment_id,
      c.parent_comment_id,
      a.slug::text as content_ref,
      coalesce(
        nullif(a.published_content->>'title',''),
        nullif(a.draft_content->>'title',''),
        a.slug::text,
        c.article_id::text
      )::text as content_label,
      c.body,
      c.category,
      c.status as comment_status,
      c.is_deleted,
      coalesce(c.deleted_by_admin,false) as deleted_by_admin,
      p.username,
      p.display_name,
      c.created_at,
      c.updated_at,
      (select count(*)::bigint from public.article_comment_reports r where r.comment_id = c.id and r.status = 'pending') as report_count
    from public.article_comments c
    join public.articles a on a.id = c.article_id
    left join public.profiles p on p.id = c.user_id
  )
  select * from (
    select * from plugin_rows
    union all
    select * from article_rows
  ) all_rows
  order by report_count desc, created_at desc
  limit greatest(1, least(coalesce(p_limit,250), 1000));
end;
$$;

revoke all on function public.studio_get_moderation_feed(integer) from public, anon;
grant execute on function public.studio_get_moderation_feed(integer) to authenticated;

create or replace function public.studio_moderate_comment(
  p_source_kind text,
  p_comment_id uuid,
  p_action text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  action_name text := lower(trim(coalesce(p_action,'')));
  kind_name text := lower(trim(coalesce(p_source_kind,'')));
  affected integer := 0;
begin
  if auth.uid() is null or not public.is_studio_admin() then
    raise exception 'Studio admin required';
  end if;

  if kind_name not in ('plugin','article') then
    raise exception 'Unsupported comment source';
  end if;
  if action_name not in ('delete','restore') then
    raise exception 'Unsupported moderation action';
  end if;

  if kind_name = 'plugin' then
    if action_name = 'delete' then
      update public.comments
      set is_deleted = true,
          deleted_by_admin = true,
          moderated_at = now(),
          moderated_by = auth.uid(),
          updated_at = now()
      where id = p_comment_id;
      get diagnostics affected = row_count;
      update public.comment_reports set status = 'actioned' where comment_id = p_comment_id and status = 'pending';
    else
      update public.comments
      set is_deleted = false,
          deleted_by_admin = false,
          moderated_at = now(),
          moderated_by = auth.uid(),
          status = 'visible',
          updated_at = now()
      where id = p_comment_id;
      get diagnostics affected = row_count;
    end if;
  else
    if action_name = 'delete' then
      update public.article_comments
      set is_deleted = true,
          deleted_by_admin = true,
          moderated_at = now(),
          moderated_by = auth.uid(),
          updated_at = now()
      where id = p_comment_id;
      get diagnostics affected = row_count;
      update public.article_comment_reports set status = 'actioned' where comment_id = p_comment_id and status = 'pending';
    else
      update public.article_comments
      set is_deleted = false,
          deleted_by_admin = false,
          moderated_at = now(),
          moderated_by = auth.uid(),
          status = 'visible',
          updated_at = now()
      where id = p_comment_id;
      get diagnostics affected = row_count;
    end if;
  end if;

  if affected = 0 then
    raise exception 'Comment not found';
  end if;
  return action_name;
end;
$$;

revoke all on function public.studio_moderate_comment(text,uuid,text) from public, anon;
grant execute on function public.studio_moderate_comment(text,uuid,text) to authenticated;

create or replace function public.studio_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if auth.uid() is null or not public.is_studio_admin() then
    raise exception 'Studio admin required';
  end if;

  select jsonb_build_object(
    'plugins_published', (select count(*) from public.plugin_modules where status='published'),
    'plugin_drafts', (select count(*) from public.plugin_modules where status='draft'),
    'articles_published', (select count(*) from public.articles where status='published'),
    'article_drafts', (select count(*) from public.articles where status='draft'),
    'stacks_published', (select count(*) from public.stacks where status='published'),
    'stack_drafts', (select count(*) from public.stacks where status='draft'),
    'plugin_comments', (select count(*) from public.comments where is_deleted=false and status='visible'),
    'article_comments', (select count(*) from public.article_comments where is_deleted=false and status='visible'),
    'pending_reports', (
      (select count(*) from public.comment_reports where status='pending') +
      (select count(*) from public.article_comment_reports where status='pending')
    ),
    'moderated_comments', (
      (select count(*) from public.comments where deleted_by_admin=true) +
      (select count(*) from public.article_comments where deleted_by_admin=true)
    )
  ) into result;

  return result;
end;
$$;

revoke all on function public.studio_dashboard_stats() from public, anon;
grant execute on function public.studio_dashboard_stats() to authenticated;
