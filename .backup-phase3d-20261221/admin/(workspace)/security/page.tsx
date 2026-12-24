import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";

import { MfaManager } from "@/components/auth/mfa-manager";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { requireRole } from "@/lib/auth/guards";
import { getAccountSecurity } from "@/lib/auth/mfa-server";
import { safeNextPath } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Security & MFA",
};

interface AdminSecurityPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function safeAdminNext(raw: string): string {
  const candidate = safeNextPath(raw, "");
  if (!candidate || candidate === "/admin/security") return "";
  if (!candidate.startsWith("/admin/") && candidate !== "/admin") return "";
  return candidate;
}

export default async function AdminSecurityPage({ searchParams }: AdminSecurityPageProps) {
  const auth = await requireRole(["admin"], "/admin/security");
  const [security, params] = await Promise.all([getAccountSecurity(), searchParams]);
  const notice = typeof params.notice === "string" ? params.notice : null;
  const nextPath = safeAdminNext(typeof params.next === "string" ? params.next : "");
  const isAal2 = security.security.isAal2;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin security"
        title="Security & two-factor authentication"
        description="Administrator accounts must verify a TOTP authenticator app before opening marketplace oversight pages or recording moderation decisions. Sessions upgrade to AAL2 only after a valid 6-digit code is verified."
        actions={
          isAal2 && nextPath ? (
            <ButtonLink href={nextPath}>
              Continue to workspace
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          ) : undefined
        }
      />

      {notice === "mfa-required" ? (
        <Alert variant="warning" title="Two-factor verification required">
          {nextPath
            ? "Verify an authenticator code below to continue to the admin page you requested."
            : "Verify an authenticator code below to unlock the admin workspace."}
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: ShieldCheck,
            title: "AAL2 enforced in the database",
            body: "Sensitive moderation actions check your session's security level on the server, not only in the interface."
          },
          {
            icon: KeyRound,
            title: "Fresh code for high-risk actions",
            body: "Approving, rejecting, suspending and closing require a code confirmed within the last 15 minutes.",
          },
          {
            icon: ShieldCheck,
            title: "Audited decisions",
            body: "Moderation writes append-only audit rows with actor, reason, previous and new state, and a correlation ID.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <Badge variant="brand">Live</Badge>
              </div>
              <h2 className="mt-4 font-display text-base font-bold tracking-[-0.02em] text-ink">
                {item.title}
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.body}</p>
            </Card>
          );
        })}
      </div>

      <MfaManager context={security} nextPath={nextPath || undefined} required />

      <Card>
        <CardBody>
          <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
            About admin roles and recovery
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted">
            Administrator access is granted only through a trusted bootstrap
            process and cannot be assigned, upgraded or removed from ordinary
            workspace screens. {auth.profile?.fullName || auth.user.email || "This account"} keeps
            normal customer and seller access alongside the admin role. If you
            lose your authenticator, recover your account through the verified
            email recovery flow and ask another administrator to confirm your
            identity before enrolling a replacement device.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
