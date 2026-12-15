-- ============================================================
-- PLUGIN MATCH v1.7.1
-- PLUGIN × ARTICLE INTEGRATION
-- Run this AFTER supabase-schema-v1.7.0.sql.
-- ============================================================

create schema if not exists private;

-- ------------------------------------------------------------
-- Published article ↔ plugin relationships
-- Relationships are rebuilt from the immutable published snapshot.
-- Draft-only associations never leak to public module pages.
-- ------------------------------------------------------------
create table if not exists public.article_plugins (
  article_id uuid not null references public.articles(id) on delete cascade,
  plugin_id text not null,
  relationship_type text not null,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  primary key (article_id, plugin_id, relationship_type),
  constraint article_plugins_plugin_id_not_blank check (char_length(trim(plugin_id)) > 0),
  constraint article_plugins_relationship_allowed check (relationship_type in ('inline','related')),
  constraint article_plugins_position_nonnegative check (position >= 0)
);

create index if not exists article_plugins_plugin_idx
  on public.article_plugins (plugin_id, relationship_type, position);
create index if not exists article_plugins_article_idx
  on public.article_plugins (article_id, position);

alter table public.article_plugins enable row level security;
revoke all on public.article_plugins from anon, authenticated;

-- Internal synchronizer. The article JSON remains the editorial source of truth;
-- this table is a public-discovery index for reverse relationships.
create or replace function private.sync_article_plugin_links(
  p_article_id uuid,
  p_snapshot jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.article_plugins as ap
  where ap.article_id = p_article_id;

  -- Footer / related plugin relationships.
  if jsonb_typeof(p_snapshot->'relatedPlugins') = 'array' then
    insert into public.article_plugins(article_id, plugin_id, relationship_type, position)
    select p_article_id, source.plugin_id, 'related', min(source.position)
    from (
      select
        trim(item.value #>> '{}') as plugin_id,
        greatest(item.ordinality::integer - 1, 0) as position
      from jsonb_array_elements(p_snapshot->'relatedPlugins') with ordinality as item(value, ordinality)
      where jsonb_typeof(item.value) = 'string'
        and char_length(trim(item.value #>> '{}')) > 0
    ) as source
    group by source.plugin_id
    on conflict (article_id, plugin_id, relationship_type)
    do update set position = excluded.position;
  end if;

  -- Inline plugin blocks inside the article body.
  if jsonb_typeof(p_snapshot->'blocks') = 'array' then
    insert into public.article_plugins(article_id, plugin_id, relationship_type, position)
    select p_article_id, source.plugin_id, 'inline', min(source.position)
    from (
      select
        trim(block.value->>'pluginId') as plugin_id,
        greatest(block.ordinality::integer - 1, 0) as position
      from jsonb_array_elements(p_snapshot->'blocks') with ordinality as block(value, ordinality)
      where block.value->>'type' = 'plugin'
        and char_length(trim(coalesce(block.value->>'pluginId',''))) > 0
    ) as source
    group by source.plugin_id
    on conflict (article_id, plugin_id, relationship_type)
    do update set position = excluded.position;
  end if;
end;
$$;

revoke all on function private.sync_article_plugin_links(uuid,jsonb) from public;

-- ------------------------------------------------------------
-- Public reverse lookup used by plugin module pages.
-- One article is returned once even when the plugin is both inline and related.
-- Inline takes precedence as the displayed relationship type.
-- ------------------------------------------------------------
create or replace function public.get_published_articles_for_plugin(target_plugin_id text)
returns table(
  article_id uuid,
  slug text,
  content jsonb,
  published_at timestamptz,
  relationship_type text
)
language sql
stable
security definer
set search_path = ''
as $$
  with ranked as (
    select
      a.id as article_id,
      a.slug,
      a.published_content as content,
      a.published_at,
      ap.relationship_type,
      row_number() over (
        partition by a.id
        order by case ap.relationship_type when 'inline' then 0 else 1 end,
                 ap.position asc
      ) as relation_rank
    from public.article_plugins as ap
    join public.articles as a on a.id = ap.article_id
    where lower(trim(ap.plugin_id)) = lower(trim(target_plugin_id))
      and a.status = 'published'
      and a.published_content is not null
  )
  select r.article_id, r.slug, r.content, r.published_at, r.relationship_type
  from ranked as r
  where r.relation_rank = 1
  order by r.published_at desc nulls last;
$$;

revoke all on function public.get_published_articles_for_plugin(text) from public;
grant execute on function public.get_published_articles_for_plugin(text) to anon, authenticated;

-- ------------------------------------------------------------
-- Publish: same v1.7.0 behavior + relationship index sync.
-- ------------------------------------------------------------
create or replace function public.studio_publish_article(p_article_id uuid)
returns table(
  article_id uuid,
  slug text,
  status text,
  version_number integer,
  published_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  next_version integer;
  snapshot jsonb;
begin
  if current_user_id is null or not public.is_studio_admin() then
    raise exception 'Studio admin required';
  end if;

  select a.version_number + 1, a.draft_content
    into next_version, snapshot
  from public.articles as a
  where a.id = p_article_id
  for update;

  if snapshot is null then
    raise exception 'Article draft not found';
  end if;
  if coalesce(trim(snapshot->>'title'), '') = '' then
    raise exception 'Article title required';
  end if;
  if jsonb_typeof(snapshot->'blocks') <> 'array' then
    raise exception 'Article body blocks required';
  end if;

  update public.articles as a
  set published_content = snapshot,
      status = 'published',
      version_number = next_version,
      published_by = current_user_id,
      published_at = now(),
      updated_by = current_user_id
  where a.id = p_article_id;

  insert into public.article_versions (
    article_id, version_number, content, published_by, published_at
  ) values (
    p_article_id, next_version, snapshot, current_user_id, now()
  );

  perform private.sync_article_plugin_links(p_article_id, snapshot);

  return query
  select a.id, a.slug, a.status, a.version_number, a.published_at
  from public.articles as a
  where a.id = p_article_id;
end;
$$;

revoke all on function public.studio_publish_article(uuid) from public, anon;
grant execute on function public.studio_publish_article(uuid) to authenticated;

-- ------------------------------------------------------------
-- Restore: republishing an older version also restores its link index.
-- ------------------------------------------------------------
create or replace function public.studio_restore_article_version(
  p_article_id uuid,
  p_version_number integer,
  p_republish boolean default false
)
returns table(article_id uuid, status text, version_number integer, updated_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  restored jsonb;
  next_version integer;
begin
  if auth.uid() is null or not public.is_studio_admin() then
    raise exception 'Studio admin required';
  end if;

  select v.content into restored
  from public.article_versions as v
  where v.article_id = p_article_id
    and v.version_number = p_version_number;

  if restored is null then
    raise exception 'Article version not found';
  end if;

  update public.articles as a
  set draft_content = restored,
      updated_by = auth.uid()
  where a.id = p_article_id;

  if p_republish then
    select a.version_number + 1 into next_version
    from public.articles as a
    where a.id = p_article_id
    for update;

    update public.articles as a
    set published_content = restored,
        status = 'published',
        version_number = next_version,
        published_by = auth.uid(),
        published_at = now(),
        updated_by = auth.uid()
    where a.id = p_article_id;

    insert into public.article_versions(article_id, version_number, content, published_by, published_at)
    values (p_article_id, next_version, restored, auth.uid(), now());

    perform private.sync_article_plugin_links(p_article_id, restored);
  end if;

  return query
  select a.id, a.status, a.version_number, a.updated_at
  from public.articles as a
  where a.id = p_article_id;
end;
$$;

revoke all on function public.studio_restore_article_version(uuid,integer,boolean) from public, anon;
grant execute on function public.studio_restore_article_version(uuid,integer,boolean) to authenticated;

-- ------------------------------------------------------------
-- Backfill relationships for articles already published before v1.7.1.
-- Safe to rerun: sync deletes/rebuilds each published article's index.
-- ------------------------------------------------------------
do $$
declare
  row_record record;
begin
  for row_record in
    select a.id, a.published_content
    from public.articles as a
    where a.status = 'published'
      and a.published_content is not null
  loop
    perform private.sync_article_plugin_links(row_record.id, row_record.published_content);
  end loop;
end;
$$;
