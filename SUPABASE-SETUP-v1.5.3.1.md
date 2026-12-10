# Supabase setup — v1.5.3.1

No new SQL migration is required for this hotfix.

Requirement: the corrected `supabase-schema-v1.5.3.sql` from the FIXED v1.5.3 release must already have been run successfully.

Test:
1. Sign in.
2. Open Top 3 voting.
3. Select up to three plugins.
4. Press GUARDAR MIS VOTOS.
5. The button must immediately change to GUARDANDO… and the modal must show a status message.
6. On success the modal closes and the Home ballot updates.
7. On failure the modal remains open and displays the actual error message.
