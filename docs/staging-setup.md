# Weitrade staging setup and production deployment guide

This document prepares a safe staging environment and a production deployment
sequence. It does not change any database or credential. Creating a staging
Supabase project may incur cost: get the owner's approval first.

## 1. Confirmed production project reference

- Linked project ref: `qegsvkdnyannxheauasx`
- Org: `syoyrybrtwcejktmltxn`
- Name: `weitradegroupe@gmail.com's Project`
- Region: Central Europe (Zurich)
- Postgres: 17.12.0.010
- Linked through: `supabase/.temp/linked-project.json` (gitignored)
- Remote migration state: through `20261219001000_security_and_role_remediation.sql`
- Pending migrations (NOT applied remotely):
  - `20261221000100_phase3_product_catalogue.sql`
  - `20261221000200_phase3_product_assets_storage.sql`

## 2. Pending migration summary

### 20261221000100_phase3_product_catalogue.sql
- New enum: `product_status` (`draft`, `published`, `archived`, `suspended`).
- New tables: `products`, `product_images`.
- New triggers (6): `products_set_updated_at`, `products_set_created_by`,
  `product_images_validate_path`, `product_images_guard_published_last_image`,
  `products_audit_created`, `products_audit_status_change`.
- New functions (14): `set_product_created_by`, `is_valid_product_asset_path`,
  `validate_product_image_path`, `guard_published_product_image_delete`,
  `current_user_can_manage_shop_products`, `product_asset_is_public`,
  `current_user_can_view_product_asset`, `current_user_can_upload_product_asset`,
  `current_user_can_delete_product_asset`, `audit_product_created`,
  `audit_product_status_change`, `publish_product`, `archive_product`,
  `admin_suspend_product`, `admin_restore_product`.
- RLS policies: 4 on `products`, 5 on `product_images`.
- Grants: revoke all, then select/insert/update column grants; no DELETE on
  `products` for authenticated.
- No ALTER on existing production tables or policies.

### 20261221000200_phase3_product_assets_storage.sql
- Guarded: no-ops when `storage.buckets`/`storage.objects` are missing.
- Requires `storage.allow_any_operation`.
- Creates/updates private bucket `product-assets` (2.5 MiB, PNG/JPEG/WebP).
- Creates 4 storage policies on `storage.objects` for the new bucket.
- Existing `shop-assets` bucket and policies are untouched.

## 3. Existing backup coverage

Local backups (`.backup-*/`) are git-ignored and no longer committed; use Git history to recover earlier versions.

Covers:
- `src/` (app, components, config, lib, proxy, types, instrumentation)
- `supabase/` (config.toml, migrations incl. both pending, .temp CLI state)
- `scripts/` (check-env, verify-database, verify-rls-live, sql audits)
- `tests/unit/`
- `package.json`

Does NOT cover:
- Database data or schema state (no `pg_dump`; no PITR confirmed on remote).
- `.env.local` or any credentials (intentionally excluded).
- `docs/`, `README.md`, `AGENTS.md`, `next.config.ts`, eslint/postcss/tsconfig.
- `node_modules/`, `.next/` build output.
- Remote storage objects in `shop-assets` / `product-assets`.

Conclusion: the backup protects application code and migration SQL only. It does
not protect production data. Create and verify a database backup/export before
any remote change.

## 4. Production risks

- Remote migration gap: production is at `20261219001000`; Phase 2/3 features
  (seller application workflow, AAL2 admin, products) are not present remotely.
- Compromised key: `.env.local` header notes a compromised key pending
  replacement. Rotate in the Supabase dashboard; do not paste secrets here.
- Storage policies and RLS unverified on a real Supabase project (PGlite has no
  storage schema).
- Live RLS/auth/OAuth/SMTP/CAPTCHA/MFA not yet verified.
- No verified database backup/export or restore test.
- Admin MFA bootstrap is manual (SQL insert into `user_roles`).

## 5. Staging setup (safest method)

Recommended: create a separate Supabase project for staging. This isolates data,
storage, auth and RLS from production and allows destructive test probes.

Steps (owner approval required for project creation/cost):
1. Create a new Supabase project in the same or a nearby region.
2. Do not reuse the production project ref or credentials.
3. Link the CLI to the staging project in a separate working copy or by
   running `supabase link --project-ref <staging-ref>` in a staging clone.
   Keep the production link intact in this repository.
4. Apply all migrations: `supabase db push --remote <staging-ref>` after dry-run.
5. Configure Auth: site URL, redirect URLs, email confirmations, TOTP MFA.
6. Create storage buckets by running migrations (guarded, applies automatically).
7. Create test accounts and fixtures (section 6).
8. Set staging env vars in `.env.staging.local` (use `.env.staging.example`).
9. Run automated checks against staging: `npm run test:rls:live` with
   `WEITRADE_LIVE_UPLOAD_CONSENT=yes`.

