# PLUGIN MATCH v1.5.3 — Supabase setup

## Required migration

If your project already has v1.5.2.1 and you applied the reply-recursion hotfix, run only:

`supabase-schema-v1.5.3.sql`

in **Supabase → SQL Editor → New query**.

Expected result: **Success. No rows returned.**

Do not rerun the older account/library/community schemas on the existing database.

## What v1.5.3 adds

### `monthly_votes`

Each row represents one equal-weight vote from one account for one plugin during one monthly period.

The browser is not granted direct table access. This avoids exposing voter identities and prevents users from bypassing the three-vote limit or monthly cutoff.

### Public/community RPCs

- `get_monthly_voting_status()` — returns the current period, cutoff dates and whether voting is open.
- `get_monthly_top_plugins(date)` — public aggregate Top 3 for one month.
- `get_monthly_top3_archive(integer)` — closed-month Top-3 archive.
- `get_plugin_monthly_awards(text)` — permanent closed-month Top-3 finishes for one plugin.

### Authenticated ballot RPCs

- `get_my_monthly_votes()` — returns only the current user's ballot.
- `set_monthly_votes(text[])` — atomically replaces the current user's ballot with 0–3 unique plugin IDs.

## Official cycle

PLUGIN MATCH uses `America/Santiago` as the authoritative monthly calendar:

- **1–25:** voting open.
- **26–end of month:** voting locked; results are official.
- **1st of next month:** a new ballot starts automatically.

Past periods cannot be modified by normal browser users, so historical Top-3 awards remain stable.

## Test sequence

1. Run `supabase-schema-v1.5.3.sql`.
2. Launch `START-STABLE-PREVIEW.bat`.
3. Open Home and confirm **TOP 3 · PLUGINS DEL MES** appears.
4. While signed out, click the voting button and confirm PLUGIN MATCH opens Sign In.
5. Sign in and choose three different plugins.
6. Click **GUARDAR MIS VOTOS** and verify the Home ballot shows all three selections.
7. Reopen the ballot, remove one plugin, add another and save again.
8. Refresh the page and confirm your ballot persists from Supabase.
9. Open one selected plugin module and verify **TU VOTO ✓** appears.
10. Use **QUITAR DE MIS 3** on the module and confirm Home updates after reload.
11. Sign into the same account in another browser/device and verify the same three-vote ballot is restored.
12. Use a second account to add votes and verify aggregate vote totals/ranking change without exposing who voted.

## Historical awards

No archive appears until at least one month has closed. Once a new month begins, the previous month's Top 3 will automatically appear in the Home archive and on the winning plugin modules as permanent Top-3 badges.

## When you publish new plugins later

v1.5.3 seeds the voting registry with the **111 public modules included in this release**. This is intentionally server-side so a user cannot forge a fake plugin ID through the browser console.

When a future PLUGIN MATCH release adds new public modules, add those module IDs to `public.monthly_vote_candidates` as part of that release's migration. The current build already contains all plugins visible in its bundled public catalogue.

This can later be folded into the private admin/publishing workflow when the Community Hub moderation/admin layer is built.
