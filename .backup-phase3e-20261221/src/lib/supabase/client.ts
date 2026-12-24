"use client";

import { createBrowserClient } from "@supabase/ssr";

import {
  getPublicSupabaseConfig,
  SupabaseConfigurationError,
} from "@/lib/supabase/config";

/**
 * Browser Supabase client for future interactive client-side features.
 * It uses only the public key and is still restricted by RLS.
 * Never import server-only modules or service keys into this file.
 */
export function createClient() {
  const config = getPublicSupabaseConfig();

  if (!config) {
    throw new SupabaseConfigurationError();
  }

  return createBrowserClient(config.url, config.key);
}
