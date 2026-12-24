import type { Metadata } from "next";
import { ShieldCheck, UserCheck } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getRoleLabel } from "@/lib/auth/roles";
import { getAdminAdministrators } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";
import type { AppRole } from "@/types/domain";

export const metadata: Metadata = {
  title: "Administrators",
};

export default async function AdminAdministratorsPage() {
  await requireAdminMfa("/admin/administrators");
  const result = await getAdminAdministrators();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Security"
        title="Administrator accounts"
        description="Accounts that hold marketplace administrator privileges. Every admin account must verify a TOTP authenticator app before accessing protected consoles."
      />

      <Alert variant="info" title="Additive multi-role model">
        Administrators keep normal customer access and may apply to become sellers
        through the standard review process. Role changes are audited and never
        self-assigned.
      </Alert>

      {result.error ? <Alert variant="error">{result.error}</Alert> : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="No administrator records returned"
          description="Verify your session has two-factor authentication enabled."
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {result.data.map((admin) => (
              <li
                key={admin.userId}
                className="flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold text-ink">
                    <ShieldCheck aria-hidden="true" className="size-4 text-brand-700" />
                    <span className="truncate">{admin.fullName}</span>
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">{admin.email}</p>
                  <p className="mt-0.5 text-xs text-muted">
                    Admin role granted {formatDate(admin.grantedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {admin.roles.map((role) => (
                    <Badge
                      key={role}
                      variant={role === "admin" ? "dark" : role === "seller" ? "accent" : "brand"}
                    >
                      {getRoleLabel(role as AppRole)}
                    </Badge>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <CardBody className="border-t border-line bg-canvas/40 py-3 text-xs text-muted">
            To grant or remove administrator privileges, use a controlled, audited process
            with two-factor confirmation. Administrators cannot remove their own admin role
            or remove the last administrator account.
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
