<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# Weitrade agent notes

## Scope and current phase

- Weitrade is a Next.js 16 App Router + Supabase marketplace for Rwanda. The completed scope is **Phase 1 + Phase 1.1 hardening + Phase 2** (seller onboarding, shop creation/editing/preview, admin moderation, public storefronts) plus the quality/security/auth/UX remediation: 5-step seller application, additive multi-role accounts, admin console with AAL2-enforced TOTP MFA and audited role changes, branded email verification/password reset/magic link, Google/GitHub OAuth plumbing, and admin navigation with honest planned sections.
- **Do not start Phase 3 or later** (catalogues, products, cart, checkout, payments, MoMo/Airtel, commissions, subscription billing, payouts, analytics, chat, AI) unless the user explicitly asks. Future areas must keep their roadmap/Phase notice pages.
- Never imply unbuilt catalogue, product, pricing, reviews, orders or sales data exists. Public storefronts must clearly label catalogue as Phase 3 and never render invented products, prices, ratings or reviews.

## Commands

Run from the repository root (`C:\Users\user\Desktop\Weitrade`):

- `npm run dev` — local dev server (preview mode when `.env.local` is absent).
- `npm run lint` / `npm run typecheck` / `npm run check`.
- `npm run test:unit` — Node test runner over `tests/unit/*.test.mjs`.
- `npm run test:db` — applies all migrations in `supabase/migrations/` inside PGlite with Supabase auth/role stubs; currently 289 assertions.
- `npm run build` — production build; run before finishing a task.

Before reporting completion, run: `npm run test:unit`, `npm run test:db`, `npm run check`, `npm run build`. Fix failures instead of deleting or weakening assertions, RLS policies or grants.

## Architecture map

- `src/app/(public)/` — public pages: home, categories, search, `/shop/[slug]`, `/seller/onboarding` (public page; renders the application form only when signed in), `/forbidden`.
- `src/app/(auth)/` — login, register, verify-email, forgot-password and reset-password. `src/app/auth/callback/route.ts` handles PKCE code exchange plus `token_hash` email confirmation, recovery, magic-link and email-change links, and preserves safe redirects.
- Protected customer, seller and admin workspaces. Layouts call `requireRole` / `requireUser`; admin pages call `requireAdminMfa` (admin role + verified AAL2 session), except `/admin/security` which only needs the admin role so MFA enrollment is never blocked. `src/proxy.ts` + `src/lib/supabase/proxy.ts` refresh sessions and perform coarse route protection.
- `src/lib/auth/` — roles, route protection helpers, session/auth context, guards, server actions.
- `src/lib/data/` — session-scoped read queries (`shops.ts`, `seller.ts`, `admin.ts`). Never bypass RLS to "make it work".
- `src/lib/seller/`, `src/lib/admin/`, `src/lib/account/` — server actions (`"use server"`). They validate with Zod, use only the session-scoped Supabase client, and revalidate affected paths.
- `src/lib/validation/` — pure Zod schemas and helpers. Keep these free of runtime `@/` imports so Node unit tests and PGlite verification can import them directly; cross-check duplicated constants against `@/config/*` in unit tests.
- `src/config/` — marketplace categories, brand palette (`shop-theme.ts`), navigation, roadmap/planned feature copy.
- `src/components/` — `ui/` primitives, `shared/`, `layout/`, and feature folders (`forms/`, `seller/`, `admin/`, `storefront/`, `home/`, `auth/`).
- `src/types/domain.ts` — shared status/role/brand unions and domain row types.
- `supabase/migrations/` — source of truth for schema, grants, RLS, triggers and RPCs. Migrations `...000600`–`...001000` add changes-requested/draft statuses, the 5-step application workflow and slug reservation, applicant image upload policies, AAL2-gated moderation RPCs with enriched audit columns (correlation ID, reason, previous/new state), multi-role hardening (AAL2 admin RLS, role-change guards, append-only role audit, `admin_set_user_role` RPC, stronger resubmission checks). Never modify an applied migration in a real project; add a new timestamped migration instead.
- `scripts/verify-database.mjs` — PGlite database verification. Add assertions for every new policy, grant, RPC, trigger or constraint.
- `tests/unit/*.test.mjs` — Node unit tests using `.ts` imports directly.

## Security invariants (do not break)

