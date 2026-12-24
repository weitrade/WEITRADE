import "server-only";

import { auth } from "@clerk/nextjs/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import {
  getPublicSupabaseConfig,
  SupabaseConfigurationError,
} from "@/lib/supabase/config";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 *
 * Authentication comes from Clerk: every request carries the signed-in Clerk
 * session token through the `accessToken` callback. Supabase verifies the
 * token through native third-party auth, so queries still run under RLS with
 * the Clerk user id as the JWT "sub" claim. No Supabase session cookies or
 * privileged keys are used here.
 */
export async function createClient() {
  const config = getPublicSupabaseConfig();

  if (!config) {
    throw new SupabaseConfigurationError();
  }

  // Resolve request context before Supabase starts background Realtime setup.
  const { getToken } = await auth();
  return createSupabaseClient(config.url, config.key, {
    accessToken: () => getToken(),
  });
}
