# PLUGIN MATCH v1.7.0 — Supabase setup

This migration adds **Noticias / Articles**, Article Studio publishing, article media, version history and article comments.

## Before you start

Your existing v1.6.x backend should already be working, including:

- Supabase Auth
- `profiles`
- `studio_admins`
- `is_studio_admin()`
- plugin comments / voting / ratings

Do **not** rerun older migrations.

## 1. Run the v1.7.0 migration

In Supabase:

**SQL Editor → New query**

Paste and run the complete contents of:

`supabase-schema-v1.7.0.sql`

Expected result:

`Success. No rows returned.`

The migration creates:

- `articles`
- `article_versions`
- `article_comments`
- `article_comment_reactions`
- `article_comment_reports`
- secure Article Studio RPC functions
- the public `article-media` Storage bucket
- admin-only Storage write policies

## 2. No new admin promotion is required

Article Studio reuses the existing `studio_admins` table.

Any account that already sees **DEV STUDIO** will also be authorized for **ARTICLE STUDIO**.

## 3. Deploy the v1.7.0 web update

Copy the v1.7.0 update package over the root of the existing GitHub repository and commit/push once.

After this deployment, articles themselves no longer require GitHub updates:

**Article Studio → Save Draft → Publish → live immediately**

## 4. First test

1. Sign in with an existing Studio Admin account.
2. Open `article-studio.html`.
3. Create a new article.
4. Add title, excerpt, category and at least one paragraph.
5. Upload a hero image.
6. Press **GUARDAR BORRADOR**.
7. Confirm the article does **not** appear publicly yet.
8. Press **PUBLICAR**.
9. Open `noticias.html` and confirm it appears.
10. Open the article and test comments with two accounts.

## Media behavior

Images uploaded through Article Studio are stored in the public `article-media` Supabase Storage bucket.

Video blocks accept YouTube, Vimeo or another external video URL. YouTube/Vimeo links render as embedded players in the article.

## Security model

- Public visitors can retrieve only published article snapshots.
- Draft content is exposed only through Studio Admin RPCs.
- Article media downloads are public, but upload/update/delete/list operations require Studio Admin authorization.
- Article comments use their own RLS-protected tables and do not alter the existing plugin comment system.
