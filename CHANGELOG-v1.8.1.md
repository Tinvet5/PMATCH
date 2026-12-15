# PLUGIN MATCH v1.8.1 — Unified Studio + Moderation + Article Recovery

## Unified Studio
- New `studio-dashboard.html` operations console.
- One Studio menu shared by Plugin Studio, Article Studio, Stack Builder and Community Moderation.
- Public admin shortcuts now open a single `STUDIO` entry instead of separate developer links.
- Dashboard summarizes published Plugins, Articles, Stacks, drafts, community activity and pending reports.

## Community moderation
- New `studio-moderation.html` queue covering Plugin and Article comments.
- Studio Admins can remove any comment regardless of author.
- Admin removal is a soft moderation delete: reply threads remain intact and public UI shows `Comentario eliminado por moderación.`
- Moderated comments can be restored from Studio.
- Pending reports are surfaced in the moderation queue.
- Admin users also receive an inline `ELIMINAR · ADMIN` action on public comments.

## Stack permissions
- `PLUGIN MATCH OFFICIAL` is no longer rendered for non-admin users.
- Added a CSS `[hidden]` hardening rule so layout styles cannot accidentally reveal the control.
- Server-side `is_studio_admin()` validation remains authoritative.

## Article Studio reliability
- Fixed unsaved work being overwritten when Supabase emits an auth refresh after changing browser tabs.
- Same-user auth refreshes no longer reload Article Studio from cloud.
- Added IndexedDB local recovery snapshots for unsaved article work, including image-heavy drafts.
- Recovery persists while editing and on tab hide/page hide.
- Newer local recovery is automatically restored when reopening an article.
- Successful cloud saves clear the corresponding local recovery snapshot.
- Visible recovery status added to Article Studio.
