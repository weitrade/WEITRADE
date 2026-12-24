import "server-only";

import { unstable_rethrow } from "next/navigation";

import { auth, currentUser } from "@clerk/nextjs/server";

import type { SessionSecurity } from "@/lib/auth/mfa";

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

function emptyContext(): AccountSecurityContext {
  return {
    security: {
      aal: null,
      methods: [],
      verifiedAt: null,
      isAal2: false,
      recentAal2: false,
    },
    factors: [],
    currentLevel: null,
    nextLevel: null,
  };
}

/**
 * Read the Clerk session's multi-factor state.
 *
 * Clerk session tokens carry "fva" = [minutesSinceFirstFactor,
 * minutesSinceSecondFactor]; a second value of -1 means no second factor was
 * verified in this session. This mirrors the database
 * current_session_is_aal2() check.
 */
export async function getAccountSecurity(): Promise<AccountSecurityContext> {
  try {
    const { userId, sessionClaims } = await auth();
    if (!userId) return emptyContext();

    const clerkUser = await currentUser();
    const claims = (sessionClaims ?? null) as Record<string, unknown> | null;
    const fva = claims?.fva;

    let secondFactorAge = -1;
    if (Array.isArray(fva) && fva.length > 1) {
      const parsed = Number(fva[1]);
      if (Number.isFinite(parsed)) secondFactorAge = parsed;
    }

    const isAal2 = secondFactorAge >= 0;
    const nowSeconds = Math.floor(Date.now() / 1000);
    const verifiedAt = isAal2 ? nowSeconds - secondFactorAge * 60 : null;
    const security: SessionSecurity = {
      aal: isAal2 ? "aal2" : "aal1",
      methods: isAal2 ? ["mfa"] : [],
      verifiedAt,
      isAal2,
      recentAal2: isAal2 && secondFactorAge <= 15,
    };

    const mfaEnabled = Boolean(
      clerkUser?.twoFactorEnabled || clerkUser?.totpEnabled || clerkUser?.backupCodeEnabled,
    );
    const createdAt = new Date(clerkUser?.createdAt ?? Date.now()).toISOString();

    const factors: MfaFactorSummary[] = clerkUser
      ? [
          {
            id: "clerk-mfa",
            friendlyName: "Clerk multi-factor authentication",
            factorType: "totp",
            status: mfaEnabled ? "verified" : "unverified",
            createdAt,
          },
        ]
      : [];

    return {
      security,
      factors,
      currentLevel: isAal2 ? "aal2" : "aal1",
      nextLevel: mfaEnabled ? "aal2" : null,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to read account MFA status.", error);
    return emptyContext();
  }
}
