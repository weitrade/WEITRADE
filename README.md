<<<<<<< HEAD
# Weitrade

Weitrade is a multi-vendor marketplace for independent Rwandan sellers and the customers who shop local. It is built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Supabase Auth/Postgres/RLS/Storage, and Zod.

**Current release: Phase 1 foundation + Phase 1.1 security hardening + Phase 2 seller onboarding, shop management, admin moderation and public storefronts, plus the security/auth/UX remediation (multi-role accounts, admin MFA/AAL2, audit trail, email verification and OAuth plumbing).**

## What works today

- Email/password accounts, email confirmation with resend cooldown, password reset, magic-link sign-in, Google/GitHub OAuth plumbing (hidden until enabled), profiles, cookie-based sessions, additive multi-role accounts and workspace guards for customers, sellers and administrators. One account can hold customer, seller and admin roles at once.
- Administrator console: overview metrics from real queries, shop and seller moderation, categories, store themes, administrators, roles, security events, activity and audit logs. Administrator pages and moderation RPCs require TOTP MFA (AAL2); role changes are audited and protected by a recent-code check where high risk. See [`docs/authentication-setup.md`](./docs/authentication-setup.md) for the manual provider, SMTP, template and CAPTCHA configuration.
- Multi-step seller onboarding on `/seller/onboarding`: apply, view review status and notes, edit, and resubmit after rejection. Seller approval, rejection, suspension and reinstatement are administrator-only and audited.
- Shop builder for approved sellers: create a private draft, edit it, check URL slug availability, upload a logo and cover image, choose an approved brand palette, add category, location, coordinates, opening hours and contact details, preview it privately, and submit it for review.
- Administrator moderation console: review shops and sellers, approve, request changes, reject, suspend, activate, close or reinstate with required reasons where applicable, plus append-only review history and audit trail.
- Public storefront at `/shop/[slug]` for approved + active shops, with brand-palette theming, shop story, location, contact details and opening hours. Catalogue areas are clearly labelled as coming in Phase 3.
- Seller dashboard with real application/shop counts, review outcomes and recent moderation activity.
- Preview mode: with no Supabase configuration, public pages render with a banner explaining that accounts, shops and admin data are off.

### Not implemented yet (future phases)

This release does not include product catalogues, cart, checkout, payments, MoMo/Airtel integrations, commissions, subscription billing, payouts, advanced analytics, chat or AI features. Those areas show roadmap notices instead. Do not begin Phase 3 without an explicit new request.

## Stack

- Next.js `16.5.3` (App Router, `src/proxy.ts`, Server Actions, Turbopack builds)
- React `19.3.1` + TypeScript strict mode
- Tailwind CSS v4, Manrope / DM Sans / Fraunces typography
- Supabase: Auth, Postgres with Row Level Security, Storage
- Zod 4 for shared client/server validation
- PGlite (`@electric-sql/pglite`) for local SQL verification
- Node's built-in test runner for unit tests

## Quick start

Requirements: Node.js 24+ and npm.

```bash
npm install
cp .env.example .env.local   # PowerShell: Copy-Item .env.example .env.local
# Fill in your Supabase project values in .env.local
npm run dev
```

Open `http://localhost:3000`.

### Preview mode (no Supabase project needed)

If `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` are missing or still the placeholders from `.env.example`, the app runs in preview mode. Public marketing pages work, while authentication, seller applications, shop management and moderation are unavailable and show configuration notices. Partial configuration (only URL or only key) is rejected by the environment guard instead of silently entering preview mode.

### Real Supabase setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (a publishable `sb_publishable_...` key; never a secret or `service_role` key) and `NEXT_PUBLIC_SITE_URL`. A legacy anon JWT may temporarily use `NEXT_PUBLIC_SUPABASE_ANON_KEY`, but do not set both key variables at once. See [`docs/deployment-configuration.md`](./docs/deployment-configuration.md).
3. Apply every file in `supabase/migrations/` in filename order using the Supabase CLI (`supabase db push`) or the SQL editor. Migration `20261219000500_phase2_shop_media_storage.sql` creates the public-read `shop-assets` Storage bucket and upload policies when the `storage` schema exists; `20261219000800_phase2_application_workflow.sql` widens upload access to applicant folders. Both safely no-op in plain PostgreSQL.
4. In Supabase Auth settings, set the Site URL to `NEXT_PUBLIC_SITE_URL` and add `<NEXT_PUBLIC_SITE_URL>/auth/callback` to the allowed redirect URLs so email confirmation links work.
5. Restart `npm run dev`.

