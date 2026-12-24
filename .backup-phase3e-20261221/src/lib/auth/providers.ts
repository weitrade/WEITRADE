export type SupportedOAuthProvider = "google" | "github";

export interface OAuthProviderOption {
  id: SupportedOAuthProvider;
  label: string;
  enabled: boolean;
}

/**
 * Reads boolean server-side flags indicating which social sign-in providers
 * have been configured in the authentication dashboard. Never place provider
 * client secrets in browser-visible environment variables.
 */
export function getConfiguredOAuthProviders(): OAuthProviderOption[] {
  return [
    {
      id: "google",
      label: "Continue with Google",
      enabled: process.env.AUTH_GOOGLE_ENABLED === "true",
    },
    {
      id: "github",
      label: "Continue with GitHub",
      enabled: process.env.AUTH_GITHUB_ENABLED === "true",
    },
  ];
}

export function isOAuthProviderEnabled(provider: SupportedOAuthProvider): boolean {
  return getConfiguredOAuthProviders().some((item) => item.id === provider && item.enabled);
}
