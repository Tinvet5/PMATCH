# Supabase setup — PLUGIN MATCH v1.6.0 Cloud Studio

This migration is incremental. It assumes the existing PLUGIN MATCH Supabase project already contains the v1.5.x account, library, community, monthly-voting and community-rating schema.

## 1. Run the v1.6.0 migration

Open **Supabase → SQL Editor → New query** and run the entire file:

`supabase-schema-v1.6.0.sql`

Expected result: **Success. No rows returned.**

The migration creates:

- `studio_admins`
- `plugin_modules`
- `plugin_module_versions`
- Cloud Studio RPC functions
- public cloud-catalogue RPC
- public Storage bucket `plugin-media`
- admin-only Storage write/list/delete policies

## 2. Promote your existing PLUGIN MATCH account

Use the email address of the account that should own Studio. You can either open `promote-studio-admin.sql` or run the query below, replacing the placeholder email:

```sql
insert into public.studio_admins (user_id, role, active)
select id, 'owner', true
from auth.users
where lower(email) = lower('YOUR-PLUGIN-MATCH-LOGIN@EXAMPLE.COM')
on conflict (user_id)
do update set
  role = 'owner',
  active = true,
  updated_at = now();
```

Do not add the account password, publishable key, Resend key, Supabase secret key or service-role key to this query.

You can verify the promotion with:

```sql
select
  sa.user_id,
  sa.role,
  sa.active,
  u.email
from public.studio_admins sa
join auth.users u on u.id = sa.user_id;
```

## 3. Deploy v1.6.0 to GitHub once

v1.6.0 changes application code, so this release itself must be deployed to GitHub Pages once.

After that deployment, normal module content changes can use:

**Studio → Guardar borrador cloud → Publicar cambios**

without another GitHub commit.

GitHub remains necessary only when changing the application itself (HTML/CSS/JavaScript/features), not when publishing plugin content.

## 4. First end-to-end test

1. Sign in to `plugin-match.com` with the promoted admin account.
2. The **DEV STUDIO** shortcut should appear.
3. Open Studio. The Cloud Studio gate should disappear after permission verification.
4. Select an existing module.
5. Change a harmless field such as one sentence in the description.
6. Click **Guardar borrador cloud**.
7. Refresh the normal live module in another tab. The old public version should still be visible.
8. Return to Studio and click **Publicar cambios**.
9. Refresh the live module. The new content should now be visible without a GitHub deployment.
10. Open **Historial** and confirm a `v1` publication exists.

## 5. Media test

1. In Studio choose a new PNG/JPG/WEBP image.
2. Click **Guardar borrador cloud**.
3. Studio should upload the embedded local image to the `plugin-media` bucket and replace the draft image source with a Supabase public URL.
4. Publish the module.
5. Verify the live module and catalogue thumbnail load the cloud image.

The bucket currently limits individual images to 10 MB and accepts PNG, JPEG and WEBP.

## 6. Unpublish test

Use a test module where possible.

1. Publish the module.
2. Click **Despublicar**.
3. Refresh the public catalogue.
4. The module must remain hidden even if an older static GitHub copy exists.
5. Republish from Studio to bring it back.

## 7. Version rollback test

1. Publish one version.
2. Make another change and publish again.
3. Open **Historial**.
4. Restore v1 as a draft. The live site should remain on v2.
5. Publish the restored draft. It becomes v3; v1 and v2 remain in history.

## Security model

- The frontend uses only the existing Supabase publishable key.
- Direct browser access to `plugin_modules`, `plugin_module_versions` and `studio_admins` is revoked.
- Admin mutations go through scoped RPC functions that check `auth.uid()` against `studio_admins`.
- Storage writes are protected by RLS and the same admin check.
- Public visitors receive only published module content and unpublish tombstones through `get_cloud_catalog_state()`; private drafts are never returned to guests.


## v1.6.0.1 note
The packaged `supabase-schema-v1.6.0.sql` includes the Cloud Studio `plugin_id` ambiguity fix. Existing v1.6.0 databases can instead run `plugin-match-v1.6.0.1-cloud-studio-plugin-id-hotfix.sql` once.
