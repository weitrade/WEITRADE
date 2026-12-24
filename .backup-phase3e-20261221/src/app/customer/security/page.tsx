import type { Metadata } from "next";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";

import { ChangeEmailForm, ChangePasswordForm } from "@/components/auth/account-security-forms";
import { MfaManager } from "@/components/auth/mfa-manager";
import { PageHeader } from "@/components/shared/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { requireUser } from "@/lib/auth/guards";
import { getAccountSecurity } from "@/lib/auth/mfa-server";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Security & sign-in",
};

export default async function CustomerSecurityPage() {
  const auth = await requireUser("/customer/security");
  const security = await getAccountSecurity();
  const identities = auth.user.identities ?? [];
  const emailVerified = Boolean(auth.user.email_confirmed_at);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Account security"
        title="Security & sign-in"
        description="Manage your password, email confirmation status, connected sign-in methods and optional two-factor authentication."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardBody className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <Mail aria-hidden="true" className="size-4" />
                </span>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  Email address
                </h2>
              </div>
              <Badge variant={emailVerified ? "success" : "warning"}>
                {emailVerified ? "Verified" : "Unverified"}
              </Badge>
            </div>
            <ChangeEmailForm currentEmail={auth.user.email ?? ""} />
          </CardBody>
        </Card>

        <Card>
          <CardBody className="space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                <KeyRound aria-hidden="true" className="size-4" />
              </span>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Connected sign-in methods
              </h2>
            </div>
            {identities.length === 0 ? (
              <p className="text-sm text-muted">Email and password sign-in is active.</p>
            ) : (
              <ul className="space-y-2.5">
                {identities.map((identity) => (
                  <li
                    key={identity.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-medium capitalize text-ink">{identity.provider}</span>
                    <span className="text-xs text-muted">
                      {identity.created_at ? `Linked ${formatDate(identity.created_at)}` : "Active"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-xs leading-relaxed text-muted">
              Additional providers only appear once enabled by the marketplace team.
              Accounts are never auto-linked from unverified emails.
            </p>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardBody className="space-y-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <ShieldCheck aria-hidden="true" className="size-4" />
            </span>
            <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
              Change password
            </h2>
          </div>
          <ChangePasswordForm />
        </CardBody>
      </Card>

      <MfaManager context={security} required={auth.isAdmin} />
    </div>
  );
}
