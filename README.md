# PLUGIN MATCH v1.6.0 — Cloud Studio / Live Publishing

Stable baseline: v1.5.4.3 plus the v1.6 Cloud Studio architecture.

## What changed

PLUGIN MATCH now separates **application deployment** from **content publishing**:

- **GitHub Pages** hosts HTML, CSS, JavaScript and the static fallback catalogue.
- **Supabase** stores private Studio drafts, live published module JSON, immutable version history and new plugin media.
- **Studio admins** can save drafts, publish, unpublish and restore versions from the browser.
- Normal visitors and ordinary accounts cannot mutate Studio content.

After v1.6.0 itself is deployed once, normal plugin edits no longer require GitHub.

## Required setup

1. Run `supabase-schema-v1.6.0.sql` once.
2. Promote your existing account into `studio_admins` using the query in `SUPABASE-SETUP-v1.6.0.md`.
3. Deploy this v1.6.0 release to GitHub Pages once.
4. Sign in as the Studio admin and test draft → publish → history → unpublish.

## Fallback behavior

The current static GitHub catalogue remains active for modules that Cloud Studio has never published. A cloud publication overrides its static counterpart. An explicit cloud unpublish hides the module even if GitHub still contains an old JSON copy. The browser caches the last successful cloud catalogue snapshot. During a temporary Supabase outage, known cloud publications/unpublishes can still be honored on returning browsers, while the static catalogue remains the final fallback for content that has never been cloud-managed.

## Existing systems retained

Accounts, branded Auth email flow, Cloud Personal Library, comments, threaded replies, reactions, reporting, Top-3 monthly voting, Community Ratings, comparison, Quick Preview, Smart Search and the v1.5.4.3 family-thumbnail crop fixes remain included.


## v1.7.0 — Noticias / Article Studio

The editorial system is now cloud-published through Supabase. Run `supabase-schema-v1.7.0.sql` once, then use `article-studio.html` with an existing Studio Admin account. Public articles are available at `noticias.html`.

## v1.7.1 — Plugin × Article Integration

Article Studio can now insert live plugin blocks into article bodies and attach ordered related plugins. Published article relationships are indexed in Supabase so plugin modules automatically surface their related editorial articles. Article plugin cards reuse current catalogue metadata and support Quick Preview, Compare and direct module navigation. Run `supabase-schema-v1.7.1.sql` once after the v1.7.0 schema.

## v1.8.0 — Stacks / Signal Chains

PLUGIN MATCH now includes public Official + Community Stacks, an authenticated Stack Builder, ordered plugin chains with per-stage notes, save/share/fork workflows, reverse `USADO EN STACKS` discovery on plugin modules, and Article ↔ Stack associations. Stack drafts and public snapshots are separated so unpublished edits never leak. Run `supabase-schema-v1.8.0.sql` once after v1.7.1. See `SUPABASE-SETUP-v1.8.0.md` for the smoke-test sequence.

## v1.8.1 — Unified Studio Operations

The admin workflow now begins at `studio-dashboard.html`, with a shared Studio menu for Plugins, Articles, Stacks and Community moderation. Article Studio includes IndexedDB recovery for unsaved work, and Studio Admins can moderate Plugin/Article comments without breaking reply threads. Run `supabase-schema-v1.8.1.sql` after the corrected v1.8.0 migration.
