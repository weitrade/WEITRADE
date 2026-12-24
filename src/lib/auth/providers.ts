export type SupportedOAuthProvider = "google" | "github" | "azure" | "figma";

export interface OAuthProviderOption {
  id: SupportedOAuthProvider;
  label: string;
  enabled: boolean;
}

const PROVIDER_LABELS: Record<SupportedOAuthProvider, string> = {
  google: "Continue with Google",
  github: "Continue with GitHub",
  azure: "Continue with Microsoft",
  figma: "Continue with Figma",
};

const PROVIDER_ENV_FLAGS: Record<SupportedOAuthProvider, string> = {
  google: "AUTH_GOOGLE_ENABLED",
  github: "AUTH_GITHUB_ENABLED",
  azure: "AUTH_AZURE_ENABLED",
  figma: "AUTH_FIGMA_ENABLED",
};

/**
 * Reads boolean server-side flags indicating which social sign-in providers
 * have been configured in the authentication dashboard. Never place provider
 * client secrets in browser-visible environment variables.
 */
export function getConfiguredOAuthProviders(): OAuthProviderOption[] {
  return (Object.keys(PROVIDER_LABELS) as SupportedOAuthProvider[]).map((id) => ({
    id,
    label: PROVIDER_LABELS[id],
    enabled: process.env[PROVIDER_ENV_FLAGS[id]] === "true",
  }));
}

export function isOAuthProviderEnabled(provider: SupportedOAuthProvider): boolean {
  return getConfiguredOAuthProviders().some((item) => item.id === provider && item.enabled);
}

export function isSupportedOAuthProvider(value: string): value is SupportedOAuthProvider {
  return value === "google" || value === "github" || value === "azure" || value === "figma";
}