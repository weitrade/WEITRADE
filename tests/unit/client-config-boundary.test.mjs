import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  getPublicSupabaseConfig,
  isSupabaseConfigured,
} from "../../src/lib/supabase/config.ts";

const CONFIG_SOURCE = readFileSync(
  new URL("../../src/lib/supabase/config.ts", import.meta.url),
  "utf8",
);
const CLIENT_SOURCE = readFileSync(
  new URL("../../src/lib/supabase/client.ts", import.meta.url),
  "utf8",
);
const GUARD_SOURCE = readFileSync(
  new URL("../../src/lib/supabase/env-guard.ts", import.meta.url),
  "utf8",
);

function withEnv(values, fn) {
  const previous = {};
  for (const key of Object.keys(values)) {
    previous[key] = process.env[key];
    if (values[key] === undefined) delete process.env[key];
    else process.env[key] = values[key];
  }
  try {
    return fn();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("client config module does not import or embed secret-key detection logic", () => {
  assert.doesNotMatch(CONFIG_SOURCE, /env-guard/);
  assert.doesNotMatch(CONFIG_SOURCE, /sb_secret_/);
  assert.doesNotMatch(CONFIG_SOURCE, /service_role/);
  assert.doesNotMatch(CONFIG_SOURCE, /atob|decodeJwt|JSON\.parse/);
  assert.doesNotMatch(CLIENT_SOURCE, /env-guard/);
  // The server/build guard still contains the detection implementation.
  assert.match(GUARD_SOURCE, /sb_secret_/);
  assert.match(GUARD_SOURCE, /service_role/);
});

test("client config resolves preview mode and publishable/legacy keys", () => {
  withEnv(
    {
      NEXT_PUBLIC_SUPABASE_URL: undefined,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
    },
    () => {
      assert.equal(getPublicSupabaseConfig(), null);
      assert.equal(isSupabaseConfigured(), false);
    },
  );

  withEnv(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://example-project.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_client_test_key_123",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
    },
    () => {
      assert.deepEqual(getPublicSupabaseConfig(), {
        url: "https://example-project.supabase.co",
        key: "sb_publishable_client_test_key_123",
      });
      assert.equal(isSupabaseConfigured(), true);
    },
  );

  withEnv(
    {
      NEXT_PUBLIC_SUPABASE_URL: "https://example-project.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "legacy-anon-client-test",
    },
    () => {
      assert.deepEqual(getPublicSupabaseConfig(), {
        url: "https://example-project.supabase.co",
        key: "legacy-anon-client-test",
      });
    },
  );
});
