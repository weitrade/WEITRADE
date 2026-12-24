import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { KeyRound, ShieldCheck, Store, UserRound } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminRoleCounts } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Roles & permissions"),
  };
}

export default async function AdminRolesPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/roles");
  const result = await getAdminRoleCounts();
  const counts = result.data;

  const roleCards = [
    {
      role: "Customer",
      count: counts?.customer ?? 0,
      icon: UserRound,
      badge: "Default" as const,
      rules: [
        "Assigned automatically when a user registers.",
        "Allows browsing, profile management and submitting a seller application.",
        "Preserved when a user becomes a seller or administrator.",
      ],
    },
    {
      role: "Seller",
      count: counts?.seller ?? 0,
      icon: Store,
      badge: "Review required" as const,
      rules: [
        "Granted only after an administrator approves a seller application.",
        "Allows creating and managing multiple independent shops.",
        "Paused automatically when a seller account is suspended.",
      ],
    },
    {
      role: "Administrator",
      count: counts?.admin ?? 0,
      icon: ShieldCheck,
      badge: "AAL2 enforced" as const,
      rules: [
        "Granted only through a trusted bootstrap or controlled AAL2 admin process.",
        "Requires verified TOTP two-factor authentication for all admin actions.",
        "Cannot be self-assigned, self-removed, or removed from the last admin.",
      ],
    },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Security")}
        title={localize("Roles & permissions")}
        description={localize(
          "One account can hold customer, seller and administrator roles simultaneously without conflict. Workspace switching changes navigation only — never permissions.",
        )}
      />

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-3">
        {roleCards.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.role}>
              <CardBody className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex size-10 items-center justify-center rounded-card bg-brand-950 text-gold-300 ring-1 ring-inset ring-brand-100">
                    <Icon aria-hidden="true" className="size-4.5" />
                  </span>
                  <Badge variant="outline">{item.badge}</Badge>
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    {item.role}
                  </h2>
                  <p className="mt-1 font-display text-3xl font-extrabold tracking-[-0.04em] text-ink">
                    {item.count}
                  </p>
                  <p className="text-xs text-muted">
                    {localize("Active assignments")}
                  </p>
                </div>
                <ul className="space-y-2 border-t border-line pt-4 text-xs leading-relaxed text-ink-soft">
                  {item.rules.map((rule) => (
                    <li key={rule} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500"
                      />
                      {rule}
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          );
        })}
      </div>

      <Card className="bg-surface-muted/40">
        <CardBody className="flex flex-wrap items-center gap-3 text-sm text-ink-soft">
          <KeyRound aria-hidden="true" className="size-4 text-brand-700" />
          <span>
            {localize("Multi-role accounts right now:")}{" "}
            <strong className="font-semibold text-ink">
              {counts?.multiRoleUsers ?? 0}
            </strong>{" "}
            {localize("users hold more than one role.")}
          </span>
        </CardBody>
      </Card>
    </div>
  );
}
