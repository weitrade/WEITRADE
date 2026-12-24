# Supabase migration reconciliation — Weitrade

> **Historical record only.** The [23 December 2026 read-only audit and recovery plan](production-readiness.md) supersedes this document. Production records migrations 1–17. Do not execute the repair or replay instructions below.

Status: **safety stop**. No remote migration, repair, push or data change was
applied. The remote project was inspected read-only. Remote history does not
match local migrations, so nothing has been replayed or repaired.

Target identified through the authenticated Supabase CLI: the single production
project visible to the CLI account (`qegsvkdnyannxheauasx`). Do not link, repair
or push to this project without the owner's explicit approval after the backup
and SQL audit are reviewed.

## 1. Migration-by-migration reconciliation matrix

Status definitions:
- **Observed present, verification pending** — API types show the expected core
  objects, but constraints, indexes, triggers, policies, grants and function
  bodies still need `scripts/sql/remote-audit.sql` proof.
- **Absent** — the expected objects are missing from the remote public schema
  types.
- **Unknown** — storage objects are not included in generated public types and
  need the SQL audit.

| Version | File | Complete expected effects | Remote evidence/status | Repair candidate? |
| --- | --- | --- | --- | --- |
| `20261219000100` | `foundation_schema.sql` | 6 tables (`profiles`, `user_roles`, `seller_profiles`, `shops`, `shop_members`, `audit_logs`), 4 enums (`app_role`, `seller_status`, `shop_status`, `shop_member_role`), 9 indexes, 8 functions, 12 triggers (including 2 on `auth.users`), constraints. | Tables and enums observed in remote types. **Observed present, verification pending** for columns, constraints, indexes, triggers and functions. | Only after audit proves every 001 effect matches. |
| `20261219000200` | `foundation_rls_policies.sql` | RLS enabled on 6 tables; 20 policies; 4 identifier-taking helpers; `guard_user_role_changes` trigger; `submit_shop_for_review(uuid)`; legacy 2-arg `admin_set_shop_status`/`admin_set_seller_status`; table/column grants and revokes. | Foundation tables, legacy 2-arg RPCs and `submit_shop_for_review` observed. **Observed present, verification pending** for policies, grants, revokes and trigger. | Only after audit proves every 002 effect matches. |
| `20261219000300` | `phase1_1_self_scoped_helpers.sql` | 4 self-scoped helpers; 19 policies replaced to use them; identifier-taking helpers revoked from `public`/`anon`/`authenticated`; helper grants/comments. | Self-scoped helpers observed. **Observed present, verification pending** for policy predicates and privilege revokes. | Only after audit proves every 003 effect matches. |
| `20261219000400` | `phase2_seller_shop_fields.sql` | 2 tables (`shop_review_notes`, `seller_review_notes`); 14 new columns on `shops`/`seller_profiles`; constraints; 2 indexes; 2 review-note policies; 3 replaced functions plus 3-arg moderation RPCs; column/function grants. | Phase 2 columns, tables and functions **Absent** from remote types. | No. Apply forward after review. |
| `20261219000500` | `phase2_shop_media_storage.sql` | Guarded `shop-assets` bucket (public read, 2.5 MiB, PNG/JPEG/WebP) and 3 seller-folder storage policies. | Storage not visible in public types. **Unknown**; confirm with SQL audit. | No. Replay is planned after the audit confirms missing 004–010 effects; 005 is idempotent and 008 supersedes its policies. |
| `20261219000600` | `add_changes_requested_status.sql` | Enum value `seller_status = changes_requested`. | Remote `seller_status` has only `pending`, `approved`, `suspended`, `rejected`. **Absent**. | No. |
| `20261219000700` | `add_draft_seller_status.sql` | Enum value `seller_status = draft`. | Remote `seller_status` lacks `draft`. **Absent**. | No. |
| `20261219000800` | `phase2_application_workflow.sql` | 19 workflow columns on `seller_profiles`; defaults (`seller_status = draft`, `shop_brand_color = forest`, `current_step = 1`); 17 check constraints; unique partial `seller_profiles_shop_slug_key`; column grants; seller edit policy; replaced helpers/RPCs; 3 storage own-folder policies. | Workflow fields, `shop_slug_available` update and `submit_seller_application` **Absent** from remote types. Storage **Unknown**. | No. |
| `20261219000900` | `admin_security_audit.sql` | 4 enriched `audit_logs` columns; 3 constraints; correlation index; `current_session_is_aal2()`; replaced audit triggers; AAL2 checks on both 2-arg and 3-arg moderation RPCs; execute grants/revokes. | Enriched audit columns and `current_session_is_aal2` **Absent**; remote legacy moderation RPCs are the pre-009 versions. | No. |
| `20261219001000` | `security_and_role_remediation.sql` | `current_user_is_aal2_admin()`; 19 AAL2-admin policy replacements; role hardening (`sync_seller_role`, `guard_user_role_changes`); `user_roles_audit_changes` trigger; `audit_user_role_change()`; `admin_set_user_role`; stricter `resubmit_seller_application`; grants/revokes. | `current_user_is_aal2_admin`, `admin_set_user_role` and current resubmit version **Absent** from remote types. | No. |

