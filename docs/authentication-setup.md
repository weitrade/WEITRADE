# Weitrade Authentication & Email Delivery Setup

This guide documents the manual provider configuration required in Supabase and
your DNS/email provider before production launch. Do **not** treat Google OAuth,
GitHub OAuth, custom SMTP, or CAPTCHA as live until configured and tested end to
end on the target project. Button visibility in the app is not proof that a
provider works.

## Current observed provider status (read-only inspection)

The target Supabase project was last inspected read-only:

- Email signup: enabled.
- Email confirmation: required (`mailer_autoconfirm=false`).
- GitHub OAuth: enabled in Supabase Auth.
- Google OAuth: disabled in Supabase Auth (authorize returns
  `400 Unsupported provider`).
- Application OAuth flags `AUTH_GOOGLE_ENABLED` and `AUTH_GITHUB_ENABLED` are
  not set, so both OAuth buttons stay hidden.
- No end-to-end OAuth sign-in test has been run yet. Do not report OAuth as
  working until one succeeds against real provider credentials.

## 1. Redirect URL allowlist (Supabase Auth -> URL Configuration)

Set in Supabase Dashboard -> Authentication -> URL Configuration:

- **Site URL:** `https://your-production-domain` (or `http://localhost:3000`
  for local development). This value must match `NEXT_PUBLIC_SITE_URL`.
- **Additional Redirect URLs:**
  - `https://your-production-domain/auth/callback`
  - `https://your-production-domain/auth/callback**`
  - `http://localhost:3000/auth/callback`
  - `http://localhost:3000/auth/callback**`

The app callback route is `src/app/auth/callback/route.ts` and only accepts
safe internal `next` paths. OAuth callbacks and email links must return to this
route.

## 2. Google OAuth (currently disabled remotely)

Exact requirements:

1. In Google Cloud Console, create/configure a project and an **OAuth consent
   screen** (external or internal as appropriate). Add the app name, support
   email, authorised domain, and scopes `openid`, `email`, `profile`.
2. Create an **OAuth 2.0 Client ID** of type **Web application**.
3. Add the authorised redirect URI exactly as:
   `https://<project-ref>.supabase.co/auth/v1/callback`
   (use the project ref from your Supabase project URL; do not copy a different
   project's callback).
4. In Supabase Dashboard -> Authentication -> Providers -> **Google**, enable it
   and paste the Google Client ID and Client Secret. Do not put the client
   secret in any Next.js environment variable.
5. Set server-only `AUTH_GOOGLE_ENABLED=true` on the Next.js host only after
   steps 1-4 are complete.
6. Run a real sign-in test in a browser and confirm the callback creates or
   links the intended account. Only then consider Google enabled.

Never place OAuth client secrets in browser-visible (`NEXT_PUBLIC_*`) variables.

## 3. GitHub OAuth (currently enabled remotely, app flag off)

Exact requirements:

1. In GitHub -> Settings -> Developer settings -> **OAuth Apps**, create an
   OAuth App (or use an existing one).
2. Set **Homepage URL** to your public app origin (for local testing use the
   development URL).
3. Set **Authorization callback URL** exactly to:
   `https://<project-ref>.supabase.co/auth/v1/callback`
4. In Supabase Dashboard -> Authentication -> Providers -> **GitHub**, enable
   it and paste the GitHub Client ID and Client Secret. Keep the secret in
   Supabase Auth only.
5. Set server-only `AUTH_GITHUB_ENABLED=true` on the Next.js host.
6. Test the full OAuth round trip (authorize -> Supabase callback -> app
   `/auth/callback`) with a real browser session before launch.

## 4. Custom SMTP & sender domain (required for production)

The built-in Supabase email sender is heavily rate-limited and meant for
development only. Configure a dedicated transactional SMTP provider (for
example Resend, Postmark, SES, or Mailgun) in Supabase Dashboard ->
Authentication -> SMTP Settings:

- Host, port, username, password from the SMTP provider (stored in Supabase,
  not in this repo).
- Sender address: `no-reply@weitrade.rw` (or your verified domain).
- Sender name: `Weitrade`.
- DNS records on your sending domain:
  - **SPF:** TXT record authorising your SMTP provider.
  - **DKIM:** CNAME or TXT selector records issued by your SMTP provider.
  - **DMARC:** `_dmarc.yourdomain` TXT record, starting with
    `v=DMARC1; p=quarantine; rua=mailto:security@yourdomain` and tightening to
    `p=reject` after monitoring.

## 5. Email templates & OTP expiry

In Supabase Dashboard -> Authentication -> Email Templates:

- Enable **Confirm email** for new sign-ups (keep email confirmation required).
- Set **Email OTP expiration** to **3600 seconds (1 hour) or less**.
- Customise templates with Weitrade branding and ensure links use the app
  callback with safe `next` targets:
  - `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup&next=/customer/dashboard`
  - `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password`
  - `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=email_change&next=/customer/security`
  - `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=magiclink&next=/customer/dashboard`

Also verify reset-password, magic-link and email-change flows with a real
mailbox. The app enforces a 60-second resend cooldown in the UI.

## 6. Rate limits & bot protection (CAPTCHA)

- Enable rate limits in Supabase Auth -> Rate Limits for sign-ups, password
  resets, OTP emails, and token refreshes.
- In Supabase Auth -> Bot & Abuse Protection, enable **Cloudflare Turnstile** or
  **hCaptcha** (provider site key and secret are configured in Supabase and
  the provider dashboard).
- If CAPTCHA is enabled for hosted auth, test that the app's auth forms still
  submit successfully; do not enable a CAPTCHA provider that the app does not
  support.
- Remember: Weitrade also enforces a 60-second resend cooldown for verification,
  magic-link, and password-reset forms.

## 7. Administrator MFA (TOTP)

1. Ensure TOTP MFA is enabled in Supabase Auth -> MFA (enabled by default on
   Supabase projects; local config enables it in `supabase/config.toml`).
2. Bootstrap the first administrator via SQL Editor (`insert into
   public.user_roles (user_id, role) ...`). Never grant admin through the app
   sign-up form.
3. Sign in, open `/admin/security`, scan the QR code with an authenticator app
   (Google Authenticator, Authy, 1Password), and enter the 6-digit code to
   upgrade the session to AAL2.
4. High-risk moderation actions (`reject`, `suspend`, `close`) require a code
   verified within the last 15 minutes.
5. **Lost device recovery:** Recover the account via verified email recovery,
   confirm identity with another administrator, and remove the old factor
   before enrolling a replacement device. Never store TOTP secrets or backup
   codes in application tables.
6. Verify both behaviours live: an administrator at AAL1 must be blocked from
   privileged RPCs, and an AAL2 administrator must be allowed. See
   [`docs/live-security-testing.md`](./live-security-testing.md).
