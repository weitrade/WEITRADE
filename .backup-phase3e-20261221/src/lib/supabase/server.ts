import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import {
  getPublicSupabaseConfig,
  SupabaseConfigurationError,
} from "@/lib/supabase/config";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers.
 * Uses the public key plus the signed-in user's cookies, so every query is
 * subject to Row Level Security.
 */
export async function createClient() {
  const config = getPublicSupabaseConfig();

  if (!config) {
    throw new SupabaseConfigurationError();
  }

  const cookieStore = await cookies();

  return createServerClient(config.url, config.key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Server Components cannot set cookies. The proxy refreshes sessions.
        }
      },
    },
  });
}
