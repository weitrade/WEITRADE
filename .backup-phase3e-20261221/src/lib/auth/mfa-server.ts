import "server-only";

import { unstable_rethrow } from "next/navigation";

import { parseSessionSecurity, type SessionSecurity } from "@/lib/auth/mfa";
import { createClient } from "@/lib/supabase/server";

export interface MfaFactorSummary {
  id: string;
  friendlyName: string;
  factorType: string;
  status: "verified" | "unverified";
  createdAt: string;
}

export interface AccountSecurityContext {
  security: SessionSecurity;
  factors: MfaFactorSummary[];
  currentLevel: "aal1" | "aal2" | null;
  nextLevel: "aal1" | "aal2" | null;
}

type SupabaseServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Read the verified session's assurance level and enrolled factors through
 * the caller's own Supabase session. Used by the security centre and admin
 * MFA gates; never uses a privileged client.
 */
export async function getAccountSecurity(
  existingClient?: SupabaseServerClient,
): Promise<AccountSecurityContext> {
  const empty: AccountSecurityContext = {
    security: parseSessionSecurity(null),
    factors: [],
    currentLevel: null,
    nextLevel: null,
  };

  try {
    const supabase = existingClient ?? (await createClient());
    const [claimsResult, factorsResult, levelResult] = await Promise.all([
      supabase.auth.getClaims(),
      supabase.auth.mfa.listFactors(),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ]);

    const claims =
      claimsResult.data && typeof claimsResult.data === "object" && "claims" in claimsResult.data
        ? (claimsResult.data.claims as Record<string, unknown>)
        : null;
    const security = parseSessionSecurity(claims);

    const totpFactors = factorsResult.data?.totp ?? [];
    const factors: MfaFactorSummary[] = totpFactors.map((factor) => ({
      id: factor.id,
      friendlyName: factor.friendly_name ?? "Authenticator app",
      factorType: factor.factor_type,
      status: factor.status === "verified" ? "verified" : "unverified",
      createdAt: factor.created_at,
    }));

    const level = levelResult.data;
    const toAal = (value: unknown): "aal1" | "aal2" | null =>
      value === "aal2" ? "aal2" : value === "aal1" ? "aal1" : null;

    return {
      security,
      factors,
      currentLevel: toAal(level?.currentLevel) ?? security.aal,
      nextLevel: toAal(level?.nextLevel) ?? (security.isAal2 ? "aal2" : null),
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to read account MFA status.", error);
    return empty;
  }
}
