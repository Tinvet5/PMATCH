-- ============================================================
-- PLUGIN MATCH v1.5.2.1 HOTFIX
-- Fix: infinite recursion in comments INSERT RLS policy
-- Run once AFTER supabase-schema-v1.5.2.1.sql
-- ============================================================

-- Keep SECURITY DEFINER helpers outside exposed API schemas.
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
      -- Top-level comment: no parent, no reply target.
      when p_parent_comment_id is null then
        p_reply_to_user_id is null

      -- Reply: parent must be a visible root comment in the same plugin.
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

-- The helper is not exposed through the Data API, but authenticated users
-- need permission for the RLS policy to evaluate it.
grant usage on schema private to authenticated;
revoke all on function private.is_valid_comment_thread_link(uuid, uuid, text) from public;
grant execute on function private.is_valid_comment_thread_link(uuid, uuid, text) to authenticated;

-- Replace the self-referencing policy with the non-recursive helper.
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
