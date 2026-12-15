# Supabase setup — PLUGIN MATCH v1.8.1

Run **only** `supabase-schema-v1.8.1.sql` in Supabase SQL Editor after the corrected v1.8.0 Stack migration.

Do not rerun v1.7.0, v1.7.1 or v1.8.0.

The migration adds moderation metadata to existing Plugin and Article comment tables plus three admin-only RPCs:

- `studio_get_moderation_feed(integer)`
- `studio_moderate_comment(text, uuid, text)`
- `studio_dashboard_stats()`

All moderation/dashboard RPCs require `public.is_studio_admin()` and cannot be used by ordinary authenticated users.

## Smoke test
1. Run `supabase-schema-v1.8.1.sql` and confirm Success.
2. Deploy the v1.8.1 repository overlay.
3. Sign in with an existing Studio Admin account.
4. Open `studio-dashboard.html` and confirm the dashboard loads.
5. Open `studio-moderation.html`; verify Plugin and Article comments are listed.
6. Delete a test comment as admin and confirm the public thread shows a moderation placeholder.
7. Restore it from the moderation console.
8. Sign in with a normal account and confirm `PLUGIN MATCH OFFICIAL` is absent from Stack Builder.
9. In Article Studio, type unsaved text, switch browser tabs, return, and confirm the text remains.
10. Refresh the page, reopen the article, and confirm local recovery restores unsaved work when it is newer than the cloud draft.
