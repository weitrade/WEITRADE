# Clerk tenant isolation checks

## What each command verifies

- `npm run test:db` replays the migrations in PGlite with local claim fixtures.
- `npm run test:db:clerk` verifies the dedicated development Seller B identity using the Clerk backend SDK, revokes its temporary session and uses its subject for local tenant checks. It reads the development Clerk secret and Seller B email from ignored .env.local. This identity has external ID `weitrade-rls-seller-b`. All application roles, other identities and fixtures in this run are local.
- `npm run test:rls:live` runs through the Supabase Data API using Clerk session tokens and a publishable key. Exit 2 means blocked configuration or missing fixtures. Exit 1 means a failed assertion, service error or failed session cleanup. Review the summary for optional checks skipped even on exit 0.

## Isolated staging requirements

Use .env.staging.example as the template for .env.staging.local. The live runner reads that file in preference to .env.local. Set WEITRADE_TEST_PROJECT_REF to the independent staging project reference and use its matching standard Supabase URL. The documented production project is excluded. Keep all local keys and session IDs private. Never put them in a report.

The project needs all ordered migrations, including Clerk actor defaults and shop asset metadata visibility, both Storage buckets and Clerk third-party authentication configured for the same development instance. A verified Clerk session must have the authenticated role and resolve to the same text subject via current_app_user_id. Legacy Supabase Auth UUIDs cannot substitute for Clerk subjects.

The isolated project is `weitrade-staging` in the Weitrade Staging organization. Its reference is `xbtpwcdtdzyxabehuwad`. Always use an explicit staging target for CLI operations. The repository's default link is production. The live runner may reuse the two development Clerk keys from .env.local but never takes the Supabase URL or publishable key from that file.

Use separate, dedicated development Clerk identities. Each must already have a matching profile and customer role in staging. App sign-in normally bootstraps these. Never grant test privileges to real users.

| Identity | Additional staging fixtures |
| --- | --- |
| Customer A | No elevated role. Buyer of the order below. |
| Seller A | Approved seller with a draft or pending review shop. |
| Seller B | Approved seller with a private shop, product and order in the same shop. An existing order can be retained when the shop becomes private. |
| Manager | Manager membership on Seller B’s shop only. |
| Staff | Staff membership on Seller B’s shop only. |
| Admin | Admin role, no shop memberships, enrolled second factor. |

Set the three Seller B fixture IDs in the template. The runner verifies ownership, membership and positive reads before checking denials. Role scenarios cover shop, product, customer profile, order, entitlement, invalid update and privileged operation boundaries. The invalid updates rely on staging constraints. No application role changes are requested for existing users.

The SDK creates temporary development sessions and revokes them in a finally block. The configured isolated fixture uses an automated password and TOTP challenge for the dedicated development identity with external ID `weitrade-rls-admin`. Its two test-only factors live together in the ignored staging file. Never reuse these credentials for personal or production accounts. The runner verifies the signed second-factor claim and independently checks the database gate.

For manual MFA instead, complete MFA in the development app and set WEITRADE_TEST_ADMIN_MFA_SESSION_ID locally to that active session ID. This takes precedence over automated enrollment credentials. The runner leaves manually verified sessions open. End them after testing.

## Optional media checks

Set the approved shop and published product fixture IDs for positive public reads and signed image checks. Enable WEITRADE_LIVE_UPLOAD_CONSENT=yes only in disposable staging to test uploads, overwrites and deletion in shop-assets. Inspect residual probe objects after an interrupted run.
