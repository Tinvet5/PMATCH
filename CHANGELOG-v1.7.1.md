# PLUGIN MATCH v1.7.1 — Plugin × Article Integration

## Article Studio

- Adds a searchable **+ PLUGIN** content block inside Article Studio.
- Inline plugin blocks store the canonical `plugin_id`, never duplicated plugin metadata.
- Adds a searchable **Plugins relacionados** editor section.
- Related plugins can be reordered or removed before publication.
- Existing article drafts remain compatible; `relatedPlugins` is optional.
- Article publishing continues to auto-save the current draft before publishing.

## Public articles

- Inline plugin blocks render live catalogue data inside the article body.
- Adds a dedicated **Plugins relacionados** section below the article.
- Plugin cards expose **Vista rápida**, **Comparar**, and **Ver módulo**.
- Adds a one-click **Comparar N plugins** action for related article plugins (up to the existing comparison limit).
- Displays current editorial and community rating summaries when available.
- If a referenced plugin is no longer public, the article remains readable and shows a safe unavailable state instead of breaking.

## Plugin modules

- Adds **Artículos relacionados** to module pages.
- Articles are discovered automatically from published Article Studio relationships.
- Inline mentions are distinguished from footer relationships.
- Draft and unpublished articles never appear on plugin pages.

## Database

- Adds `public.article_plugins` as the published relationship index.
- Adds `private.sync_article_plugin_links(...)` to rebuild relationship indexes from the published article snapshot.
- Adds public RPC `get_published_articles_for_plugin(text)` for reverse discovery.
- Updates article publish and restore+publish RPCs so relationship history stays consistent with article version history.
- Backfills relationship indexes for already-published articles that already contain v1.7.1 relationship fields.

## Compatibility

- Built on the v1.7.0.3 mobile-navigation stable baseline.
- Does not modify plugin comments, article comments, Top 3 voting, ratings, Cloud Studio, authentication, or the mobile drawer.
- Requires `supabase-schema-v1.7.1.sql` once after the existing v1.7.0 migration.
