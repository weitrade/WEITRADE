# Weitrade deployment configuration

## Required public environment variables

Set these in `.env.local` for local development and in your hosting provider's
environment settings for preview/production. Only `NEXT_PUBLIC_*` variables are
sent to the browser.

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes for live mode | Supabase project URL, e.g. `https://<project-ref>.supabase.co`. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes for live mode | Supabase **publishable** key from Project Settings -> API Keys (`sb_publishable_...`). Safe to expose only because RLS protects all tables. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Temporary compatibility only | Legacy anon JWT (`role: anon`). Do not set it together with the publishable key. Remove after migrating. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public origin used for metadata and Supabase email redirect links. |

Optional server-only flags (never `NEXT_PUBLIC_`):

- `AUTH_GOOGLE_ENABLED=true`
- `AUTH_GITHUB_ENABLED=true`

Enable a provider only after its Supabase Auth provider is configured and a
real end-to-end sign-in succeeds. Provider client secrets belong in Supabase
Auth -> Providers, not in this app.

## Never place these in public configuration

- Supabase secret keys (`sb_secret_...`).
- Legacy `service_role` JWT keys.
- OAuth client secrets, SMTP passwords, database passwords, or access tokens.

Weitrade does not use a service-role/secret Supabase client anywhere in
application code. Administrative work goes through audited `SECURITY DEFINER`
database RPCs with RLS and administrator MFA (AAL2).

## Automated environment guard

`src/lib/supabase/env-guard.ts` is a pure module used by:

- `scripts/check-env.mjs` (loads `.env*` with `@next/env`, the same loader/order
  as Next.js) before `npm run dev`, `npm run build` and `npm run start`
  (`predev`, `prebuild`, `prestart`).
- `src/instrumentation.ts` once when the Next.js server starts (production
  runtime configuration path).
- `src/lib/supabase/config.ts` whenever the app resolves public Supabase
  configuration.

The guard rejects:

- `sb_secret_` values in **any** `NEXT_PUBLIC_*` variable.
- Legacy JWTs whose payload `role` is `service_role` in any `NEXT_PUBLIC_*`
  variable.
- Invalid public key formats or invalid Supabase URL values.
- Key/URL combinations that leave configuration half-set, or both publishable
  and legacy key variables set together.

Error messages name the offending variable(s) and never print values. Secret
keys in genuinely server-only variables are not rejected, because the guard
only scans public variables. Preview mode is preserved when all public
Supabase variables are missing or still the documented placeholders.

Run the guard alone with:

```bash
npm run check:env
npm run test:unit   # includes env-guard tests
```

## Key rotation after exposure

If a secret or service-role key was ever placed in a `NEXT_PUBLIC_` variable or
deployed bundle:

1. Revoke/rotate it in the Supabase dashboard immediately (do not just delete a
   local file).
2. Create a fresh **publishable** key.
3. Update `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in local and hosting
   environments; remove the old legacy variable and any secret key.
4. Rebuild and redeploy so old client bundles are replaced; purge CDN/build
   caches.
5. Confirm the guard passes and no `sb_secret_` marker remains in built assets.

## Preview mode

When `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and the
legacy key are absent or still the `.env.example` placeholders, the app runs in
preview mode. Public pages work; auth, seller onboarding, shop management and
admin console show configuration notices. Partial configuration is an error,
not preview mode.

## Supabase CLI configuration

`supabase/config.toml` is a minimal local CLI configuration without a project
reference, database password or API secret. It is used for local tooling and
migration planning. To link a hosted project, the owner runs interactively:

```bash
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
```

Never paste a database password or API secret into Freebuff, source files or
docs. See [`docs/migration-reconciliation.md`](./migration-reconciliation.md)
before any remote migration or repair.
