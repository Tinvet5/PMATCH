-- PLUGIN MATCH v1.5.3.1
-- Hotfix: "column reference plugin_id is ambiguous" in set_monthly_votes()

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
