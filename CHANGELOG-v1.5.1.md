# PLUGIN MATCH v1.5.1 — Cloud Personal Library

## New

- Saved Plugins sync to the authenticated Supabase account.
- Recently Viewed sync to the authenticated Supabase account.
- Separate guest and per-user local caches prevent one signed-in user's library from leaking into guest mode after logout.
- First-login import/merge flow for pre-account local Saved/Viewed data.
- Manual **IMPORTAR DATOS LOCALES** entry in the account menu whenever guest data is still present.
- Small offline synchronization queue retries failed library operations when connectivity returns.
- Account/library state refreshes Home, Catalogue and Module UI without page reloads.

## Database

Run `supabase-schema-v1.5.1.sql` after the v1.5.0 schema. It creates `saved_plugins` and `recently_viewed` with ownership-based Row Level Security.

## Preserved

- Guest browsing and local Saved/Recently Viewed behavior.
- Smart Search, Quick Preview, Share, Compare and all v1.4.x catalogue/module functionality.
- Studio remains separate from public account authentication.
