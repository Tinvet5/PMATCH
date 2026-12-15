-- ============================================================
-- PLUGIN MATCH v1.8.0
-- STACKS / SIGNAL CHAINS
-- Run this AFTER supabase-schema-v1.7.1.sql.
-- ============================================================

create schema if not exists private;

-- ------------------------------------------------------------
-- Stack records: private draft + frozen public snapshot
-- ------------------------------------------------------------
create table if not exists public.stacks (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  source_stack_id uuid references public.stacks(id) on delete set null,
  status text not null default 'draft',
  is_editorial boolean not null default false,
  draft_content jsonb not null default '{}'::jsonb,
  published_content jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz,
  constraint stacks_slug_length check (char_length(slug) between 2 and 180),
  constraint stacks_slug_format check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  constraint stacks_status_allowed check (status in ('draft','published','unpublished'))
);

create index if not exists stacks_published_idx on public.stacks(status, is_editorial desc, published_at desc);
create index if not exists stacks_owner_idx on public.stacks(owner_id, updated_at desc);
create index if not exists stacks_source_idx on public.stacks(source_stack_id);

alter table public.stacks enable row level security;
revoke all on public.stacks from anon, authenticated;

create or replace function public.update_stack_timestamp()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;

drop trigger if exists update_stacks_timestamp on public.stacks;
create trigger update_stacks_timestamp before update on public.stacks
for each row execute function public.update_stack_timestamp();

-- Published-item index. Draft items never enter this table.
create table if not exists public.stack_items (
  stack_id uuid not null references public.stacks(id) on delete cascade,
  plugin_id text not null,
  position integer not null default 0,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (stack_id, position),
  constraint stack_items_plugin_not_blank check (char_length(trim(plugin_id)) > 0),
  constraint stack_items_position_nonnegative check (position >= 0),
  constraint stack_items_note_length check (char_length(note) <= 1200)
);

create index if not exists stack_items_plugin_idx on public.stack_items(plugin_id, stack_id);
alter table public.stack_items enable row level security;
revoke all on public.stack_items from anon, authenticated;

create or replace function private.sync_stack_items(p_stack_id uuid, p_snapshot jsonb)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.stack_items as si where si.stack_id = p_stack_id;
  if jsonb_typeof(p_snapshot->'items') = 'array' then
    insert into public.stack_items(stack_id, plugin_id, position, note)
    select
      p_stack_id,
      trim(item.value->>'pluginId'),
      greatest(item.ordinality::integer - 1, 0),
      left(trim(coalesce(item.value->>'note','')), 1200)
    from jsonb_array_elements(p_snapshot->'items') with ordinality as item(value, ordinality)
    where char_length(trim(coalesce(item.value->>'pluginId',''))) > 0;
  end if;
end;
$$;
revoke all on function private.sync_stack_items(uuid,jsonb) from public;

-- ------------------------------------------------------------
-- Saved Stacks: per-user library
-- ------------------------------------------------------------
create table if not exists public.saved_stacks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  stack_id uuid not null references public.stacks(id) on delete cascade,
  saved_at timestamptz not null default now(),
  primary key (user_id, stack_id)
);
create index if not exists saved_stacks_user_idx on public.saved_stacks(user_id, saved_at desc);
alter table public.saved_stacks enable row level security;
grant select, insert, delete on public.saved_stacks to authenticated;
revoke all on public.saved_stacks from anon;

drop policy if exists "Users can read their own saved stacks" on public.saved_stacks;
create policy "Users can read their own saved stacks" on public.saved_stacks
for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Users can save stacks for themselves" on public.saved_stacks;
create policy "Users can save stacks for themselves" on public.saved_stacks
for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Users can remove their own saved stacks" on public.saved_stacks;
create policy "Users can remove their own saved stacks" on public.saved_stacks
for delete to authenticated using ((select auth.uid()) = user_id);

