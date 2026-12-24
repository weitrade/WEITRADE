"use client";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";

import {
  getPublicSupabaseConfig,
  SupabaseConfigurationError,
} from "@/lib/supabase/config";

/**
 * Browser Supabase client for interactive client-side features.
 *
 * Pass the Clerk session token getter, for example
 * `session?.getToken() ?? null` from Clerk's useSession() hook. The public key
 * alone never grants data access; Row Level Security applies to every query.
 * Never import server-only modules or secret keys into this file.
 */
export function createClient(getToken: () => Promise<string | null>) {
  const config = getPublicSupabaseConfig();

  if (!config) {
    throw new SupabaseConfigurationError();
  }

  return createSupabaseClient(config.url, config.key, {
    accessToken: getToken,
  });
}
