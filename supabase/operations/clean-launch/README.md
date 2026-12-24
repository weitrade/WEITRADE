# Clean launch rehearsal

Use a fresh, isolated database. Treat all four historical accounts and their associated data as fixtures. Never run the legacy mapping, import the backup, delete the existing project, or reuse staging identities for this path. Retain the encrypted backup separately. No hosted actions are part of this rehearsal.

From the repository root run `node supabase/operations/clean-launch/rehearse.mjs`. It uses disposable PGlite with Auth and Storage adapters, local migrations and synthetic claims. It checks initial emptiness, a customer-only bootstrap, failed approvals, direct self-promotion denial, rollback, an audited grant, repeat prevention and RLS before and after simulated loss of MFA. It does not issue or verify real tokens or exercise a recovery code. The local approval values are test inputs only.

## Future launch gates

1. Wait for confirmation of the exact owned domain. Verify DNS control and review [Clerk production deployment](https://clerk.com/docs/guides/development/deployment/production). Use a separate production instance, production-only secrets and an isolated fresh Supabase target. Confirm plan capacity first. Keep both existing databases unchanged. No DNS, traffic or key switch until separately approved.
2. Keep registration and access restricted to the intended administrator until checks pass. Configure verified primary email, authenticator application and backup codes. Keep admin MFA enforced in both app and database. Restrict allowed origins and redirects to approved production addresses. Trust only the intended production Clerk issuer for third-party authentication. Confirm the authenticated role and subject claims. Never import dev users, credentials, sessions or example domains.
3. Apply the 22 reviewed migrations in order to the empty target. Confirm encrypted recovery capability, migration history, RLS, grants and Storage policies. Require zero Auth users, objects and marketplace activity. Keep workers and general writes paused.
4. Independently verify the named administrator through an established business channel. Have the owner verify their real primary mailbox, enroll TOTP privately and sign in from a fresh session. Check the production Clerk record for an active, unlocked account, verified primary email, correct subject and enrolled TOTP. Verify the signed token against the expected issuer and authorized party, check its subject against the provider record, and require fresh second-factor assurance. Never rely on a profile email or a client-supplied claim as proof.
5. Before granting privileges, have the owner save backup codes privately in independent secure storage and test a fresh sign-in with one backup code. Confirm the same Clerk subject, retire the used code, secure replacement codes and repeat a fresh TOTP sign-in. Check the official [Clerk recovery guide](https://clerk.com/docs/guides/secure/mfa-recovery). Independently verify the authorized recovery operator can access the provider dashboard. Never record code values, QR images, seeds, passwords or tokens in tickets. If recovery fails, stop.
6. Let the verified subject initialize its normal customer profile exactly once. Confirm only that subject, customer grant and creation audit exist. Record evidence and reviewer in a restricted approval ticket with a UUID. The operator checks identity against the provider directly. The SQL flags are attestations, not provider verification.

## One-time operator transaction

Use a dedicated trusted owner connection, no pool or JWT context, and stop on the first error. Run prepare.sql. Bind the subject, normalized verified email, unique ticket UUID and three reviewed booleans in this same transaction using driver parameters.

```sql
insert into pg_temp.launch_approval
  (subject,email,ticket,ownership_verified,totp_verified,recovery_tested)
values ($1,$2,$3,$4,$5,$6);
```

Run grant.sql. Check the single administrator, retained customer role and role.granted audit entry with the matching ticket. Explicitly COMMIT only on success. Otherwise ROLLBACK. Never expose this transaction as a client RPC. The grant assumes a dedicated empty launch target. Stop and investigate any unexpected rows.

Before opening traffic, test anonymous denial, unrelated user denial, low-assurance denial and verified admin access in the application and database. Recheck after session revocation and fresh authentication. Verify the protected console and audit trail. Keep a clean recovery point before opening access.

## Recovery boundaries

Before commit use ROLLBACK. After commit, if verification fails keep the fresh target offline and revoke affected sessions. Rebuild a separate clean target after investigation if no live writes have occurred. Do not erase the audit log or demote the sole administrator as a recovery shortcut. After launch, recover the original subject using the vetted provider process, revoke compromised sessions, re-enroll factors and verify a fresh MFA session. If the subject changes, stop for independent ownership review. Never transfer admin rights by matching email alone.
