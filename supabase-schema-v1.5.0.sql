-- PLUGIN MATCH v1.5.0 — Account Foundation
-- Public community profile layer linked to Supabase Auth.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  display_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format
    check (username is null or username ~ '^[a-z0-9_.]{3,24}$')
);

create unique index if not exists profiles_username_unique
  on public.profiles (lower(username))
  where username is not null;

alter table public.profiles enable row level security;

grant select on public.profiles to anon, authenticated;
revoke update on public.profiles from authenticated;
grant update (username, display_name, avatar_url) on public.profiles to authenticated;
revoke insert, delete on public.profiles from anon, authenticated;

drop policy if exists "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable"
  on public.profiles for select to anon, authenticated using (true);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.update_profile_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists update_profiles_timestamp on public.profiles;
create trigger update_profiles_timestamp
before update on public.profiles
for each row execute function public.update_profile_timestamp();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  requested_display_name text;
begin
  requested_username := lower(nullif(trim(new.raw_user_meta_data ->> 'username'), ''));

  if requested_username is not null
     and requested_username !~ '^[a-z0-9_.]{3,24}$'
  then
    requested_username := null;
  end if;

  if requested_username is not null
     and exists (
       select 1 from public.profiles
       where lower(username) = requested_username
     )
  then
    requested_username := null;
  end if;

  requested_display_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''),
    requested_username,
    'PLUGIN MATCH MEMBER'
  );

  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    requested_username,
    requested_display_name,
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
  );

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();
