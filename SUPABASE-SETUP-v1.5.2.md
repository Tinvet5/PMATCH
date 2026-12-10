# PLUGIN MATCH v1.5.2 — Supabase setup

## Required step

Run `supabase-schema-v1.5.2.sql` once in **Supabase → SQL Editor** after the v1.5.0 and v1.5.1 schemas.

Expected result: **Success. No rows returned.**

The script creates the community layer:

- `public.comments`
- `public.comment_reactions`
- `public.comment_reports`
- `public.get_comment_reaction_counts(text)`

## Comment behavior

Guests may read comments whose moderation status is `visible`.

Authenticated accounts may:

- publish a comment under their own user ID;
- edit the body/category of their own visible comment;
- delete their own comment;
- add/remove their own **ÚTIL** reaction;
- report another user's visible comment.

The browser cannot directly change moderation status. That is reserved for a future admin/moderation layer.

## Moderation states

Comments support:

- `visible`
- `hidden`
- `removed`
- `pending`

Reports support:

- `pending`
- `reviewed`
- `dismissed`
- `actioned`

v1.5.2 does not yet include the private moderator dashboard; it only creates the safe data model needed for it.

## Test sequence

1. Run the SQL schema.
2. Open a plugin module as a guest and confirm the conversation section loads.
3. Sign in and publish a comment.
4. Refresh the module and confirm the comment remains.
5. React with **ÚTIL** and refresh; the count should persist.
6. Edit the comment and verify **EDITADO** appears.
7. Use a second account to verify reporting and cross-account reactions.
8. Verify a guest can read comments but is prompted to sign in when trying to participate.