#### Bootstrapping the first administrator

New sign-ups become customers automatically. Seller and admin roles are never self-assigned. After registering your own account, run the following once in the Supabase SQL editor (as the `postgres` owner):

```sql
insert into public.user_roles (user_id, role)
select id, 'admin'::public.app_role
from auth.users
where email = 'you@example.com'
on conflict (user_id, role) do nothing;
```

After that, all seller approvals and shop moderation should be performed through the admin UI, which uses audited database functions.

## Environment variables

Only public browser-safe values are needed. See `.env.example` for placeholders and [`docs/deployment-configuration.md`](./docs/deployment-configuration.md) for deployment details.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (used only with the matching public key). |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Standard public key.** Supabase publishable key (`sb_publishable_...`); RLS protects all data. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Temporary compatibility only: legacy anon JWT (`role: anon`). Do not set both key variables. |
| `NEXT_PUBLIC_SITE_URL` | Public origin for metadata and email-confirmation redirect links, e.g. `http://localhost:3000`. |

Optional server-only flags: `AUTH_GOOGLE_ENABLED=true` and `AUTH_GITHUB_ENABLED=true` (see [`docs/authentication-setup.md`](./docs/authentication-setup.md)).

An automated guard (`src/lib/supabase/env-guard.ts`, run by `scripts/check-env.mjs` and `src/instrumentation.ts`) rejects `sb_secret_` keys or legacy `service_role` JWTs in any `NEXT_PUBLIC_*` variable, invalid public keys, and half-configured public combinations. Error messages name variables only and never print values.

**Never commit `.env.local` or any real credentials.** Weitrade does not use a service-role key or privileged server client anywhere in application code. `.env*.local` and `.env` are ignored by `.gitignore`. If a secret key is ever exposed, revoke/rotate it in the Supabase dashboard immediately — removing a file is not enough. Rebuild and redeploy after rotating so old browser bundles are replaced.

## Verification commands

```bash
npm run check:env     # Reject secret keys in public env and validate Supabase config
npm run lint          # ESLint
npm run typecheck     # tsc --noEmit
npm run check         # lint + typecheck
npm run test:unit     # Node unit tests (env guard, validation, routing, theming, image checks)
npm run test:db       # Real migrations + RLS/RPC/storage-guard checks in PGlite
npm run test:rls:live # Prepared live authenticated RLS checks (skips until configured)
npm run build         # Production build (prebuild runs the env guard)
```

`npm run test:db` applies the actual SQL migrations to an in-process PostgreSQL (PGlite) with minimal Supabase stubs and runs 161 assertions covering schema, triggers, multi-role rules, AAL2 enforcement, tenant isolation, moderation flows and append-only audit logs. PGlite has no `storage` schema, so the `shop-assets` bucket policies are only verified when applied to a real Supabase project.

`npm run test:rls:live` uses only the publishable key and real test sessions; see [`docs/live-security-testing.md`](./docs/live-security-testing.md). It skips when test accounts are absent and never creates accounts or mutates production data without explicit consent.

## Database and security model

Migrations live in `supabase/migrations/`:

| Migration | Contents |
| --- | --- |
| `20261219000100_foundation_schema.sql` | Enums, `profiles`, `user_roles`, `seller_profiles`, `shops`, `shop_members`, `audit_logs`, triggers for new users, owner membership and role syncing. |
| `20261219000200_foundation_rls_policies.sql` | RLS policies, column-level grants, audited admin RPCs (`submit_shop_for_review`, `admin_set_shop_status`, `admin_set_seller_status`). |
| `20261219000300_phase1_1_self_scoped_helpers.sql` | Self-scoped `SECURITY DEFINER` RLS helpers with `search_path = ''`; identifier-taking helpers revoked from API roles to prevent probing other users/shops. |
| `20261219000400_phase2_seller_shop_fields.sql` | Seller onboarding fields, shop branding/category/location fields, append-only `shop_review_notes` / `seller_review_notes`, slug-availability helper, 3-argument moderation RPCs with reasons, rejection resubmission RPC. |
| `20261219000500_phase2_shop_media_storage.sql` | Guarded creation of the `shop-assets` Storage bucket (2.5 MiB, PNG/JPEG/WebP) and per-user folder write policies. |
| `20261219000600_add_changes_requested_status.sql` | Adds the `changes_requested` shop/seller statuses. |
| `20261219000700_add_draft_seller_status.sql` | Adds the `draft` seller status. |
| `20261219000800_phase2_application_workflow.sql` | Five-step application fields, draft default, slug reservation, `submit_seller_application`, changes-requested handling and applicant image-upload policies. |
| `20261219000900_admin_security_audit.sql` | Enriched append-only audit columns and AAL2 checks on both the legacy 2-argument and current 3-argument admin moderation RPC signatures. |
| `20261219001000_security_and_role_remediation.sql` | AAL2-gated admin RLS, role-change guards, role-change auditing, audited `admin_set_user_role` RPC and stronger resubmission checks. |