- **No privileged client in app code.** Only the public Supabase URL + publishable key and the session-scoped SSR client (`src/lib/supabase/server.ts` / `client.ts`) may be used. Do not add a service-role key, `src/lib/supabase/admin.ts`, or server code that bypasses RLS.
- **Public Supabase configuration is guarded.** Standardize on `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; `NEXT_PUBLIC_SUPABASE_ANON_KEY` is legacy-compatibility only and both must not be set together. `src/lib/supabase/env-guard.ts` rejects `sb_secret_` keys and legacy `service_role` JWTs in any `NEXT_PUBLIC_*` variable before dev/build/start and at server startup (`src/instrumentation.ts`). Never print or embed key values in error messages.
- Never print, read aloud, copy or commit real credentials. `.env.example` contains placeholders only; `.env.local` and `.env*.local` are gitignored. If a key is exposed, report that the owner must revoke/rotate it manually; do not invent replacement keys.
- All application tables have RLS enabled. Authorization must be enforced in Postgres as well as UI:
  - RLS helpers are self-scoped (`current_user_is_admin()`, `current_user_has_role()`, `current_user_is_shop_member()`, `current_user_can_manage_shop()`, `current_user_owns_seller_profile()`) with `search_path = ''`. Identifier-taking helpers are revoked from `public`, `anon`, `authenticated`; keep it that way.
  - Sensitive/protected columns (`seller_status`, shop `status`, `owner_id`, `submitted_at`, `reviewed_at`, etc.) are not granted for direct writes by `authenticated`. Status changes go through SECURITY DEFINER RPCs that check the caller (`admin_set_shop_status`, `admin_set_seller_status`, `submit_shop_for_review`, `resubmit_seller_application`).
  - Review notes (`shop_review_notes`, `seller_review_notes`) and `audit_logs` are append-only; clients get `select` only where appropriate, writes happen via RPCs/triggers.
  - Rejections, change requests and suspensions require a reason (validation: 5–500 chars; DB enforces notes). Keep app validation (`src/lib/validation/moderation.ts`) and DB rules in sync.
  - `shops` insert requires the `seller` role and an approved `seller_profiles` row; reads/updates for members are restricted via helpers (`getManagedShops` also filters explicitly by membership/ownership as defense in depth).
- Server actions must validate with Zod, ignore injected fields (status/role/owner IDs) by whitelisting form fields, and redirect only to safe internal paths. `redirect()` throws — let Next's redirect error propagate (rethrow if catching).
- Slug availability uses the boolean-only `shop_slug_available` RPC. Slugs are normalized lowercase URL-safe, reserved words blocked in app + DB unique constraint as final authority.
- Shop media: uploads are checked server-side in `uploadShopAssetAction` for magic bytes + size (PNG/JPEG/WebP, ≤ 2.5 MiB), stored only under the uploader's `<uid>/` folder in the public `shop-assets` bucket, and accepted asset URLs must match generated `shop-assets` patterns. `next.config.ts` raises `experimental.serverActions.bodySizeLimit` to `3mb` so 2.5 MiB uploads fit through a Server Action; keep that limit above the max image size if either changes. Add new remote image hosts to `next.config.ts` only if justified.
- Do not weaken rate limits, grants, RLS policies or tests to make a feature pass. If a policy needs changing, explain why and add regression coverage.

## Database workflow

- PGlite stubs `auth.users`, `auth.uid()`, roles and (absent) `storage` schema. The storage migration is guarded to no-op when `storage.buckets`/`storage.objects` are missing; storage policies still require verification on a real Supabase project.
- When adding a migration, use a new `YYYYMMDDHHMMSS_description.sql` filename after existing ones, keep `set search_path = ''` on SECURITY DEFINER functions, explicitly revoke/grant execute on RPCs, and document behavior in SQL comments.
- Update `scripts/verify-database.mjs` with tests for: RLS tenant isolation (anon vs owner vs other seller vs manager vs admin), protected-column writes, RPC rejections, audit rows, and any new constraints. Existing 289 assertions must continue passing.
- Unit tests live in `tests/unit/` and import `src/**/*.ts` directly using Node 24 type stripping. Only import modules with no runtime `@/` aliases or Next/server-only dependencies, and run `npm run test:unit` afterward.

## UI and design conventions

- Preserve the Weitrade visual identity: forest green (`brand`), terracotta accent, warm canvas, Manrope body, DM Sans display and Fraunces italic editorial accents. Reuse `src/components/ui/*` and design tokens rather than introducing a new design system.
- Approved shop brand palettes live in `src/config/shop-theme.ts` (forest, terracotta, gold, ocean, plum, rose, sage, ink). Storefront previews/editor use palette CSS variables; unknown values fall back to forest. Do not allow arbitrary hex colours from sellers.
- Use `next/link` (`Link` or `ButtonLink`) for internal navigation. Use shared components (`Alert`, `Badge`, `Button`, `Card`, `EmptyState`, `PageHeader`, `StatusBadge`, modals) for consistency and accessibility.
- Keep mobile layouts usable at 390px: avoid fixed-width content, allow buttons/headings to wrap, ensure modals are scrollable and closeable via Escape/backdrop, keep labels and focus states accessible (the admin moderation modal already handles this). Decorative absolute shapes should stay inside `overflow-hidden` containers.
- Do not redesign working Phase 1 pages unnecessarily; prefer targeted copy updates where roadmap messaging is stale.
- Copy must reflect actual capability: "Phase 2 is live" items vs clearly marked Phase 3–5 roadmap notices. Avoid claiming unbuilt features work.

## Testing and manual smoke checks

- Preview mode manual checks (no `.env.local`, after `npm run build && npm run start -- -p 3100`): `/`, `/categories`, `/search`, `/seller/onboarding`, `/login`, `/register`, `/forbidden` return 200 with the preview banner and no error page; protected workspace routes end up at `/login?next=...`; `/shop/<unknown>` shows the branded 404.
- Note: with Next.js 16 streaming, dynamic routes behind a loading boundary may return HTTP 200 with an embedded `NEXT_REDIRECT` / `NEXT_HTTP_ERROR_FALLBACK` payload and meta refresh; verify the HTML payload, not only the status code.
- Real Supabase flows (auth, uploads to `shop-assets`, RLS across two sellers, admin moderation, storefront for active shop) require a configured project. State clearly in reports what was verified locally vs what still needs live verification.
- Headless Chrome is available at `C:\Program Files\Google\Chrome\Application\chrome.exe` for responsive checks if needed (use CDP device-metrics emulation rather than bare `--window-size` for mobile widths).

## Reporting expectations

- Give a concise final report: what changed, security hardening, files/migrations, new tests, actual command results, manual checks, remaining configuration, and known limitations.
- Never claim tests passed without running them after the last relevant change. Do not leak secret values in output; refer to exposed keys only generically and instruct manual revocation.
