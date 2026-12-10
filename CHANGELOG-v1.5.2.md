# PLUGIN MATCH v1.5.2 — Community Comments + Reactions

## New

- Community conversation section at the bottom of every plugin module.
- Guests can read visible community comments without creating an account.
- Signed-in members can publish categorized comments:
  - GENERAL
  - TÉCNICA
  - CASO DE USO
  - COMPATIBILIDAD
- One **ÚTIL** reaction per authenticated account per comment.
- Members can edit or delete their own comments.
- Members can report other users' comments for moderation.
- Comment author identity uses the existing public PLUGIN MATCH profile (display name, username and avatar).
- Community content stays visually separate from editorial PLUGIN MATCH content.

## Moderation-ready database

Run `supabase-schema-v1.5.2.sql` after the v1.5.0 and v1.5.1 schemas.

It creates:

- `comments`
- `comment_reactions`
- `comment_reports`
- `get_comment_reaction_counts()` privacy-preserving aggregate function

Comments include a moderation `status` field (`visible`, `hidden`, `removed`, `pending`). Reports include their own review state for the future admin moderation panel.

## Security

- Visible comments are publicly readable.
- Only authenticated users can post, edit, delete, react or report.
- Users can edit/delete only their own comments.
- Users can add/remove only their own reactions.
- Raw reaction ownership is private; public visitors receive aggregate counts only.
- Reports are visible only to the reporting user until the admin moderation layer is added.

## Preserved

- v1.5.1 Cloud Personal Library and its guest/account separation.
- v1.5.0 account lifecycle.
- Smart Search, Quick Preview, Share, Compare, Related Plugins, Previous/Next navigation and Studio.
