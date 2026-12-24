import type { Metadata } from "next";
import { ScrollText, ShieldAlert } from "lucide-react";

import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminAuditLogs } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Audit logs",
};

interface AuditLogsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminAuditLogsPage({ searchParams }: AuditLogsPageProps) {
  await requireAdminMfa("/admin/audit-logs");
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const entityType = typeof params.entity === "string" ? params.entity.trim() : "";

  const result = await getAdminAuditLogs({
    search: search || null,
    entityType: entityType || null,
    limit: 150,
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Security & compliance"
        title="Audit logs"
        description="Append-only record of moderation decisions, status transitions and role changes. Audit rows cannot be edited or deleted by administrators."
      />

      <form
        action="/admin/audit-logs"
        method="get"
        role="search"
        className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4 shadow-soft sm:flex-row"
      >
        <label htmlFor="audit-search" className="sr-only">
          Search audit logs
        </label>
        <input
          id="audit-search"
          name="q"
          type="search"
          defaultValue={search}
          placeholder="Search action, entity type or reason…"
          className="h-10 flex-1 rounded-full border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
        />
        <select
          name="entity"
          aria-label="Filter by entity type"
          defaultValue={entityType}
          className="h-10 rounded-full border border-line bg-canvas px-4 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
        >
          <option value="">All entities</option>
          <option value="shop">Shops</option>
          <option value="seller_profile">Seller applications</option>
          <option value="user_role">User roles</option>
        </select>
        <button
          type="submit"
          className="inline-flex h-10 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
        >
          Filter
        </button>
      </form>

      {result.error ? <Alert variant="error">{result.error}</Alert> : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No audit events match"
          description="Audited shop, seller and role actions appear here automatically once performed."
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line bg-surface-muted/60 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  <th className="px-5 py-3">When</th>
                  <th className="px-5 py-3">Action</th>
                  <th className="px-5 py-3">Target</th>
                  <th className="px-5 py-3">Actor</th>
                  <th className="px-5 py-3">Change / Reason</th>
                  <th className="px-5 py-3">Ref</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {result.data.map((entry) => {
                  const prev = entry.previousState ? JSON.stringify(entry.previousState) : null;
                  const next = entry.newState ? JSON.stringify(entry.newState) : null;
                  return (
                    <tr key={entry.id} className="align-top hover:bg-canvas/60">
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-muted">
                        {formatDate(entry.createdAt, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge variant={entry.action.startsWith("role.") ? "warning" : "brand"}>
                          {entry.action}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-ink-soft">
                        <p className="font-semibold">{entry.entityType}</p>
                        <p className="font-mono text-[0.6875rem] text-muted">
                          {entry.entityId ? entry.entityId.slice(0, 8) : "—"}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-ink-soft">
                        {entry.actorName ?? "System"}
                      </td>
                      <td className="max-w-xs px-5 py-3.5 text-xs text-ink-soft">
                        {prev || next ? (
                          <p className="font-mono text-[0.6875rem] text-muted">
                            {prev ?? "∅"} → {next ?? "∅"}
                          </p>
                        ) : null}
                        {entry.reason ? (
                          <p className="mt-1 break-words text-ink">{entry.reason}</p>
                        ) : null}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 font-mono text-[0.6875rem] text-muted">
                        {entry.correlationId ? entry.correlationId.slice(0, 8) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <CardBody className="border-t border-line bg-canvas/40 py-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert aria-hidden="true" className="size-3.5 text-brand-700" />
              Passwords, tokens, OTP codes and MFA secrets are never stored in audit records.
            </span>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