-- ------------------------------------------------------------
-- Public discovery RPCs (published snapshot only)
-- ------------------------------------------------------------
create or replace function public.get_published_stacks()
returns table(
  stack_id uuid, slug text, title text, description text, category text,
  is_editorial boolean, source_stack_id uuid, owner_id uuid,
  owner_name text, owner_username text, published_at timestamptz, item_count bigint
)
language sql stable security definer set search_path = '' as $$
  select
    s.id, s.slug,
    coalesce(s.published_content->>'title',''),
    coalesce(s.published_content->>'description',''),
    coalesce(s.published_content->>'category','MIXING'),
    s.is_editorial, s.source_stack_id, source.slug,
    coalesce(source.published_content->>'title', source.draft_content->>'title'),
    s.owner_id,
    coalesce(nullif(trim(p.display_name),''), nullif(trim(p.username),''), 'PLUGIN MATCH MEMBER'),
    p.username, s.published_at,
    case when jsonb_typeof(s.published_content->'items') = 'array'
      then jsonb_array_length(s.published_content->'items')::bigint else 0::bigint end
  from public.stacks as s
  left join public.profiles as p on p.id = s.owner_id
  where s.status = 'published' and s.published_content is not null
  order by s.is_editorial desc, s.published_at desc nulls last, s.updated_at desc;
$$;
revoke all on function public.get_published_stacks() from public;
grant execute on function public.get_published_stacks() to anon, authenticated;

create or replace function public.get_published_stack(target_slug text)
returns table(
  stack_id uuid, slug text, title text, description text, category text,
  is_editorial boolean, source_stack_id uuid, source_slug text, source_title text, owner_id uuid,
  owner_name text, owner_username text, published_at timestamptz, items jsonb
)
language sql stable security definer set search_path = '' as $$
  select
    s.id, s.slug,
    coalesce(s.published_content->>'title',''),
    coalesce(s.published_content->>'description',''),
    coalesce(s.published_content->>'category','MIXING'),
    s.is_editorial, s.source_stack_id, source.slug,
    coalesce(source.published_content->>'title', source.draft_content->>'title'),
    s.owner_id,
    coalesce(nullif(trim(p.display_name),''), nullif(trim(p.username),''), 'PLUGIN MATCH MEMBER'),
    p.username, s.published_at,
    case when jsonb_typeof(s.published_content->'items') = 'array' then s.published_content->'items' else '[]'::jsonb end
  from public.stacks as s
  left join public.profiles as p on p.id = s.owner_id
  left join public.stacks as source on source.id = s.source_stack_id and source.status = 'published'
  where s.slug = target_slug and s.status = 'published' and s.published_content is not null
  limit 1;
$$;
revoke all on function public.get_published_stack(text) from public;
grant execute on function public.get_published_stack(text) to anon, authenticated;

create or replace function public.get_published_stacks_for_plugin(target_plugin_id text)
returns table(
  stack_id uuid, slug text, title text, description text, category text,
  is_editorial boolean, owner_name text, owner_username text,
  published_at timestamptz, item_count bigint, plugin_position integer, plugin_note text
)
language sql stable security definer set search_path = '' as $$
  select
    s.id, s.slug,
    coalesce(s.published_content->>'title',''),
    coalesce(s.published_content->>'description',''),
    coalesce(s.published_content->>'category','MIXING'),
    s.is_editorial,
    coalesce(nullif(trim(p.display_name),''), nullif(trim(p.username),''), 'PLUGIN MATCH MEMBER'),
    p.username, s.published_at,
    case when jsonb_typeof(s.published_content->'items') = 'array'
      then jsonb_array_length(s.published_content->'items')::bigint else 0::bigint end,
    min(si.position),
    (array_agg(si.note order by si.position asc))[1]
  from public.stacks as s
  join public.stack_items as si on si.stack_id = s.id
  left join public.profiles as p on p.id = s.owner_id
  where s.status = 'published' and s.published_content is not null
    and lower(trim(si.plugin_id)) = lower(trim(target_plugin_id))
  group by s.id, p.display_name, p.username
  order by s.is_editorial desc, s.published_at desc nulls last;
$$;
revoke all on function public.get_published_stacks_for_plugin(text) from public;
grant execute on function public.get_published_stacks_for_plugin(text) to anon, authenticated;

