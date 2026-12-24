import type { Metadata } from "next";
import { ArrowUpRight, Filter, UsersRound } from "lucide-react";
import Link from "next/link";

import { ModerationTabs, type ModerationTab } from "@/components/admin/moderation-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { SellerStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminSellers } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";
import { SELLER_STATUSES } from "@/types/domain";

export const metadata: Metadata = {
  title: "Seller applications",
};

const STATUS_TABS = [
  { label: "All", value: null },
  { label: "Draft", value: "draft" },
  { label: "Under review", value: "pending" },
  { label: "Changes requested", value: "changes_requested" },
  { label: "Approved", value: "approved" },
  { label: "Rejected", value: "rejected" },
  { label: "Suspended", value: "suspended" },
] as const;

interface AdminSellersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminSellersPage({ searchParams }: AdminSellersPageProps) {
  await requireAdminMfa("/admin/sellers");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : null;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const statusFilter =
    rawStatus && (SELLER_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : null;

  const result = await getAdminSellers(statusFilter, search || null);
  const activeTab = STATUS_TABS.find((tab) => tab.value === statusFilter) ?? STATUS_TABS[0];

  const tabs: ModerationTab[] = STATUS_TABS.map((tab) => {
    const query = new URLSearchParams();
    if (tab.value) query.set("status", tab.value);
    if (search) query.set("q", search);
    const qs = query.toString();
    return {
      label: tab.label,
      href: qs ? `/admin/sellers?${qs}` : "/admin/sellers",
      active: tab.value === statusFilter,
    };
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin workspace"
        title="Seller applications"
        description="Every seller profile on record, with its owner, contact details and review status. Open an application to read the full business profile, approve, reject or suspend it with a written reason and review the audit history."
        actions={
          <ButtonLink href="/admin/dashboard" variant="secondary">
            Back to overview
          </ButtonLink>
        }
      />

      <div className="space-y-4 rounded-card border border-line bg-surface p-4 shadow-soft sm:p-5">
        <form action="/admin/sellers" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
          {statusFilter ? <input type="hidden" name="status" value={statusFilter} /> : null}
          <label htmlFor="admin-sellers-search" className="sr-only">
            Search seller applications
          </label>
          <input
            id="admin-sellers-search"
            name="q"
            type="search"
            defaultValue={search}
            placeholder="Search by applicant name, business name, shop name or email…"
            className="h-10 flex-1 rounded-full border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
          />
          <button
            type="submit"
            className="inline-flex h-10 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            Search
          </button>
        </form>
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <Filter aria-hidden="true" className="size-3.5 text-accent-600" />
            Filter by status
          </div>
          <ModerationTabs tabs={tabs} label="Filter seller applications by status" />
        </div>
      </div>

      {result.error ? <Alert variant="error">{result.error}</Alert> : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          eyebrow={statusFilter ? `Filter: ${activeTab.label}` : "No seller applications"}
          title={
            statusFilter
              ? `No seller applications with status “${activeTab.label}”`
              : "No seller profiles on record yet"
          }
          description={
            statusFilter
              ? "Try another status filter or clear the filter to see every seller application on record."
              : "Once a customer applies to sell through seller onboarding, their business details and review status will appear here for an administrator to review."
          }
          action={
            statusFilter ? (
              <ButtonLink href="/admin/sellers" variant="secondary">
                Clear filter
              </ButtonLink>
            ) : (
              <ButtonLink href="/admin/dashboard" variant="secondary">
                Back to overview
              </ButtonLink>
            )
          }
        />
      ) : null}

      {result.data.length > 0 ? (
        <>
          <p className="text-xs font-medium text-muted" aria-live="polite">
            Showing {result.data.length}{" "}
            {result.data.length === 1 ? "application" : "applications"}
            {statusFilter ? ` with status “${activeTab.label}”` : ""}, most recent
            first.
          </p>

          <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
            <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_auto_auto] items-center gap-4 border-b border-line bg-surface-muted/60 px-5 py-3 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted lg:grid">
              <span>Business</span>
              <span>Owner</span>
              <span>Status</span>
              <span className="text-right">Review</span>
            </div>

            <ul className="divide-y divide-line">
              {result.data.map((seller) => {
                const category = getCategoryDefinition(seller.businessCategory);
                const place =
                  [seller.district, seller.city].filter(Boolean).join(", ") || seller.country;
                const latestNote = seller.reviewNotes[0] ?? null;

                return (
                  <li
                    key={seller.id}
                    className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.3fr)_auto_auto] lg:items-center lg:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{seller.businessName}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {seller.businessEmail}
                        {seller.businessPhone ? ` · ${seller.businessPhone}` : ""}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {category?.name ?? "No category set"} · {place}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm text-ink-soft">{seller.ownerName}</p>
                      <p className="truncate text-xs text-muted">{seller.ownerEmail}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        Applied {formatDate(seller.createdAt)}
                      </p>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <SellerStatusBadge status={seller.status} />
                      {latestNote ? (
                        <p className="max-w-56 truncate text-xs text-muted">
                          {latestNote.note || "Decision recorded"}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-2 lg:justify-end">
                      <Link
                        href={`/admin/sellers/${seller.id}`}
                        className="inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line-strong bg-surface px-4 text-[0.8125rem] font-semibold text-ink transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                      >
                        Review application
                        <ArrowUpRight aria-hidden="true" className="size-3.5" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      ) : null}

      {result.data.length >= 200 ? (
        <p className="text-xs text-muted">
          Showing the 200 most recent seller applications. Use the status filters
          to narrow the list.
        </p>
      ) : null}
    </div>
  );
}
