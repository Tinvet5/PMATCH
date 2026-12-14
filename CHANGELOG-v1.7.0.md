# PLUGIN MATCH v1.7.0 — Noticias + Article Studio

## Noticias

- Added a dedicated `noticias.html` editorial page.
- Added category filters and article search.
- Added featured/latest article presentation and responsive article cards.
- Added individual `article.html?slug=...` pages.
- Added structured article rendering for paragraphs, headings, quotes, images and video embeds.

## Article Studio

- Added a separate admin-only `article-studio.html` CMS.
- Reuses the existing `studio_admins` authorization model.
- Cloud drafts and direct publishing through Supabase.
- Publish automatically saves the current editor state first.
- Hero image uploads to Supabase Storage.
- Inline image blocks with Supabase Storage uploads.
- YouTube/Vimeo/external video blocks.
- Article metadata: title, slug, subtitle, excerpt, category, author and tags.
- Version history and restore / restore + republish.
- Unpublish while preserving the working draft.

## Article community

- Added separate article comment tables to protect the stable plugin comment system.
- Guests can read published article discussions.
- Signed-in users can comment and reply in one-level threaded conversations.
- ÚTIL reactions, edit/delete ownership, safe parent deletion and reporting.
- Article comments become inaccessible while an article is unpublished and return if it is republished.

## Navigation

- Added NOTICIAS to primary and mobile navigation.
- Added admin-only Article Studio shortcuts.
- Added Article Studio cross-link from Plugin Studio.

## Backend

- Added `supabase-schema-v1.7.0.sql`.
- Added `articles`, `article_versions`, article community tables and secure RPCs.
- Added the public `article-media` bucket with Studio Admin-only write policies.
