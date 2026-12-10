-- ============================================================
-- PLUGIN MATCH v1.5.2.1
-- THREADED REPLIES
-- Run this AFTER supabase-schema-v1.5.2.sql
-- ============================================================

-- One-level thread parent. The frontend always points replies to a root comment.
alter table public.comments
  add column if not exists parent_comment_id uuid
    references public.comments(id) on delete cascade;

-- Which participant a reply is addressing. This does not create another
-- nesting level; it is only used to render @username context inside the thread.
alter table public.comments
  add column if not exists reply_to_user_id uuid
    references public.profiles(id) on delete set null;

-- Soft deletion keeps a root placeholder when other users already replied.
alter table public.comments
  add column if not exists is_deleted boolean not null default false;

create index if not exists comments_parent_created_idx
  on public.comments (parent_comment_id, created_at asc);

create index if not exists comments_reply_to_user_idx
  on public.comments (reply_to_user_id);

-- Allow authenticated clients to supply thread linkage during insert.
grant insert (user_id, plugin_id, body, category, parent_comment_id, reply_to_user_id)
  on public.comments to authenticated;

-- Rebuild insert policy with one-level-thread validation.
drop policy if exists "Users can create their own comments" on public.comments;
create policy "Users can create their own comments"
  on public.comments
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and (
      parent_comment_id is null
      or exists (
        select 1
        from public.comments parent
        where parent.id = parent_comment_id
          and parent.plugin_id = plugin_id
          and parent.parent_comment_id is null
          and parent.status = 'visible'
      )
    )
    and (
      reply_to_user_id is null
      or exists (
        select 1
        from public.comments target
        where target.user_id = reply_to_user_id
          and target.plugin_id = plugin_id
          and target.status = 'visible'
          and target.is_deleted = false
          and (
            target.id = parent_comment_id
            or target.parent_comment_id = parent_comment_id
          )
      )
    )
  );

-- Deleted placeholders cannot receive reactions.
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
        and c.is_deleted = false
        and c.user_id <> (select auth.uid())
    )
  );

-- Deleted placeholders cannot be reported.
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
        and c.is_deleted = false
        and c.user_id <> (select auth.uid())
    )
  );

-- Keep reaction totals public while excluding deleted placeholders.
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
    and c.is_deleted = false
  group by r.comment_id;
$$;

revoke all on function public.get_comment_reaction_counts(text) from public;
grant execute on function public.get_comment_reaction_counts(text) to anon, authenticated;

-- Disable direct client-side comment deletion. All author deletion now goes
-- through remove_community_comment(), which preserves other members' replies.
revoke delete on public.comments from authenticated;

-- Safe author deletion:
--   * a root with replies becomes a neutral placeholder;
--   * a root without replies is deleted normally;
--   * a reply is deleted normally (replies never have child replies).
create or replace function public.remove_community_comment(target_comment_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
  target_parent_id uuid;
  target_deleted boolean;
  reply_count integer;
begin
  select c.user_id, c.parent_comment_id, c.is_deleted
    into target_user_id, target_parent_id, target_deleted
  from public.comments c
  where c.id = target_comment_id;

  if target_user_id is null then
    raise exception 'Comment not found';
  end if;

  if target_user_id <> auth.uid() then
    raise exception 'Not allowed';
  end if;

  if target_deleted then
    return 'preserved';
  end if;

  if target_parent_id is null then
    select count(*)
      into reply_count
    from public.comments c
    where c.parent_comment_id = target_comment_id
      and c.status = 'visible';

    if reply_count > 0 then
      delete from public.comment_reactions where comment_id = target_comment_id;
      delete from public.comment_reports where comment_id = target_comment_id;

      update public.comments
      set body = 'Comentario eliminado por su autor.',
          category = 'general',
          is_deleted = true,
          updated_at = now()
      where id = target_comment_id;

      return 'preserved';
    end if;
  end if;

  delete from public.comments where id = target_comment_id;
  return 'deleted';
end;
$$;

revoke all on function public.remove_community_comment(uuid) from public;
grant execute on function public.remove_community_comment(uuid) to authenticated;

-- ============================================================
-- v1.5.2.1 HOTFIX — RLS REPLY VALIDATION WITHOUT RECURSION
-- Included in the v1.5.3 package for clean/fresh installations.
-- ============================================================
create schema if not exists private;

create or replace function private.is_valid_comment_thread_link(
  p_parent_comment_id uuid,
  p_reply_to_user_id uuid,
  p_plugin_id text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    case
      when p_parent_comment_id is null then
        p_reply_to_user_id is null
      else
        exists (
          select 1
          from public.comments parent
          where parent.id = p_parent_comment_id
            and parent.plugin_id = p_plugin_id
            and parent.parent_comment_id is null
            and parent.status = 'visible'
            and parent.is_deleted = false
        )
        and (
          p_reply_to_user_id is null
          or exists (
            select 1
            from public.comments target
            where target.user_id = p_reply_to_user_id
              and target.plugin_id = p_plugin_id
              and target.status = 'visible'
              and target.is_deleted = false
              and (
                target.id = p_parent_comment_id
                or target.parent_comment_id = p_parent_comment_id
              )
          )
        )
    end;
$$;

grant usage on schema private to authenticated;
revoke all on function private.is_valid_comment_thread_link(uuid, uuid, text) from public;
grant execute on function private.is_valid_comment_thread_link(uuid, uuid, text) to authenticated;

drop policy if exists "Users can create their own comments" on public.comments;
create policy "Users can create their own comments"
  on public.comments
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and private.is_valid_comment_thread_link(
      parent_comment_id,
      reply_to_user_id,
      plugin_id
    )
  );
