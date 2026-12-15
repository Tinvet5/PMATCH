# Supabase Setup — PLUGIN MATCH v1.7.1

v1.7.1 adds the published relationship index used by **Plugin × Article Integration**.

## Prerequisite

Your project must already have the v1.7.0 Noticias / Article Studio schema installed.

Do **not** rerun the older schemas.

## Install

1. Open your existing PLUGIN MATCH Supabase project.
2. Go to **SQL Editor → New query**.
3. Paste the complete contents of `supabase-schema-v1.7.1.sql`.
4. Run it once.
5. Confirm the query finishes successfully.

The migration creates:

- `public.article_plugins`
- `private.sync_article_plugin_links(...)`
- `public.get_published_articles_for_plugin(text)`
- updated article publish / restore+publish functions

It does not require new API keys, Storage buckets, admin accounts, email settings, or RLS changes to your existing plugin/community systems.

## First smoke test

1. Deploy the v1.7.1 repository overlay.
2. Sign in with your existing Studio Admin account.
3. Open `article-studio.html`.
4. Create or open an article.
5. Add an inline **+ PLUGIN** block and choose a catalogue plugin.
6. Add one or more entries under **Plugins relacionados**.
7. Press **PUBLICAR**.
8. Open the public article and verify the plugin cards.
9. Open one of the linked plugin modules and verify **ARTÍCULOS RELACIONADOS** appears.
10. Test **VISTA RÁPIDA**, **COMPARAR**, and **VER MÓDULO** from the article.

## Important publishing behavior

Saving a draft does **not** change public reverse relationships. The public Article ↔ Plugin index is updated only when the article is published. This prevents unfinished editorial work from appearing on plugin module pages.

If an older article is already published, open it in Article Studio, add its plugin relationships, and publish a new version. The module page will then pick up the relationship automatically.
