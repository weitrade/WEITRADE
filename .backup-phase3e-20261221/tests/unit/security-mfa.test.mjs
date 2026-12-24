import assert from "node:assert/strict";
import test from "node:test";

import {
  STEP_UP_MAX_AGE_SECONDS,
  hasAal2,
  hasRecentStepUp,
  maskEmail,
  parseSessionSecurity,
} from "../../src/lib/auth/mfa.ts";
import { getConfiguredOAuthProviders, isOAuthProviderEnabled } from "../../src/lib/auth/providers.ts";
import { getLoginUrlErrorMessage, translateAuthError } from "../../src/lib/auth/errors.ts";
import { summarizeSecurity } from "../../src/lib/auth/security-status.ts";

test("parseSessionSecurity identifies AAL1, AAL2 and recency accurately", () => {
  const now = 1_700_000_000;

  const aal1 = parseSessionSecurity(
    { aal: "aal1", amr: [{ method: "password", timestamp: now - 30 }] },
    now,
  );
  assert.equal(aal1.isAal2, false);
  assert.equal(aal1.recentAal2, false);
  assert.equal(aal1.aal, "aal1");

  const freshAal2 = parseSessionSecurity(
    {
      aal: "aal2",
      amr: [
        { method: "password", timestamp: now - 300 },
        { method: "totp", timestamp: now - 120 },
      ],
    },
    now,
  );
  assert.equal(freshAal2.isAal2, true);
  assert.equal(freshAal2.recentAal2, true);
  assert.deepEqual(freshAal2.methods.sort(), ["password", "totp"]);

  const staleAal2 = parseSessionSecurity(
    {
      aal: "aal2",
      amr: [{ method: "totp", timestamp: now - STEP_UP_MAX_AGE_SECONDS - 60 }],
    },
    now,
  );
  assert.equal(staleAal2.isAal2, true);
  assert.equal(staleAal2.recentAal2, false);

  assert.equal(hasAal2({ aal: "aal1" }), false);
  assert.equal(hasAal2({ aal: "aal2" }), true);
  assert.equal(hasRecentStepUp({ aal: "aal2", amr: [{ method: "totp", timestamp: now - 10 }] }, now), true);
  assert.equal(hasRecentStepUp({ aal: "aal2", amr: [{ method: "totp", timestamp: now - 9999 }] }, now), false);
});

test("maskEmail hides identifying local-part characters safely", () => {
  assert.equal(maskEmail("aline@example.rw"), "a***e@example.rw");
  assert.equal(maskEmail("ab@example.rw"), "a***@example.rw");
  assert.equal(maskEmail("a@example.rw"), "a***@example.rw");
  assert.equal(maskEmail(""), "your email address");
  assert.equal(maskEmail("not-an-email"), "your email address");
});

test("auth errors are translated into friendly Weitrade copy", () => {
  assert.equal(translateAuthError({ message: "Invalid login credentials" }), "Email or password is incorrect.");
  assert.match(translateAuthError({ message: "Email not confirmed" }), /Confirm your email/i);
  assert.match(translateAuthError({ message: "User already registered" }), /already exists/i);
  assert.match(translateAuthError({ message: "Request rate limit reached" }), /Too many attempts/i);
  // Unknown provider/backend wording never leaks to the visitor.
  const unknown = translateAuthError({ message: "postgres connection refused on supabase" });
  assert.equal(/postgres|supabase/i.test(unknown), false);
  assert.equal(getLoginUrlErrorMessage("oauth"), "We could not finish signing in with that provider. Please try again.");
  assert.equal(getLoginUrlErrorMessage("unknown-code"), null);
});

test("security status summary never claims AAL2 for an AAL1 or unknown session", () => {
  const aal1 = summarizeSecurity({ aal: "aal1", isAal2: false, recentAal2: false, verifiedAt: null, methods: ["password"] });
  assert.equal(aal1.level, "aal1");
  assert.equal(aal1.recent, false);

  const aal2 = summarizeSecurity({
    aal: "aal2",
    isAal2: true,
    recentAal2: true,
    verifiedAt: 1_700_000_000,
    methods: ["password", "totp"],
  });
  assert.equal(aal2.level, "aal2");
  assert.equal(aal2.recent, true);

  const unknown = summarizeSecurity({ aal: null, isAal2: false, recentAal2: false, verifiedAt: null, methods: [] });
  assert.equal(unknown.level, "unknown");
});

test("unconfigured OAuth providers default to disabled", () => {
  const prevGoogle = process.env.AUTH_GOOGLE_ENABLED;
  const prevGithub = process.env.AUTH_GITHUB_ENABLED;
  delete process.env.AUTH_GOOGLE_ENABLED;
  delete process.env.AUTH_GITHUB_ENABLED;

  try {
    const providers = getConfiguredOAuthProviders();
    assert.equal(providers.every((provider) => provider.enabled === false), true);
    assert.equal(isOAuthProviderEnabled("google"), false);
    assert.equal(isOAuthProviderEnabled("github"), false);
  } finally {
    if (prevGoogle !== undefined) process.env.AUTH_GOOGLE_ENABLED = prevGoogle;
    if (prevGithub !== undefined) process.env.AUTH_GITHUB_ENABLED = prevGithub;
  }
});
