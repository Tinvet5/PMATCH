# PLUGIN MATCH v1.5.1 — Supabase setup

Run `supabase-schema-v1.5.1.sql` once in **Supabase → SQL Editor** after the v1.5.0 profile schema.

It creates:

- `public.saved_plugins`
- `public.recently_viewed`
- Row Level Security policies that restrict every row to its owning authenticated user.

No `anon` access is granted to either personal-library table.

## First sign-in behavior

PLUGIN MATCH keeps guest activity separate from account activity.

If the browser already contains guest Saved/Recently Viewed data when a user signs in, the site offers **IMPORTAR Y FUSIONAR**. A successful import uploads the union to Supabase and removes the old guest copy from that browser. Choosing **AHORA NO** leaves the guest copy untouched and the option remains available from the account menu.

## Offline behavior

Signed-in Save/Unsave/View operations update the local user cache immediately. If Supabase is temporarily unavailable, the operation is queued locally and retried when the browser returns online.
