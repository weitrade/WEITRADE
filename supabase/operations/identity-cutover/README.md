# Weitrade identity cutover

Operator-run companion to the 22-migration schema. The SQL lives outside automatic migrations so an ordinary deploy cannot invent links or assign a real administrator. The harness is strictly local. Never use its synthetic subjects or approvals as input to a real cutover.

## Repeat the rehearsal

From the repository root with Node 24 and installed dependencies, use a trusted, extracted copy of the portable backup. Keep the key separate. Run on an isolated machine with access to the sensitive snapshot.

```sh
node supabase/operations/identity-cutover/rehearse.cjs "/secure/recovery.key" "/restore/production.wtb"
```

This reads a key file and authenticated ciphertext, reconstructs the December 23 snapshot in memory with PGlite and managed-schema adapters, applies the five pending files and commits the baseline. It generates synthetic one-to-one links, tests invalid inputs and commits a successful mapping. It compares every public row with its expected substitutions based on the original foreign keys, tests access using simulated JWT claims and reverses the committed change. Require exit code zero. No hosted connection or plaintext export is used.

The local run verified four profiles including one administrator, 24 public tables, five orders and 517 restored rows across 65 tables. There were no product images or stored objects. Synthetic Storage rows test folder isolation. This does not validate an issuer, actual enrollment, a live token, hosted permissions or the contents of a Storage bucket.

## Preconditions for a future authorized cutover

1. Establish a maintenance window. Freeze app, RPC, Auth, Storage and worker writes before the five pending migrations. Prevent legacy token use and new sign-ups. Capture a fresh encrypted recovery point, verify restore and compare the target schema and triggers with this rehearsal. Stop on drift. Run the five migrations in order and keep traffic closed.
2. Independently establish control of both accounts. Verify the Clerk instance and subject using trusted server-side records and an authenticated linking challenge or supervised identity recovery. Require confirmed matching primary email as a secondary check. Never trust user-editable metadata, a browser-submitted subject, email alone or row ordering. Verify every administrator separately with a fresh second factor, a reviewer and recovery access. Legacy MFA enrollment does not transfer. Resolve aliases, multiple identities, shared emails or missing accounts manually before attempting this operation.
3. Use a trusted direct migration-owner session with the necessary DDL privileges and access to Auth and Storage. Avoid session pooling. Keep logs and error details private. Stop on the first SQL error and issue ROLLBACK. Preserve an encrypted, access-controlled record of approvals apart from source control. No client needs journal access.

## Transaction

Run prepare.sql, then bind the following statement once per approved pair through the same connection. Pass a canonical lowercase trimmed verified email. The fourth parameter attests independent verification. The fifth must be true for every existing admin and false for everyone else. SQL checks consistency but cannot authenticate operator attestations.

```sql
insert into pg_temp.approved_links
  (legacy, clerk_id, verified_email, identity_verified, admin_mfa_verified)
values ($1::uuid, $2, $3, $4, $5);
```

Run apply.sql in that transaction. It locks the public tables, requires complete coverage and refuses conflicting references or affected media. It temporarily suppresses application triggers during ID-only updates to avoid generating new events or changing timestamps. FK checks and RLS stay enabled. The private journal preserves attribution for immutable audit and review rows. Keep it outside exposed schemas. Old Auth records remain unchanged.

Check all row substitutions, ownership, trigger state, admin set and policy visibility before explicit COMMIT. Otherwise ROLLBACK. Keep writes frozen after commit while testing read-only access with actual signed tokens for the intended issuer, including the mapped admin with and without MFA and unrelated tenants. Verify the legacy token path is closed. Avoid profile bootstrap calls during these read-only checks. Reopen only after sign-off.

The unique normalized profile email index, Clerk-only ID check and existing profile primary key prevent collisions. The fallback email user@weitrade.rw is rejected. Require verified email at enrollment. The existing profile RPC accepts caller-supplied email, so an email collision is a reason for review, never evidence of ownership. Distinct aliases and duplicate external Clerk accounts require provider-side controls.

## Reverse the committed mapping

Keep traffic closed. Use reverse.sql in a fresh owner session with the same timezone and formatting settings. Verify counts, original UUID ownership and trigger state, then explicitly COMMIT or ROLLBACK. The script refuses changed public row contents or affected media and checks the original public data digest before removing the journal. It cannot detect external provider changes, sequence-only changes or schema drift. Never override a failed check. Preserve recent writes and reconcile against the verified backup in isolation.

Reversal restores the state immediately after migration 22. It does not undo the five schema migrations or switch the application back to Supabase Auth. Keep traffic closed until the identity and application versions are compatible. Returning to the original 17-migration deployment requires its separate recovery procedure.
