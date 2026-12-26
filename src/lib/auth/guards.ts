import "server-only";

import { redirect } from "next/navigation";

import { getAccountSecurity, type AccountSecurityContext } from "@/lib/auth/mfa-server";
import { signInPath } from "@/lib/auth/routes";
import { getAuthContext, type AuthContext } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/utils";
import type { AppRole } from "@/types/domain";

/** Require any signed-in user; otherwise send them to login with a safe next path. */
export async function requireUser(nextPath: string): Promise<AuthContext> {
  const auth = await getAuthContext();

  if (!auth) {
    redirect(signInPath(safeNextPath(nextPath, "")));
  }

  return auth;
}

/** Require at least one allowed role. Signed-in users without a role get a 403 page. */
export async function requireRole(
  allowedRoles: readonly AppRole[],
  nextPath: string,
): Promise<AuthContext> {
  const auth = await requireUser(nextPath);

  if (!auth.roles.some((role) => allowedRoles.includes(role))) {
    redirect("/forbidden");
  }

  return auth;
}

/**
 * Admin workspace gate for regular admin pages.
 *
 * Requires the admin role and a verified AAL2 session (password + verified
 * authenticator factor). Administrators who have not enrolled yet are sent to
 * /admin/security, which only requires the admin role so enrolment is never
 * blocked. Database RPCs independently enforce AAL2 for sensitive actions.
 */
export async function requireAdminMfa(
  nextPath: string,
): Promise<{ auth: AuthContext; security: AccountSecurityContext }> {
  const auth = await requireRole(["admin"], nextPath);
  const security = await getAccountSecurity();

  if (!security.security.isAal2) {
    redirect(`/admin/security?notice=mfa-required&next=${encodeURIComponent(nextPath)}`);
  }

  return { auth, security };
}