### Final expected object inventory after 010

- **Tables**: 6 foundation tables + `shop_review_notes` + `seller_review_notes` = 8, all with RLS enabled.
- **Public policies**: 22 (profiles 2, user_roles 4, seller_profiles 3, shops 6, shop_members 4, audit_logs 1, shop_review_notes 1, seller_review_notes 1).
- **Storage policies**: 3 (`authenticated users upload/update/delete own folder`) with names prefixed `Weitrade shop assets:`; old seller-only policy names from 005 must be gone.
- **Functions**: 30 signatures including both 2-arg and 3-arg moderation RPC overloads, `current_session_is_aal2`, `current_user_is_aal2_admin`, `admin_set_user_role`, and internal trigger/helper functions.
- **Enums**: `seller_status` has `pending`, `approved`, `suspended`, `rejected`, `changes_requested`, `draft`; `shop_status` has `draft`, `pending_review`, `approved`, `active`, `rejected`, `changes_requested`, `suspended`, `closed`.
- **Indexes**: 13 migration-defined indexes, including unique partial `seller_profiles_shop_slug_key` on `seller_profiles(shop_slug) where shop_slug is not null`, review-note timelines and `audit_logs_correlation_id_idx`.

## 2. SQL audit coverage (`scripts/sql/remote-audit.sql`)

The audit is read-only and covers every local migration:

| Audit section | Covers |
| --- | --- |
| 1. Migration history | `supabase_migrations.schema_migrations` rows. |
| 2. Tables | All public tables. |
| 3. Columns | Columns, types, nullability, defaults for all 8 app tables. |
| 4. Constraints | PK, unique, foreign key and check constraints. |
| 5. Indexes | All indexes on app tables (including partial/unique). |
| 6. Enums | Every enum value and sort order. |
| 7. Functions | Exact identity arguments, return type, `SECURITY DEFINER`, `proconfig` (`search_path`), volatility. |
| 8. Triggers | Public, auth and storage triggers with timing/events/action. |
| 9. RLS | Enabled/forced flags and policies in public + storage. |
| 10–11. Table and column grants | API role grants, including protected columns. |
| 12. Function privileges | Execute grants with exact signatures, including `PUBLIC`. |
| 13. Storage | `shop-assets` bucket settings and storage policies. |
| 14. Row counts | Foundation production rows for backup protection. |

## 3. Post-migration verification (`scripts/sql/post-migration-verify.sql`)

The post-migration script is read-only and validates all important Phase 2 and
security objects: required tables/RLS flags, every Phase 2 column with defaults,
constraints, indexes, enum values, all 30 function signatures with
`SECURITY DEFINER`/`search_path`, all triggers, full policy predicates, table and
column grants, zero protected-column writes for `authenticated`, function
execute privileges with exact signatures, storage bucket and 005/008 storage
policies, and final migration history.

## 4. Destructive or conflicting SQL in migrations 004–010

No `DROP TABLE`, `DROP COLUMN`, `DROP TYPE`, `TRUNCATE`, `DROP SCHEMA` or
migration-time bulk `DELETE` exists in 004–010.

| Migration | Risk review |
| --- | --- |
| `004` | Additive columns/tables/constraints/indexes/policies/functions. New `not null` columns have defaults (`country = 'RW'`, `brand_color = 'forest'`); existing remote rows (`seller_profiles`, `shops` = 0) satisfy them. Policy replacement is idempotent. |
| `005` | Guarded bucket upsert (`on conflict do update`) changes bucket settings to expected values; policies are `drop policy if exists` + create. No row data deleted. |
| `006` / `007` | `alter type ... add value if not exists` only. Separate migrations commit enum values before later references. |
| `008` | Additive columns/constraints/grants; changes `seller_status` default to `draft` (no data rewrite). Unique partial index on new column with all-null existing values cannot conflict. Replaces 3 storage policies with own-folder policies. |
| `009` | Adds `audit_logs.correlation_id not null default gen_random_uuid()` (backfills existing rows safely), nullable `reason`/states, check constraints (satisfied by defaults/null), replaces triggers and moderation RPCs with AAL2 checks. Behavior conflict: existing admin sessions at AAL1 are rejected; this is intended. |
| `010` | Replaces policies/functions, adds role audit trigger and admin RPC. Behavior changes: seller edits are blocked while status is `pending` (allowed states are `draft`, `approved`, `rejected`, `changes_requested`); role changes require AAL2; self-admin removal and last-admin removal are blocked. No migration-time row deletion; `delete from public.user_roles` occurs only inside runtime `sync_seller_role` and `admin_set_user_role` after checks. |