-- ------------------------------------------------------------
-- Authenticated Stack Builder RPCs
-- ------------------------------------------------------------
create or replace function public.list_my_stacks()
returns table(
  stack_id uuid, slug text, title text, description text, category text,
  status text, is_editorial boolean, source_stack_id uuid,
  created_at timestamptz, updated_at timestamptz, published_at timestamptz,
  item_count bigint
)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  return query
  select
    s.id, s.slug,
    coalesce(s.draft_content->>'title',''),
    coalesce(s.draft_content->>'description',''),
    coalesce(s.draft_content->>'category','MIXING'),
    s.status, s.is_editorial, s.source_stack_id, s.created_at, s.updated_at, s.published_at,
    case when jsonb_typeof(s.draft_content->'items') = 'array'
      then jsonb_array_length(s.draft_content->'items')::bigint else 0::bigint end
  from public.stacks as s
  where s.owner_id = auth.uid() or (public.is_studio_admin() and s.is_editorial = true)
  order by s.updated_at desc;
end;
$$;
revoke all on function public.list_my_stacks() from public, anon;
grant execute on function public.list_my_stacks() to authenticated;

create or replace function public.get_editable_stack(target_stack_id uuid)
returns table(
  stack_id uuid, slug text, title text, description text, category text,
  status text, is_editorial boolean, source_stack_id uuid, owner_id uuid,
  published_at timestamptz, items jsonb
)
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  return query
  select
    s.id, s.slug,
    coalesce(s.draft_content->>'title',''),
    coalesce(s.draft_content->>'description',''),
    coalesce(s.draft_content->>'category','MIXING'),
    s.status, s.is_editorial, s.source_stack_id, s.owner_id, s.published_at,
    case when jsonb_typeof(s.draft_content->'items') = 'array' then s.draft_content->'items' else '[]'::jsonb end
  from public.stacks as s
  where s.id = target_stack_id and (s.owner_id = auth.uid() or public.is_studio_admin())
  limit 1;
end;
$$;
revoke all on function public.get_editable_stack(uuid) from public, anon;
grant execute on function public.get_editable_stack(uuid) to authenticated;

