import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ScrollText, ShieldAlert } from "lucide-react";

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
    title: translated("Audit logs"),
  };
}

interface AuditLogsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminAuditLogsPage({
  searchParams,
}: AuditLogsPageProps) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/audit-logs");
  const params = await searchParams;
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const entityType =
    typeof params.entity === "string" ? params.entity.trim() : "";

  const result = await getAdminAuditLogs({
    search: search || null,
    entityType: entityType || null,
    limit: 150,
  });

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Security & compliance")}
        title={localize("Audit logs")}
        description={localize(
          "Append-only record of moderation decisions, status transitions and role changes. Audit rows cannot be edited or deleted by administrators.",
        )}
      />

      <form
        action="/admin/audit-logs"
        method="get"
        role="search"
        className="flex flex-col gap-2 rounded-panel border border-line bg-surface p-4 shadow-soft sm:flex-row"
      >
        <label htmlFor="audit-search" className="sr-only">
          {localize("Search audit logs")}
        </label>
        <input
          id="audit-search"
          name="q"
          type="search"
          defaultValue={search}
          placeholder={localize("Search action, entity type or reason…")}
          className="h-11 min-w-0 flex-1 rounded-card border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
        />
        <select
          name="entity"
          aria-label={localize("Filter by entity type")}
          defaultValue={entityType}
          className="h-11 min-w-0 rounded-card border border-line bg-canvas px-4 text-sm text-ink focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
        >
          <option value="">{localize("All entities")}</option>
          <option value="shop">{localize("Shops")}</option>
          <option value="seller_profile">
            {localize("Seller applications")}
          </option>
          <option value="user_role">{localize("User roles")}</option>
        </select>
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-900"
        >
          {localize("Filter")}
        </button>
      </form>

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={localize("No audit events match")}
          description={localize(
            "Audited shop, seller and role actions appear here automatically once performed.",
          )}
        />
      ) : null}

      {result.data.length > 0 ? (
        <Card className="overflow-hidden">
          <ol className="divide-y divide-line">
            {result.data.map((entry) => {
              const prev = entry.previousState
                ? JSON.stringify(entry.previousState)
                : null;
              const next = entry.newState
                ? JSON.stringify(entry.newState)
                : null;
              return (
                <li
                  key={entry.id}
                  className="grid gap-4 p-5 hover:bg-brand-50/40 sm:grid-cols-2 xl:grid-cols-3"
                >
                  <div className="min-w-0 text-sm">
                    <p className="market-label mb-2">{localize("When")}</p>
                    {localize.date(entry.createdAt, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="market-label mb-2">{localize("Action")}</p>
                    <Badge
                      variant={
                        entry.action.startsWith("role.") ? "warning" : "brand"
                      }
                    >
                      {entry.action}
                    </Badge>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="market-label mb-2">{localize("Target")}</p>
                    <p className="font-semibold">{entry.entityType}</p>
                    <p className="font-mono text-[0.6875rem] text-muted">
                      {entry.entityId ? entry.entityId.slice(0, 8) : "—"}
                    </p>
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="market-label mb-2">{localize("Actor")}</p>
                    {entry.actorName ?? localize("System")}
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="market-label mb-2">
                      {localize("Change / reason")}
                    </p>
                    {prev || next ? (
                      <p className="font-mono text-[0.6875rem] text-muted">
                        {prev ?? "∅"} → {next ?? "∅"}
                      </p>
                    ) : null}
                    {entry.reason ? (
                      <p className="mt-1 break-words text-ink">
                        {entry.reason}
                      </p>
                    ) : null}
                  </div>
                  <div className="min-w-0 text-sm">
                    <p className="market-label mb-2">{localize("Reference")}</p>
                    {entry.correlationId
                      ? entry.correlationId.slice(0, 8)
                      : "—"}
                  </div>
                </li>
              );
            })}
          </ol>
          <CardBody className="border-t border-line bg-canvas/40 py-3 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert
                aria-hidden="true"
                className="size-3.5 text-brand-700"
              />
              {localize(
                "Passwords, tokens, OTP codes and MFA secrets are never stored in audit records.",
              )}
            </span>
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
