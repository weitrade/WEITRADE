import type { Metadata } from "next";
import { Activity } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminAuditLogs } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Activity",
};

export default async function AdminActivityPage() {
  await requireAdminMfa("/admin/activity");
  const result = await getAdminAuditLogs({ limit: 50 });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Overview"
        title="Platform activity"
        description="Latest status changes, moderation decisions and role updates across Weitrade."
      />

      {result.error ? <Alert variant="error">{result.error}</Alert> : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={Activity}
          title="No activity recorded yet"
          description="Recent shop reviews, seller decisions and role updates will show up here as they happen."
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card>
          <CardBody>
            <ol className="divide-y divide-line">
              {result.data.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-4 first:pt-1 last:pb-1"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={entry.action.startsWith("role.") ? "warning" : "brand"}>
                        {entry.action.replace(/[_.]+/g, " ")}
                      </Badge>
                      <span className="text-xs text-muted">{entry.entityType}</span>
                    </div>
                    {entry.reason ? (
                      <p className="text-sm text-ink-soft">{entry.reason}</p>
                    ) : null}
                    <p className="text-xs text-muted">
                      Actor: {entry.actorName ?? "System"}
                      {entry.correlationId ? ` · Ref ${entry.correlationId.slice(0, 8)}` : ""}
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
            </ol>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