create or replace function public.save_stack_draft(
  p_stack_id uuid,
  p_slug text,
  p_title text,
  p_description text,
  p_category text,
  p_is_editorial boolean,
  p_items jsonb
)
returns table(stack_id uuid, slug text, status text, is_editorial boolean, updated_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  current_user_id uuid := auth.uid();
  target_id uuid := coalesce(p_stack_id, gen_random_uuid());
  clean_slug text := lower(trim(p_slug));
  clean_title text := trim(coalesce(p_title,''));
  clean_description text := trim(coalesce(p_description,''));
  clean_category text := upper(trim(coalesce(p_category,'MIXING')));
  admin_user boolean := false;
  existing_owner uuid;
  existing_editorial boolean := false;
  snapshot jsonb;
begin
  if current_user_id is null then raise exception 'Authentication required'; end if;
  admin_user := public.is_studio_admin();

  if clean_slug is null or char_length(clean_slug) < 2 or clean_slug !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then raise exception 'Valid stack slug required'; end if;
  if char_length(clean_title) > 120 then raise exception 'Stack title is too long'; end if;
  if char_length(clean_description) > 1200 then raise exception 'Stack description is too long'; end if;
  if char_length(clean_category) < 1 or char_length(clean_category) > 60 then raise exception 'Stack category is invalid'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'Stack items must be a JSON array'; end if;
  if jsonb_array_length(p_items) > 50 then raise exception 'A stack can contain at most 50 steps'; end if;

  select s.owner_id, s.is_editorial into existing_owner, existing_editorial from public.stacks as s where s.id = target_id;
  if existing_editorial and not admin_user then raise exception 'Studio admin required for official stacks'; end if;
  if existing_owner is not null and existing_owner <> current_user_id and not admin_user then raise exception 'You cannot edit this stack'; end if;
  if exists (select 1 from public.stacks as other where other.slug = clean_slug and other.id <> target_id) then raise exception 'Stack slug already exists'; end if;

  snapshot := jsonb_build_object(
    'title', clean_title,
    'description', clean_description,
    'category', clean_category,
    'items', p_items
  );

  insert into public.stacks(id, slug, owner_id, status, is_editorial, draft_content)
  values(target_id, clean_slug, coalesce(existing_owner,current_user_id), 'draft', case when admin_user then coalesce(p_is_editorial,false) else false end, snapshot)
  on conflict on constraint stacks_pkey do update set
    slug = excluded.slug,
    draft_content = excluded.draft_content,
    is_editorial = case when admin_user then coalesce(p_is_editorial,false) else public.stacks.is_editorial end,
    status = case when public.stacks.status = 'published' then 'published' else public.stacks.status end;

  return query select s.id, s.slug, s.status, s.is_editorial, s.updated_at from public.stacks as s where s.id = target_id;
end;
$$;
revoke all on function public.save_stack_draft(uuid,text,text,text,text,boolean,jsonb) from public, anon;
grant execute on function public.save_stack_draft(uuid,text,text,text,text,boolean,jsonb) to authenticated;

create or replace function public.publish_stack(p_stack_id uuid)
returns table(stack_id uuid, slug text, status text, published_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  target_owner uuid;
  target_editorial boolean := false;
  admin_user boolean := false;
  snapshot jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  admin_user := public.is_studio_admin();
  select s.owner_id, s.is_editorial, s.draft_content into target_owner, target_editorial, snapshot from public.stacks as s where s.id = p_stack_id for update;
  if target_owner is null then raise exception 'Stack not found'; end if;
  if target_editorial and not admin_user then raise exception 'Studio admin required for official stacks'; end if;
  if target_owner <> auth.uid() and not admin_user then raise exception 'You cannot publish this stack'; end if;
  if char_length(trim(coalesce(snapshot->>'title',''))) < 2 then raise exception 'Stack title required'; end if;
  if jsonb_typeof(snapshot->'items') <> 'array' or jsonb_array_length(snapshot->'items') < 1 then raise exception 'Add at least one plugin before publishing'; end if;

  update public.stacks as s set published_content = snapshot, status = 'published', published_at = now() where s.id = p_stack_id;
  perform private.sync_stack_items(p_stack_id, snapshot);
  return query select s.id, s.slug, s.status, s.published_at from public.stacks as s where s.id = p_stack_id;
end;
$$;
revoke all on function public.publish_stack(uuid) from public, anon;
grant execute on function public.publish_stack(uuid) to authenticated;

create or replace function public.unpublish_stack(p_stack_id uuid)
returns table(stack_id uuid, status text, updated_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare target_owner uuid; target_editorial boolean := false; admin_user boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  admin_user := public.is_studio_admin();
  select s.owner_id, s.is_editorial into target_owner, target_editorial from public.stacks as s where s.id = p_stack_id;
  if target_owner is null then raise exception 'Stack not found'; end if;
  if target_editorial and not admin_user then raise exception 'Studio admin required for official stacks'; end if;
  if target_owner <> auth.uid() and not admin_user then raise exception 'You cannot unpublish this stack'; end if;
  update public.stacks as s set status = 'unpublished' where s.id = p_stack_id;
  delete from public.stack_items as si where si.stack_id = p_stack_id;
  return query select s.id, s.status, s.updated_at from public.stacks as s where s.id = p_stack_id;
end;
$$;
revoke all on function public.unpublish_stack(uuid) from public, anon;
grant execute on function public.unpublish_stack(uuid) to authenticated;

create or replace function public.delete_stack(p_stack_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare target_owner uuid; target_editorial boolean := false; admin_user boolean := false;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  admin_user := public.is_studio_admin();
  select s.owner_id, s.is_editorial into target_owner, target_editorial from public.stacks as s where s.id = p_stack_id;
  if target_owner is null then return false; end if;
  if target_editorial and not admin_user then raise exception 'Studio admin required for official stacks'; end if;
  if target_owner <> auth.uid() and not admin_user then raise exception 'You cannot delete this stack'; end if;
  delete from public.stacks as s where s.id = p_stack_id;
  return true;
end;
$$;
revoke all on function public.delete_stack(uuid) from public, anon;
grant execute on function public.delete_stack(uuid) to authenticated;

create or replace function public.fork_stack(target_stack_id uuid)
returns table(stack_id uuid, slug text)
language plpgsql security definer set search_path = '' as $$
declare
  source_row public.stacks%rowtype;
  new_id uuid := gen_random_uuid();
  new_slug text;
  new_content jsonb;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into source_row from public.stacks as s where s.id = target_stack_id and s.status = 'published' and s.published_content is not null;
  if source_row.id is null then raise exception 'Published stack not found'; end if;
  new_slug := left(source_row.slug || '-mi-version-' || substr(gen_random_uuid()::text,1,8),180);
  new_content := jsonb_set(source_row.published_content, '{title}', to_jsonb(left(coalesce(source_row.published_content->>'title','Stack') || ' — Mi versión',120)), true);
  insert into public.stacks(id,slug,owner_id,source_stack_id,status,is_editorial,draft_content)
  values(new_id,new_slug,auth.uid(),source_row.id,'draft',false,new_content);
  return query select new_id,new_slug;
end;
$$;
revoke all on function public.fork_stack(uuid) from public, anon;
grant execute on function public.fork_stack(uuid) to authenticated;

-- ------------------------------------------------------------
-- Article ↔ Stack integration
-- relatedStacks lives in the article JSON; this table is the public index.
-- ------------------------------------------------------------
create table if not exists public.article_stacks (
  article_id uuid not null references public.articles(id) on delete cascade,
  stack_id uuid not null references public.stacks(id) on delete cascade,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  primary key(article_id,stack_id),
  constraint article_stacks_position_nonnegative check(position >= 0)
);
create index if not exists article_stacks_stack_idx on public.article_stacks(stack_id,article_id);
create index if not exists article_stacks_article_idx on public.article_stacks(article_id,position);
alter table public.article_stacks enable row level security;
revoke all on public.article_stacks from anon, authenticated;

create or replace function private.sync_article_stack_links(p_article_id uuid,p_snapshot jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.article_stacks as links where links.article_id = p_article_id;
  if jsonb_typeof(p_snapshot->'relatedStacks') = 'array' then
    insert into public.article_stacks(article_id,stack_id,position)
    select p_article_id,source.stack_id,min(source.position)
    from (
      select s.id as stack_id,greatest(item.ordinality::integer-1,0) as position
      from jsonb_array_elements(p_snapshot->'relatedStacks') with ordinality as item(value,ordinality)
      join public.stacks as s on s.id::text = trim(item.value #>> '{}')
      where jsonb_typeof(item.value)='string'
    ) as source
    group by source.stack_id
    on conflict(article_id,stack_id) do update set position=excluded.position;
  end if;
end;
$$;
revoke all on function private.sync_article_stack_links(uuid,jsonb) from public;

create or replace function private.sync_article_stack_links_trigger()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.status='published' and new.published_content is not null then
    perform private.sync_article_stack_links(new.id,new.published_content);
  else
    delete from public.article_stacks as links where links.article_id=new.id;
  end if;
  return new;
end;
$$;
drop trigger if exists sync_article_stack_links_after_publish on public.articles;
create trigger sync_article_stack_links_after_publish
after update of status,published_content on public.articles
for each row execute function private.sync_article_stack_links_trigger();

do $$
declare article_row record;
begin
  for article_row in select a.id,a.published_content from public.articles as a where a.status='published' and a.published_content is not null loop
    perform private.sync_article_stack_links(article_row.id,article_row.published_content);
  end loop;
end;
$$;

create or replace function public.get_published_stacks_for_article(target_article_id uuid)
returns table(
  stack_id uuid, slug text, title text, description text, category text,
  is_editorial boolean, owner_name text, owner_username text, item_count bigint, position integer
)
language sql stable security definer set search_path = '' as $$
  select
    s.id,s.slug,
    coalesce(s.published_content->>'title',''),
    coalesce(s.published_content->>'description',''),
    coalesce(s.published_content->>'category','MIXING'),
    s.is_editorial,
    coalesce(nullif(trim(p.display_name),''),nullif(trim(p.username),''),'PLUGIN MATCH MEMBER'),
    p.username,
    case when jsonb_typeof(s.published_content->'items')='array' then jsonb_array_length(s.published_content->'items')::bigint else 0::bigint end,
    links.position
  from public.article_stacks as links
  join public.stacks as s on s.id=links.stack_id and s.status='published' and s.published_content is not null
  left join public.profiles as p on p.id=s.owner_id
  where links.article_id=target_article_id
  order by links.position asc,s.is_editorial desc;
$$;
revoke all on function public.get_published_stacks_for_article(uuid) from public;
grant execute on function public.get_published_stacks_for_article(uuid) to anon, authenticated;
