# PLUGIN MATCH v1.5.3.1 — Vote Save Hotfix

- Replaced the modal's fragile direct `GUARDAR MIS VOTOS` click binding with a delegated handler that survives modal DOM recreation.
- Added an explicit saving state and protection against duplicate submissions.
- Added visible in-modal success/error feedback in addition to the existing toast.
- Added console logging for failed Supabase vote saves so database/RPC errors are no longer silent during testing.
- No Supabase schema migration is required beyond the corrected v1.5.3 schema.
