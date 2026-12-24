import type { AccountSecurityContext } from "@/lib/auth/mfa-server";
import type { SessionSecurity } from "@/lib/auth/mfa";

function formatVerifiedAt(epochSeconds: number | null): string | null {
  if (epochSeconds === null) return null;
  try {
    return new Intl.DateTimeFormat("en-RW", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Africa/Kigali",
    }).format(new Date(epochSeconds * 1000));
  } catch {
    return null;
  }
}

export interface SecurityStatusSummary {
  level: "aal2" | "aal1" | "unknown";
  label: string;
  description: string;
  verifiedAtLabel: string | null;
  recent: boolean;
  methods: string[];
}

/** Pure summary for displaying session assurance in server and client UI. */
export function summarizeSecurity(security: SessionSecurity): SecurityStatusSummary {
  const verifiedAtLabel = formatVerifiedAt(security.verifiedAt);
  const methods = security.methods;

  if (security.isAal2) {
    return {
      level: "aal2",
      label: "Two-factor verified",
      description:
        "This session is protected with your password and authenticator app (AAL2).",
      verifiedAtLabel,
      recent: security.recentAal2,
      methods,
    };
  }

  if (security.aal === "aal1") {
    return {
      level: "aal1",
      label: "Password only",
      description:
        "This session has not been upgraded with an authenticator code yet (AAL1).",
      verifiedAtLabel: null,
      recent: false,
      methods,
    };
  }

  return {
    level: "unknown",
    label: "Status unavailable",
    description:
      "We could not read the assurance level for this session. Refresh the page or sign in again.",
    verifiedAtLabel: null,
    recent: false,
    methods,
  };
}

export function securitySummaryFromContext(context: AccountSecurityContext): SecurityStatusSummary {
  return summarizeSecurity(context.security);
}
