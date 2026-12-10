# PLUGIN MATCH v1.5.4 — Community Ratings

Baseline estable: v1.5.3.1 + Community Ratings. La valoración editorial sigue controlada por Studio; la comunidad usa un sistema independiente de 1–5 estrellas respaldado por Supabase.

# PLUGIN MATCH — v1.5.3 Top 3 Plugins del Mes

v1.5.3 builds directly on the stable v1.5.2.1 Threaded Replies release and introduces PLUGIN MATCH's first recurring community ranking.

## What is new

- Community **Top 3 Plugins del Mes** on Home.
- Up to **3 equal votes per authenticated account**; no 3/2/1 weighting.
- Users may change their ballot while voting is open.
- Official voting window: **1st–25th of each month**, using the PLUGIN MATCH calendar in `America/Santiago`.
- From the 26th onward, that month's ranking is frozen as the official result.
- Public ranking exposes only aggregate vote counts — never voter identities.
- Voting modal with catalogue-wide search and three visible ballot slots.
- Plugin modules include a compact monthly-voting panel.
- A module can show **TU VOTO**, current Top-3 position and vote count.
- Closed-month Top-3 finishes become permanent module awards such as `TOP 1 · DIC 2026`.
- Home includes a rolling archive of up to six closed monthly Top-3 results once historical months exist.
- Guests can see results but must sign in to vote.
- Existing account, cloud library, comments, replies, reactions and reporting systems remain unchanged.

## Required Supabase step

Existing v1.5.2.1 users who already applied the reply-recursion hotfix only need to run:

`supabase-schema-v1.5.3.sql`

once in **Supabase → SQL Editor**.

See `SUPABASE-SETUP-v1.5.3.md` for the test sequence.

## Reply hotfix included

The packaged `supabase-schema-v1.5.2.1.sql` now includes the reply-recursion correction at the end for future clean installations. The standalone `supabase-hotfix-v1.5.2.1-reply-recursion.sql` is also retained for reference.

## Voting model

The database is authoritative for the voting window and uses Chile time. Browser clocks cannot reopen or extend voting. Direct access to raw `monthly_votes` rows is denied to public browser roles; voting and rankings are exposed through scoped Supabase RPC functions.


## v1.5.4.3 — Family Thumbnail Crop Fix
Home uses dedicated wide thumbnail assets for LIMITADORES, PREAMPS / EQ and OTROS to remove the large empty source-image canvas. No database changes.
