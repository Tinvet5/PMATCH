# PLUGIN MATCH v1.5.2.1 — Supabase setup

## Required step

This release is an incremental migration from v1.5.2.

Run `supabase-schema-v1.5.2.1.sql` once in **Supabase → SQL Editor** after `supabase-schema-v1.5.2.sql` has already been installed.

Expected result: **Success. No rows returned.**

Do not rerun or replace the earlier v1.5.0 / v1.5.1 / v1.5.2 setup with this file; v1.5.2.1 only adds the threaded-reply layer.

## What the migration adds

The `comments` table gains:

- `parent_comment_id` — links a reply to one root comment;
- `reply_to_user_id` — records which participant is being addressed;
- `is_deleted` — allows a root placeholder to preserve replies when its author deletes the original post.

The migration also updates Row Level Security so a reply may only point to a visible root comment belonging to the same plugin. This enforces the one-level thread design from the database side as well as the frontend.

## Safe deletion

The `remove_community_comment(uuid)` function verifies that the signed-in user owns the target comment.

- Root comment + no replies → hard delete.
- Reply → hard delete.
- Root comment + existing replies → original text is replaced by a neutral deleted marker and the replies remain.

## Test sequence

1. Run `supabase-schema-v1.5.2.1.sql`.
2. Open a plugin module with account A and publish a root comment.
3. With account B, click **RESPONDER**, publish a reply and refresh the page.
4. Verify the reply remains under the same root comment.
5. Reply to account B's reply and verify the new response remains at the same indentation level with **↳ @username** context.
6. Add at least three replies to the same root and verify **VER N RESPUESTAS / OCULTAR RESPUESTAS**.
7. Test **ÚTIL**, edit and report on a reply.
8. Delete a reply and confirm only that reply disappears.
9. Delete a root comment that has replies and confirm the root becomes **Comentario eliminado por su autor** while the replies remain.
10. Sign out and verify guests can read the complete visible thread but are asked to sign in when pressing **RESPONDER**.
