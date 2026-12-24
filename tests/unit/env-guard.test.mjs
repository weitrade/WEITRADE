import assert from "node:assert/strict";
import test from "node:test";

import {
  SupabaseEnvGuardError,
  assertPublicSupabaseEnv,
  resolvePublicSupabaseConfig,
} from "../../src/lib/supabase/env-guard.ts";

const VALID_URL = "https://example-project.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_unit_test_key_1234567890";
const SECRET_KEY = "sb_secret_unit_test_value_must_not_leak_1234567890";

function base64Url(value) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function makeJwt(payload) {
  return `${base64Url({ alg: "HS256", typ: "JWT" })}.${base64Url(payload)}.test-signature`;
}

const LEGACY_ANON_KEY = makeJwt({ role: "anon", iss: "supabase" });
const LEGACY_SERVICE_ROLE_KEY = makeJwt({ role: "service_role", iss: "supabase" });

function captureGuardError(fn) {
  try {
    fn();
  } catch (error) {
    assert.ok(error instanceof SupabaseEnvGuardError, "expected SupabaseEnvGuardError");
    return error;
  }
  assert.fail("expected the guard to reject the configuration");
}

test("valid sb_publishable_ public key is accepted", () => {
  const config = assertPublicSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
  });

  assert.deepEqual(config, {
    url: VALID_URL,
    key: PUBLISHABLE_KEY,
    keySource: "publishable",
  });
});

test("valid legacy anon key is accepted during the compatibility period", () => {
  const config = assertPublicSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: LEGACY_ANON_KEY,
  });

  assert.deepEqual(config, {
    url: VALID_URL,
    key: LEGACY_ANON_KEY,
    keySource: "legacy-anon",
  });
});

test("missing Supabase variables preserve preview mode", () => {
  assert.equal(assertPublicSupabaseEnv({}), null);
  assert.equal(
    assertPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: "https://your-project-ref.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "your-publishable-or-anon-key",
    }),
    null,
  );
  assert.equal(assertPublicSupabaseEnv({ NEXT_PUBLIC_SITE_URL: "http://localhost:3000" }), null);
});

test("sb_secret_ keys are rejected in public Supabase key variables and messages never disclose values", () => {
  for (const variable of [
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  ]) {
    const error = captureGuardError(() =>
      assertPublicSupabaseEnv({
        NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
        [variable]: SECRET_KEY,
      }),
    );

    assert.ok(error.variables.includes(variable));
    assert.match(error.message, new RegExp(variable));
    assert.match(error.message, /secret key/i);
    assert.ok(!error.message.includes(SECRET_KEY), "message must not include the key value");
  }
});

test("sb_secret_ keys are rejected in any NEXT_PUBLIC_ variable", () => {
  const error = captureGuardError(() =>
    assertPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      NEXT_PUBLIC_SOME_FUTURE_KEY: SECRET_KEY,
    }),
  );

  assert.ok(error.variables.includes("NEXT_PUBLIC_SOME_FUTURE_KEY"));
  assert.ok(!error.message.includes(SECRET_KEY));
});

test("legacy service_role JWTs are rejected in public configuration without leaking tokens", () => {
  const error = captureGuardError(() =>
    assertPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: LEGACY_SERVICE_ROLE_KEY,
    }),
  );

  assert.ok(error.variables.includes("NEXT_PUBLIC_SUPABASE_ANON_KEY"));
  assert.match(error.message, /service_role/i);
  assert.ok(!error.message.includes(LEGACY_SERVICE_ROLE_KEY));
  assert.ok(!error.message.includes(base64Url({ role: "service_role", iss: "supabase" })));

  const unrelatedError = captureGuardError(() =>
    assertPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      NEXT_PUBLIC_SERVICE_TOKEN: LEGACY_SERVICE_ROLE_KEY,
    }),
  );
  assert.ok(unrelatedError.variables.includes("NEXT_PUBLIC_SERVICE_TOKEN"));
  assert.ok(!unrelatedError.message.includes(LEGACY_SERVICE_ROLE_KEY));
});

test("secret keys in genuinely server-only variables are not rejected", () => {
  const config = assertPublicSupabaseEnv({
    NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
    SUPABASE_SECRET_KEY: SECRET_KEY,
    SUPABASE_SERVICE_ROLE_KEY: LEGACY_SERVICE_ROLE_KEY,
  });

  assert.equal(config?.keySource, "publishable");
});

test("invalid public key configuration is rejected with the variable name only", () => {
  const invalidKey = "not-a-valid-public-key-value";
  const error = captureGuardError(() =>
    assertPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: invalidKey,
    }),
  );

  assert.ok(error.variables.includes("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"));
  assert.match(error.message, /not a valid public Supabase key/i);
  assert.ok(!error.message.includes(invalidKey));
});

test("incorrect public environment combinations are rejected", () => {
  const both = captureGuardError(() =>
    assertPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: VALID_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: LEGACY_ANON_KEY,
    }),
  );
  assert.ok(both.variables.includes("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"));
  assert.ok(both.variables.includes("NEXT_PUBLIC_SUPABASE_ANON_KEY"));

  const urlOnly = captureGuardError(() =>
    assertPublicSupabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: VALID_URL }),
  );
  assert.ok(urlOnly.variables.includes("NEXT_PUBLIC_SUPABASE_URL"));

  const keyOnly = captureGuardError(() =>
    assertPublicSupabaseEnv({ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY }),
  );
  assert.ok(keyOnly.variables.includes("NEXT_PUBLIC_SUPABASE_URL"));

  const badUrl = captureGuardError(() =>
    assertPublicSupabaseEnv({
      NEXT_PUBLIC_SUPABASE_URL: "not a url",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: PUBLISHABLE_KEY,
    }),
  );
  assert.ok(badUrl.variables.includes("NEXT_PUBLIC_SUPABASE_URL"));
});

test("resolvePublicSupabaseConfig guard helper rejects secret keys without leaking values", () => {
  assert.equal(
    resolvePublicSupabaseConfig({
      url: null,
      publishableKey: "your-publishable-or-anon-key",
      legacyAnonKey: null,
    }),
    null,
  );

  const error = captureGuardError(() =>
    resolvePublicSupabaseConfig({
      url: VALID_URL,
      publishableKey: SECRET_KEY,
      legacyAnonKey: null,
    }),
  );
  assert.ok(error.variables.includes("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"));
  assert.ok(!error.message.includes(SECRET_KEY));
});
