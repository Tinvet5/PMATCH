# Supabase setup — PLUGIN MATCH v1.8.0

v1.8.0 adds Stacks / Signal Chains.

## Prerequisite
Your project should already have the previous migrations through:

- `supabase-schema-v1.7.0.sql`
- `supabase-schema-v1.7.1.sql`

## One-time migration
In **Supabase → SQL Editor → New query**, paste and run:

`supabase-schema-v1.8.0.sql`

Run it **once**. Do not rerun the older schemas.

The migration creates:

- `public.stacks`
- `public.stack_items`
- `public.saved_stacks`
- `public.article_stacks`
- public Stack discovery RPCs
- authenticated Stack Builder RPCs
- fork / publish / unpublish / delete RPCs
- Article ↔ Stack publish-time synchronization

No new Supabase secret or browser credential is required.

## Existing Studio Admins
Existing entries in `public.studio_admins` are reused automatically. Studio Admins can set `PLUGIN MATCH OFFICIAL`; ordinary signed-in members cannot elevate a Community Stack to official status.

## Smoke test
1. Deploy the v1.8.0 repo overlay.
2. Sign in with a normal account.
3. Open `stack-builder.html` and create a 2–3 plugin Stack.
4. Save the draft and confirm it does **not** appear in `stacks.html`.
5. Publish it and confirm it appears as a Community Stack.
6. Open the Stack and test Save, Share, Quick Preview and Compare.
7. Sign in as a Studio Admin and create an Official Stack.
8. Fork either public Stack with `CREAR MI VERSIÓN`; confirm a new private draft opens in Stack Builder.
9. Open one plugin used by the published Stack and confirm `USADO EN STACKS` appears.
10. In Article Studio attach a published Stack under `STACKS RELACIONADOS`, publish the article, and confirm the Stack card appears on the public article.
11. Edit a published Stack and press only `GUARDAR BORRADOR`; confirm the public Stack still shows the previous published version.
12. Press `PUBLICAR` again and confirm the new draft becomes the public version.

## Important
The first Stack release is intentionally linear. Parallel routing / auxiliary sends / sidechain graph branches are not part of this migration.
