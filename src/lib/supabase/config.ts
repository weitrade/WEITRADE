/**
 * Public Supabase configuration for client and server code.
 *
 * This module must stay free of secret-key detection logic so that guard
 * implementation details are not pulled into client-side bundles. The
 * authoritative environment guard runs in `scripts/check-env.mjs`
 * (predev/prebuild/prestart) and `src/instrumentation.ts` (server startup).
 *
 * Only NEXT_PUBLIC_ values are read here.
 */
export interface PublicSupabaseConfig {
  url: string;
  key: string;
}

export class SupabaseConfigurationError extends Error {
  constructor() {
    super(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local.",
    );
    this.name = "SupabaseConfigurationError";
  }
}

const PLACEHOLDER_URL_MARKER = "your-project-ref";
const PLACEHOLDER_KEY_VALUES = new Set([
  "your-publishable-or-anon-key",
  "your-publishable-key",
  "your-anon-key",
]);

function cleanValue(value: string | undefined): string {
  return (value ?? "").trim();
}

function isMissingUrl(value: string): boolean {
  return value.length === 0 || value.includes(PLACEHOLDER_URL_MARKER);
}

function isMissingKey(value: string): boolean {
  return value.length === 0 || PLACEHOLDER_KEY_VALUES.has(value);
}

export function getPublicSupabaseConfig(): PublicSupabaseConfig | null {
  const url = cleanValue(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const publishableKey = cleanValue(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  const legacyAnonKey = cleanValue(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  const key = !isMissingKey(publishableKey)
    ? publishableKey
    : !isMissingKey(legacyAnonKey)
      ? legacyAnonKey
      : "";

  if (isMissingUrl(url) || !key) {
    return null;
  }

  return { url, key };
}

export function isSupabaseConfigured(): boolean {
  return getPublicSupabaseConfig() !== null;
}
