import nextEnv from "@next/env";

import {
  SupabaseEnvGuardError,
  assertPublicSupabaseEnv,
} from "../src/lib/supabase/env-guard.ts";

const args = new Set(process.argv.slice(2));
const dev = args.has("--dev")
  ? true
  : args.has("--production")
    ? false
    : process.env.NODE_ENV !== "production";

const { loadEnvConfig } = nextEnv;

// Next.js-compatible env loading (same files and order as `next dev`/`next build`).
loadEnvConfig(
  process.cwd(),
  dev,
  {
    info: () => {},
    error: (...messages) => console.error("[env-guard]", ...messages),
  },
);

try {
  const config = assertPublicSupabaseEnv(process.env);
  if (config) {
    console.log(
      `[env-guard] Public Supabase configuration is valid (key type: ${config.keySource}).`,
    );
  } else {
    console.log(
      "[env-guard] Public Supabase variables are not configured; preview mode is enabled.",
    );
  }
} catch (error) {
  if (error instanceof SupabaseEnvGuardError) {
    console.error(`[env-guard] ${error.message}`);
    process.exit(1);
  }
  const message = error instanceof Error ? error.message : "Unknown environment check error";
  console.error(`[env-guard] Environment check failed: ${message}`);
  process.exit(1);
}
