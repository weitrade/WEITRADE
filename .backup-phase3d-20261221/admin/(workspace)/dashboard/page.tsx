import type { Metadata } from "next";
import {
  ArrowRight,
  Ban,
  CircleCheck,
  Clock,
  Gavel,
  ScrollText,
  ShieldCheck,
  Store,
  UserCheck,
  UsersRound,
} from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { SellerStatusBadge, ShopStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminAuditLogs, getAdminOverview } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Admin dashboard",
};

export default async function AdminDashboardPage() {
  const { security } = await requireAdminMfa("/admin/dashboard");
  const [overview, recentActivity] = await Promise.all([
    getAdminOverview(),
    getAdminAuditLogs({ limit: 6 }),
  ]);

  if (overview.error || !overview.data) {
    return (
      <div className="space-y-8">
        <PageHeader
          eyebrow="Admin console"
          title="Marketplace overview"
          description="Live counts and review queues across Weitrade."
        />
        <Alert variant="error" title="Marketplace data could not be loaded">
          {overview.error ?? "Refresh the page to try again."}
        </Alert>
      </div>
    );
  }

  const { counts, pendingShops, pendingSellers } = overview.data;

  const stats = [
    {
      label: "Registered users",
      value: counts.users,
      hint: "All accounts on Weitrade",
      icon: UsersRound,
      tone: "bg-brand-50 text-brand-700 ring-brand-100",
    },
    {
      label: "Active customers",
      value: counts.customers,
      hint: "Accounts with the customer role",
      icon: UserCheck,
      tone: "bg-[#e6eef8] text-[#2b5f92] ring-[#c8d8eb]",
    },
    {
      label: "Verified sellers",
      value: counts.verifiedSellers,
      hint: `${counts.sellers} total applications on file`,
      icon: CircleCheck,
      tone: "bg-[#e9f0e6] text-[#4d7346] ring-[#c8d8c2]",
    },
    {
      label: "Approved shops",
      value: counts.approvedShops,
      hint: "Ready to go live or approved",
      icon: Store,
      tone: "bg-brand-50 text-brand-700 ring-brand-100",
    },
    {
      label: "Active shops",
      value: counts.activeShops,
      hint: "Visible to shoppers right now",
      icon: Store,
      tone: "bg-[#f8eed5] text-[#8a641a] ring-[#e5d3a4]",
    },
    {
      label: "Pending sellers",
      value: counts.pendingSellers,
      hint: `${counts.changesRequestedSellers} awaiting changes`,
      icon: Clock,
      tone: "bg-accent-50 text-accent-700 ring-accent-200",
    },
    {
      label: "Pending shops",
      value: counts.pendingShops,
      hint: "Storefronts waiting for review",
      icon: Gavel,
      tone: "bg-accent-50 text-accent-700 ring-accent-200",
    },
    {
      label: "Suspended shops",
      value: counts.suspendedShops,
      hint: "Hidden from public view",
      icon: Ban,
      tone: "bg-[#f9e8e7] text-[#a04a46] ring-[#e7c1be]",
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin console"
        title="Marketplace overview"
        description="Live account, seller and storefront counts with your moderation queues. Sales, orders and revenue appear here once checkout launches."
        actions={
          <>
            <ButtonLink href="/admin/shops" variant="secondary">
              Review shops
            </ButtonLink>
            <ButtonLink href="/admin/sellers">
              Seller applications
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200/70 bg-brand-50/70 px-4 py-3 text-xs text-brand-900">
        <span className="flex items-center gap-2 font-medium">
          <ShieldCheck aria-hidden="true" className="size-4 text-brand-700" />
          Signed in with two-factor authentication (AAL2) · {counts.admins} administrator{" "}
          {counts.admins === 1 ? "account" : "accounts"} active
        </span>
        <Link
          href="/admin/security"
          className="font-semibold text-brand-800 underline underline-offset-4 hover:text-brand-950"
        >
          {security.security.recentAal2 ? "Manage MFA" : "Re-confirm code for high-risk actions"}
        </Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  {stat.label}
                </p>
                <span
                  className={`inline-flex size-9 items-center justify-center rounded-xl ring-1 ring-inset ${stat.tone}`}
                >
                  <Icon aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-extrabold tracking-[-0.04em] text-ink">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{stat.hint}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardBody>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                  Review queue
                </p>
                <h2 className="mt-1.5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  Shops awaiting approval
                </h2>
              </div>
              <Badge variant={counts.pendingShops > 0 ? "warning" : "neutral"}>
                {counts.pendingShops} in review
              </Badge>
            </div>

            {pendingShops.length === 0 ? (
              <EmptyState
                compact
                icon={CircleCheck}
                className="mt-5"
                title="No shops waiting for review"
                description="Submitted storefronts appear here when sellers ask to go live."
              />
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {pendingShops.map((shop) => (
                  <li
                    key={shop.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/shops/${shop.id}`}
                        className="block truncate text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                      >
                        {shop.name}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {shop.ownerName} · /shop/{shop.slug}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <ShopStatusBadge status={shop.status} />
                      <span className="hidden text-xs text-muted sm:inline">
                        {formatDate(shop.updatedAt)}
                      </span>
                      <ButtonLink href={`/admin/shops/${shop.id}`} size="sm">
                        Review
                      </ButtonLink>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <ButtonLink
              href="/admin/shops?status=pending_review"
              variant="ghost"
              size="sm"
              className="mt-4 -ml-2"
            >
              View shops awaiting review
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                  Review queue
                </p>
                <h2 className="mt-1.5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  Seller applications
                </h2>
              </div>
              <Badge variant={counts.pendingSellers > 0 ? "warning" : "neutral"}>
                {counts.pendingSellers} pending
              </Badge>
            </div>

            {pendingSellers.length === 0 ? (
              <EmptyState
                compact
                icon={CircleCheck}
                className="mt-5"
                title="No seller applications waiting"
                description="You haven't received any new applications to review yet."
              />
            ) : (
              <ul className="mt-4 divide-y divide-line">
                {pendingSellers.map((seller) => (
                  <li
                    key={seller.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/sellers/${seller.id}`}
                        className="block truncate text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                      >
                        {seller.businessName}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {seller.ownerName}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2.5">
                      <SellerStatusBadge status={seller.status} />
                      <span className="hidden text-xs text-muted sm:inline">
                        {formatDate(seller.createdAt)}
                      </span>
                      <ButtonLink href={`/admin/sellers/${seller.id}`} size="sm">
                        Review
                      </ButtonLink>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <ButtonLink
              href="/admin/sellers?status=pending"
              variant="ghost"
              size="sm"
              className="mt-4 -ml-2"
            >
              View pending seller applications
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardBody>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                <ScrollText aria-hidden="true" className="size-4" />
              </span>
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                  Audit activity
                </p>
                <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  Recent platform actions
                </h2>
              </div>
            </div>
            <ButtonLink href="/admin/audit-logs" variant="secondary" size="sm">
              Full audit log
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </ButtonLink>
          </div>

          {recentActivity.data.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              No audited admin or status-change events have been recorded yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {recentActivity.data.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-1 last:pb-0 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {entry.action.replace(/[_.]+/g, " ").replace(/^./, (c) => c.toUpperCase())}
                    </p>
                    <p className="text-xs text-muted">
                      {entry.entityType} · by {entry.actorName ?? "System"}
                      {entry.reason ? ` · “${entry.reason}”` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {formatDate(entry.createdAt, {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
