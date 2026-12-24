/**
 * Runs once when the Next.js server starts (development, production and edge
 * runtimes). Fails fast if a secret/service_role key is configured in a
 * NEXT_PUBLIC_ variable or the public Supabase variables are inconsistent.
 * Error messages name variables only; values are never printed.
 */
export async function register() {
  const { assertPublicSupabaseEnv } = await import("./lib/supabase/env-guard");

  assertPublicSupabaseEnv(process.env);
}
