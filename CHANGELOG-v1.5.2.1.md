# PLUGIN MATCH v1.5.2.1 — Threaded Replies

## New

- Direct **RESPONDER** action on community comments and replies.
- One-level threaded conversations to keep module discussions readable.
- Replying to another reply stays inside the root thread instead of creating deeper nesting.
- Replies show the addressed member as **↳ @username** when available.
- Compact inline reply composer with character counter and cancel controls.
- Threads with more than two replies collapse behind **VER N RESPUESTAS / OCULTAR RESPUESTAS**.
- Replies support the existing **ÚTIL**, edit, delete and report actions.
- Guest users may read all visible threads and are prompted to sign in when they try to reply.

## Safe deletion

- A root comment with no replies is deleted normally.
- A reply is deleted normally.
- A root comment that already has replies becomes a neutral **Comentario eliminado por su autor** placeholder instead of destroying other members' replies.
- Deleted placeholders cannot receive reactions or reports.

## Database migration

Run `supabase-schema-v1.5.2.1.sql` once after the v1.5.2 community schema.

The migration adds:

- `comments.parent_comment_id`
- `comments.reply_to_user_id`
- `comments.is_deleted`
- thread/reply indexes
- one-level reply validation in RLS
- updated reaction/report rules
- `remove_community_comment(uuid)` safe-delete RPC

## Preserved

Everything from v1.5.2 remains intact: account identity, Cloud Personal Library, comments, categories, reactions, reporting, moderation states, guest browsing, catalogue, modules, comparison, sharing, search and Studio.
