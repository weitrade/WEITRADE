import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ShieldCheck, UserCheck } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getRoleLabel } from "@/lib/auth/roles";
import { getAdminAdministrators } from "@/lib/data/admin";
import type { AppRole } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Administrators"),
  };
}

export default async function AdminAdministratorsPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/administrators");
  const result = await getAdminAdministrators();

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Security")}
        title={localize("Administrator accounts")}
        description={localize(
          "Accounts that hold marketplace administrator privileges. Every admin account must verify a TOTP authenticator app before accessing protected consoles.",
        )}
      />

      <Alert variant="info" title={localize("Additive multi-role model")}>
        {localize(
          "Administrators keep normal customer access and may apply to become sellers through the standard review process. Role changes are audited and never self-assigned.",
        )}
      </Alert>

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title={localize("No administrator records returned")}
          description={localize(
            "Verify your session has two-factor authentication enabled.",
          )}
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card className="overflow-hidden">
          <ul className="grid gap-4 p-4 xl:grid-cols-2">
            {result.data.map((admin) => (
              <li
                key={admin.userId}
                className="flex flex-col items-start gap-4 rounded-card border border-brand-100 bg-brand-50/60 p-5"
              >
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-semibold text-ink">
                    <ShieldCheck
                      aria-hidden="true"
                      className="size-4 text-brand-700"
                    />
                    <span className="break-words">{admin.fullName}</span>
                  </p>
                  <p className="mt-0.5 break-words text-xs text-muted">
                    {admin.email}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {localize("Admin role granted")}{" "}
                    {localize.date(admin.grantedAt)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {admin.roles.map((role) => (
                    <Badge
                      key={role}
                      variant={
                        role === "admin"
                          ? "dark"
                          : role === "seller"
                            ? "accent"
                            : "brand"
                      }
                    >
                      {localize(getRoleLabel(role as AppRole))}
                    </Badge>
                  ))}
                </div>
              </li>
            ))}
          </ul>
          <CardBody className="border-t border-line bg-canvas/40 py-3 text-xs text-muted">
            {localize(
              "To grant or remove administrator privileges, use a controlled, audited process with two-factor confirmation. Administrators cannot remove their own admin role or remove the last administrator account.",
            )}
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
