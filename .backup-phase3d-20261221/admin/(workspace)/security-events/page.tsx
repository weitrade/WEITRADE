import type { Metadata } from "next";
import { ShieldAlert } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminAuditLogs } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Security events",
};

export default async function AdminSecurityEventsPage() {
  await requireAdminMfa("/admin/security-events");
  const result = await getAdminAuditLogs({ actionPrefix: "role.", limit: 100 });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Security"
        title="Security events"
        description="Role grants, revocations and privileged account changes recorded in the append-only audit trail."
      />

      {result.error ? <Alert variant="error">{result.error}</Alert> : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No security events recorded yet"
          description="When role changes or security-sensitive actions occur, they appear here."
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card>
          <CardBody>
            <ul className="divide-y divide-line">
              {result.data.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="warning">{entry.action}</Badge>
                      <span className="font-mono text-xs text-muted">
                        Target {entry.entityId ? entry.entityId.slice(0, 8) : "—"}
                      </span>
                    </div>
                    {entry.reason ? (
                      <p className="text-sm text-ink-soft">Reason: {entry.reason}</p>
                    ) : null}
                    <p className="text-xs text-muted">
                      Actor: {entry.actorName ?? "System / bootstrap"}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {formatDate(entry.createdAt, {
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
