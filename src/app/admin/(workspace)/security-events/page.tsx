import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminAuditLogs } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Security events"),
  };
}

export default async function AdminSecurityEventsPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/security-events");
  const result = await getAdminAuditLogs({ actionPrefix: "role.", limit: 100 });

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Security")}
        title={localize("Security events")}
        description={localize(
          "Role grants, revocations and privileged account changes recorded in the append-only audit trail.",
        )}
      />

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title={localize("No security events recorded yet")}
          description={localize(
            "When role changes or security-sensitive actions occur, they appear here.",
          )}
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card>
          <CardBody>
            <ul className="ml-2 space-y-5 border-l-2 border-brand-100 pl-5">
              {result.data.map((entry) => (
                <li
                  key={entry.id}
                  className="relative flex flex-wrap items-start justify-between gap-3 rounded-card bg-surface-muted/60 p-4 before:absolute before:-left-[27px] before:top-6 before:size-3 before:rounded-full before:bg-brand-700 before:ring-4 before:ring-brand-50"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warning">{entry.action}</Badge>
                      <span className="font-mono text-xs text-muted">
                        {localize("Target")}{" "}
                        {entry.entityId ? entry.entityId.slice(0, 8) : "—"}
                      </span>
                    </div>
                    {entry.reason ? (
                      <p className="text-sm text-ink-soft">
                        {localize("Reason:")} {entry.reason}
                      </p>
                    ) : null}
                    <p className="text-xs text-muted">
                      {localize("Actor:")}{" "}
                      {entry.actorName ?? localize("System / bootstrap")}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {localize.date(entry.createdAt, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
