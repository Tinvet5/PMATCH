# PLUGIN MATCH v1.6.0.1 — Cloud Studio SQL Hotfix

- Fixed PostgreSQL `plugin_id` ambiguity in `studio_save_draft()`.
- Applied the same preventive fix to `studio_publish_module()`.
- Replaced ambiguous `ON CONFLICT (plugin_id)` targets with explicit primary-key constraints.
- No frontend, content, account, community, voting, or rating behavior changed.
