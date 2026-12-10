# PLUGIN MATCH v1.6.0 — Cloud Studio / Live Publishing

## Major architecture change

PLUGIN MATCH content publishing no longer needs a GitHub commit for normal module edits. GitHub Pages continues to host the application code and a static catalogue fallback, while Supabase becomes the live content publishing layer.

## Cloud Studio

- Studio now uses the existing PLUGIN MATCH account/session system.
- Server-side Studio Admin authorization via `studio_admins`.
- Ordinary authenticated users cannot save, publish, unpublish, restore or upload Studio media.
- Public DEV STUDIO shortcut is hidden unless the signed-in account is an authorized Studio admin.
- Existing local Studio save remains available as a workstation cache.

## Draft / publish workflow

- **Guardar borrador cloud** stores private draft JSON in Supabase without changing the live site.
- **Publicar cambios** publishes the current cloud draft immediately.
- Saving a new draft after publication leaves the previous live version untouched until the next publish.
- **Despublicar** removes the module from the live catalogue while retaining its draft and history.
- Cloud catalogue states distinguish `published` from `unpublished` so the GitHub fallback cannot resurrect intentionally removed content.

## Version history

- Every publication creates an immutable version snapshot.
- History modal lists all published versions.
- Restore a historical version as a private draft.
- Restore + Publish creates a new version rather than modifying historical data.

## Media

- New local Studio images are uploaded automatically to Supabase Storage when saving a cloud draft.
- Public bucket: `plugin-media`.
- Reads are public because plugin artwork is public site content.
- Upload/list/update/delete operations are restricted to Studio admins through Storage RLS.
- Original GitHub-hosted images continue to work; only newly uploaded/replaced media needs cloud storage.

## Public catalogue

- Cloud published content overrides static GitHub content per module.
- Cloud unpublished modules are removed even when a static copy exists.
- Modules not yet managed in Cloud Studio continue to use the existing GitHub/Excel/static catalogue.
- The last successful cloud catalogue snapshot is cached in the browser. If Supabase is temporarily unreachable, PLUGIN MATCH first reuses that snapshot (preserving known publications/unpublishes) and then falls back to GitHub/static data for anything not cloud-managed.
- Local Studio IndexedDB content no longer leaks into ordinary public browsing; local preview uses `studioPreview=1` explicitly.

## Community compatibility

Publishing a module also updates `monthly_vote_candidates`, so newly published plugins are immediately eligible for Community Ratings and Top-3 voting. Unpublishing marks the candidate inactive without deleting historical votes or ratings.

## Required database migration

Run `supabase-schema-v1.6.0.sql` once after the existing v1.5.4 database migrations, then promote at least one existing account in `studio_admins` as described in `SUPABASE-SETUP-v1.6.0.md`.
