import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { Activity } from "lucide-react";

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
    title: translated("Activity"),
  };
}

export default async function AdminActivityPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/activity");
  const result = await getAdminAuditLogs({ limit: 50 });

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Overview")}
        title={localize("Platform activity")}
        description={localize(
          "Latest status changes, moderation decisions and role updates across Weitrade.",
        )}
      />

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={Activity}
          title={localize("No activity recorded yet")}
          description={localize(
            "Recent shop reviews, seller decisions and role updates will show up here as they happen.",
          )}
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card>
          <CardBody>
            <ol className="ml-2 space-y-5 border-l-2 border-brand-100 pl-5">
              {result.data.map((entry) => (
                <li
                  key={entry.id}
                  className="relative flex flex-wrap items-start justify-between gap-3 rounded-card bg-surface-muted/60 p-4 before:absolute before:-left-[27px] before:top-6 before:size-3 before:rounded-full before:bg-brand-700 before:ring-4 before:ring-brand-50"
                >
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant={
                          entry.action.startsWith("role.") ? "warning" : "brand"
                        }
                      >
                        {entry.action.replace(/[_.]+/g, " ")}
                      </Badge>
                      <span className="text-xs text-muted">
                        {entry.entityType}
                      </span>
                    </div>
                    {entry.reason ? (
                      <p className="text-sm text-ink-soft">{entry.reason}</p>
                    ) : null}
                    <p className="text-xs text-muted">
                      {localize("Actor:")}{" "}
                      {entry.actorName ?? localize("System")}
                      {entry.correlationId
                        ? localize.format(" · Ref {0}", [
                            entry.correlationId.slice(0, 8),
                          ])
                        : ""}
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
            </ol>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