Baseline `001`–`003` must never be replayed: `001` uses `CREATE TYPE`/`CREATE
TABLE` without `IF NOT EXISTS`, so replay would fail on existing objects.

## 5. Repair rule and proposed commands (NOT YET RUN)

**Repair only after audit proves complete equivalence.** A migration may be
recorded as applied only when its complete effect set is verified present:
tables, columns, constraints, indexes, enums, triggers, policies, grants/revokes
and exact function signatures/bodies for that version.

- If `001`, `002` and `003` **all** match completely, the only proposed history
  repair is:
  ```bash
  npx supabase migration repair --status applied --remote=qegsvkdnyannxheauasx \
    20261219000100 20261219000200 20261219000300
  ```
  This command changes only migration history rows; it does not change schema.
- If any of `001`–`003` is only partially present or differs, **STOP** and write
  a forward-only corrective migration. Do not repair or replay `001`–`003`.
- Do **not** repair `004`–`010`. They are the missing forward migrations.
- Before pushing, the audit must also confirm `004`–`010` effects are absent
  from production. If any Phase 2/security object is already present, stop and
  reconcile with new forward SQL instead of replaying those versions.

## 6. Expected dry-run result

Current read-only dry run (already observed, no push):
- `npx supabase db push --dry-run --remote=qegsvkdnyannxheauasx` lists **all 10**
  migrations because history is empty. Do not push from this state.

After the approved, verified repair of `001`–`003`, the dry run must list
**only these 7 migrations**:
`20261219000400`, `20261219000500`, `20261219000600`, `20261219000700`,
`20261219000800`, `20261219000900`, `20261219001000`.

Any other list means stop and review. Do not apply until the owner approves the
dry-run output and the backup is verified.

## 7. Remote observations and outstanding risks

- Remote types showed foundation tables/enums, self-scoped helpers from 003 and
  legacy 2-arg moderation RPCs, but no `brand_color`, `opening_hours`,
  `category`, Phase 2 seller fields, enriched audit columns, review-note tables,
  `shop_slug_available`, `current_user_owns_seller_profile`,
  `submit_seller_application`, current `resubmit_seller_application`,
  3-arg moderation RPCs, `current_session_is_aal2`,
  `current_user_is_aal2_admin` or `admin_set_user_role`.
- Production row estimates: `profiles` 2, `user_roles` 3, other foundation
  tables 0. Do not delete or reset production data.
- Backups: WALG enabled, PITR disabled, no backup timestamp shown. Create and
  verify a backup/export before any remote change.
- `supabase db dump` could not run because Docker is not installed. Trigger,
  policy, grant, constraint and storage proof requires the owner to run
  `scripts/sql/remote-audit.sql` in the Supabase SQL Editor.
- Storage bucket/policy state is unproven until the SQL audit runs.
- Live RLS/auth/OAuth/email/storage verification still needs test accounts,
  fixtures, TOTP secret, SMTP/CAPTCHA and OAuth credentials on a test project;
  see `docs/live-security-testing.md`.
- The compromised secret key must be revoked/rotated manually in the Supabase
  dashboard by the owner. Do not paste secrets or the database password into
  this repository or Freebuff.

## 8. Owner instructions (in order)

1. Revoke/rotate the exposed Supabase secret key in the Supabase dashboard and
   set the new publishable key in local/deployment environment variables.
2. Create and verify a database backup or export. Confirm it can be restored.
3. Run `scripts/sql/remote-audit.sql` in the Supabase SQL Editor as owner. Save
   the full output.
4. Use the audit output to check every row of the matrix in section 1. Especially
   verify `001`–`003` constraints, indexes, triggers, policies, grants/revokes,
   function bodies/signatures and `search_path`, plus the absence of `004`–`010`
   effects (including storage bucket settings).
5. Confirm the production row counts and decide whether any existing data needs
   a protected snapshot.
6. If `001`–`003` are fully equivalent and `004`–`010` are absent, approve the
   history repair command in section 5. If anything differs, stop and request a
   forward corrective migration.
7. Run `npx supabase db push --dry-run --remote=qegsvkdnyannxheauasx` and confirm
   it lists only `004`–`010`. Save the output.
8. Stop and get owner approval. Only then apply `004`–`010` (for example with
   `npx supabase db push --remote=qegsvkdnyannxheauasx` after interactive
   `supabase login`/`link` if preferred).
9. Run `scripts/sql/post-migration-verify.sql` and compare every result with the
   expected inventory. Run `NOTIFY pgrst, 'reload schema';` only if objects exist
   in SQL but the API cache is stale.
10. Configure test accounts/fixtures on a separate test project, then run
    `npm run test:rls:live` including the consent-gated storage checks.