Alternative (lower cost, Pro plan only): Supabase branching creates preview
branches tied to the production project. Use only for short-lived PR previews;
still avoid production data and run storage/RLS checks on a dedicated branch.

Never run `supabase db push` against the production project without explicit
owner approval and a verified backup.

## 6. Required test accounts

Use the [Clerk live testing guide](live-security-testing.md) and .env.staging.example. Stage isolated seller, customer, manager, staff and administrator identities using Clerk text subjects.

## 7. Live verification checklist

Run `npm run test:rls:live` plus manual checks:

RLS / tenant isolation:
- [ ] Seller A cannot read or update Seller B's private shop.
- [ ] Seller A cannot update Seller B's products.
- [ ] Customer cannot submit a different seller’s application (42501).
- [ ] Seller cannot call `admin_set_user_role` (42501).
- [ ] Admin at AAL1 is blocked from privileged RPCs (AAL2 required).
- [ ] Admin at AAL2 can run authorized RPCs (P0002 on zero UUID).
- [ ] Public users see only `approved`/`active` shops.
- [ ] Public users can read an approved/active shop by ID.

Storage / signed URLs:
- [ ] Customer cannot upload into Seller B's folder.
- [ ] Seller A can upload into own folder.
- [ ] Seller A can overwrite own object (upsert true).
- [ ] Seller A can delete own object.
- [ ] Seller A cannot overwrite or delete Seller B's object.
- [ ] Public signed URL works only for published products of approved/active shops.
- [ ] Bucket is private (anon cannot list objects).
- [ ] Product image path validation rejects invalid paths.

Seller authorization:
- [ ] Approved seller can create draft products.
- [ ] Seller cannot publish without name/description/price/image.
- [ ] Seller can publish and archive own products.
- [ ] Suspended products cannot be changed by seller.
- [ ] Product image delete blocked when it would leave a published product with no image.

Admin AAL2:
- [ ] Admin can suspend product with reason (5-500 chars).
- [ ] Admin can restore product with reason.
- [ ] Restore to published checks shop status and image presence.
- [ ] Audit rows created for product create/status change/suspend/restore.

## 8. Production deployment checklist

Pre-deployment:
- [ ] Rotate compromised key in Supabase dashboard; set new publishable key.
- [ ] Create and verify a database backup/export; confirm restore works.
- [ ] Run `scripts/sql/remote-audit.sql` in SQL Editor; save output.
- [ ] Verify 001-003 fully equivalent and 004-010 absent (incl. storage).
- [ ] Confirm production row counts; snapshot if needed.
- [ ] Get owner approval.

Migration repair + push (only after approval):
- [ ] If 001-003 fully equivalent: repair history for those three.
- [ ] Dry-run push; confirm it lists only 004-010.
- [ ] Save dry-run output; get owner approval.
- [ ] Apply migrations.
- [ ] Run `scripts/sql/post-migration-verify.sql`; compare to expected inventory.
- [ ] Run `NOTIFY pgrst, 'reload schema';` only if objects exist but API cache is stale.

App deployment:
- [ ] Set production env vars (publishable key, site URL).
- [ ] Run `npm run check`, `npm run test:unit`, `npm run test:db`, `npm run build`.
- [ ] Deploy app; purge CDN/build caches.
- [ ] Smoke test public routes, auth, seller onboarding, admin console.
- [ ] Verify admin MFA bootstrap and AAL2 flows.

Rollback considerations:
- Migrations are forward-only; there are no down migrations.
- Roll back app code via redeploy of previous build.
- Roll back DB via PITR/backup restore (confirm backup exists first).
- Do not attempt manual partial rollback of migration effects.
- If a migration fails mid-way, stop and assess; do not rerun blindly.

## 9. Environment variables (staging and production)

Required public:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL`

Optional server-only:
- `AUTH_GOOGLE_ENABLED`
- `AUTH_GITHUB_ENABLED`

Test accounts and fixtures are listed in .env.staging.example. Use only dedicated development Clerk identities.

Storage probes (staging only):
- `WEITRADE_LIVE_UPLOAD_CONSENT=yes`

## 10. Unresolved security concerns

- Compromised key rotation not yet completed (owner action).
- Production migration gap (Phase 2/3 not applied remotely).
- Storage RLS and signed URL policies unverified on real Supabase.
- Live RLS/auth/MFA/OAuth/SMTP/CAPTCHA not verified.
- No verified database backup or restore test.
- Admin bootstrap and MFA enrollment manual and untested live.
- Remote migration history repair not yet approved or run.