Key guarantees enforced in the database, not just the UI:

- Row Level Security is enabled on every application table. Public shop reads are limited to `approved` and `active` shops.
- Sellers can edit only their own application and shops they own or manage. Only approved sellers with the `seller` role can create shops. Shop members see only shops they belong to, plus admins.
- Protected columns (`seller_status`, shop `status`/`owner_id`, review timestamps) are excluded from authenticated column grants; status changes happen only through validated `SECURITY DEFINER` RPCs that verify the caller is an administrator.
- Rejection, change requests and suspensions require a written reason (5–500 characters, also enforced by the RPCs). Review notes and audit logs are append-only: readable by the relevant owner/admin, written only by RPCs/triggers.
- Every application query and server action uses the session-scoped Supabase client so RLS applies. Server-side Zod schemas are authoritative; client-side validation is only a convenience.
- Shop slugs are lowercase URL-safe, unique in the database, reserved-word checked in the app, and availability is checked through a boolean-only RPC.
- Shop media uploads go through a server action that validates magic bytes, MIME type and the 2.5 MiB limit; `next.config.ts` raises the Server Action body cap to 3 MB so the largest allowed image fits with multipart overhead.

## Routes

| Area | Routes |
| --- | --- |
| Public | `/`, `/categories`, `/search`, `/shop/[slug]`, `/seller/onboarding`, `/forbidden` |
| Auth | `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/auth/callback` |
| Customer | `/customer/dashboard`, `/customer/profile`, plus roadmap sections such as `/customer/orders`, `/customer/wishlist`, `/customer/messages` |
| Seller workspace | `/seller/dashboard`, `/seller/shops`, `/seller/shops/new`, `/seller/shops/[id]/edit`, `/seller/shops/[id]/preview`, `/seller/settings`, plus roadmap sections `/seller/products`, `/seller/orders`, `/seller/analytics`, `/seller/subscriptions` |
| Admin workspace | `/admin/dashboard`, `/admin/activity`, `/admin/shops`, `/admin/shops/[id]`, `/admin/sellers`, `/admin/sellers/[id]`, `/admin/categories`, `/admin/themes`, `/admin/security`, `/admin/administrators`, `/admin/roles`, `/admin/security-events`, `/admin/audit-logs`, plus roadmap sections `/admin/customers`, `/admin/products`, `/admin/orders`, `/admin/platform-profile`, `/admin/authentication-settings` |

`src/proxy.ts` refreshes Supabase sessions and performs coarse route protection; every protected layout re-checks roles and returns a signed-in user without the right role to `/forbidden`.

## Known limitations

- End-to-end Supabase flows (email delivery, real Storage uploads, live RLS) require a configured Supabase project and cannot be fully exercised in preview mode or PGlite.
- Remote migration reconciliation is at a **safety stop**: remote migration history is empty while the remote API reflects only foundation objects. Do not push until the owner completes the audit/approval steps in [`docs/migration-reconciliation.md`](./docs/migration-reconciliation.md).
- OAuth providers and email delivery are not live until configured and tested end to end; see [`docs/authentication-setup.md`](./docs/authentication-setup.md).
- Payments, product catalogues, orders and messaging are intentionally not built in this phase.
- The Next.js build may print a benign warning about an unrelated lockfile in a parent user directory; it does not affect the build output.

## Project guidance

See [`AGENTS.md`](./AGENTS.md) for repository conventions and the required workflow before changing this codebase.
=======
## Hi there 👋

<!--
**weitrade/WEITRADE** is a ✨ _special_ ✨ repository because its `README.md` (this file) appears on your GitHub profile.

Here are some ideas to get you started:

- 🔭 I’m currently working on ...
- 🌱 I’m currently learning ...
- 👯 I’m looking to collaborate on ...
- 🤔 I’m looking for help with ...
- 💬 Ask me about ...
- 📫 How to reach me: ...
- 😄 Pronouns: ...
- ⚡ Fun fact: ...
-->
>>>>>>> 2c3c916aa822893b158c3a7c0cff3daa295ce4ad
