-- PLUGIN MATCH v1.6.0 — ONE-TIME STUDIO ADMIN PROMOTION
-- Replace the placeholder email with the email address of the EXISTING
-- PLUGIN MATCH account that should own Cloud Studio, then run once.

insert into public.studio_admins (user_id, role, active)
select id, 'owner', true
from auth.users
where lower(email) = lower('YOUR-PLUGIN-MATCH-LOGIN@EXAMPLE.COM')
on conflict (user_id)
do update set
  role = 'owner',
  active = true,
  updated_at = now();

-- Optional verification:
select
  sa.user_id,
  sa.role,
  sa.active,
  u.email
from public.studio_admins as sa
join auth.users as u on u.id = sa.user_id
order by sa.created_at;
