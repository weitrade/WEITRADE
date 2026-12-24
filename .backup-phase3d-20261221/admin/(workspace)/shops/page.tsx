import type { Metadata } from "next";
import { ArrowUpRight, Filter, Store } from "lucide-react";
import Link from "next/link";

import { ModerationTabs, type ModerationTab } from "@/components/admin/moderation-tabs";
import { PageHeader } from "@/components/shared/page-header";
import { ShopStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminShops } from "@/lib/data/admin";
import { formatDate } from "@/lib/utils";
import { PUBLIC_SHOP_STATUSES, SHOP_STATUSES } from "@/types/domain";

export const metadata: Metadata = {
  title: "Shops",
};

const STATUS_TABS = [
  { label: "All", value: null },
  { label: "In review", value: "pending_review" },
  { label: "Changes requested", value: "changes_requested" },
  { label: "Approved", value: "approved" },
  { label: "Active", value: "active" },
  { label: "Rejected", value: "rejected" },
  { label: "Suspended", value: "suspended" },
  { label: "Draft", value: "draft" },
  { label: "Closed", value: "closed" },
] as const;

interface AdminShopsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminShopsPage({ searchParams }: AdminShopsPageProps) {
  await requireAdminMfa("/admin/shops");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : null;
  const search = typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const statusFilter =
    rawStatus && (SHOP_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : null;

  const result = await getAdminShops(statusFilter, search || null);
  const activeTab = STATUS_TABS.find((tab) => tab.value === statusFilter) ?? STATUS_TABS[0];

  const tabs: ModerationTab[] = STATUS_TABS.map((tab) => {
    const query = new URLSearchParams();
    if (tab.value) query.set("status", tab.value);
    if (search) query.set("q", search);
    const qs = query.toString();
    return {
      label: tab.label,
      href: qs ? `/admin/shops?${qs}` : "/admin/shops",
      active: tab.value === statusFilter,
    };
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Admin workspace"
        title="Shops"
        description="Every shop on Weitrade, including private drafts and storefronts awaiting review. Open a shop to see its full details, moderation history and audit log, then approve, request changes, reject or suspend it with a written reason."
        actions={
          <ButtonLink href="/admin/dashboard" variant="secondary">
            Back to overview
          </ButtonLink>
        }
      />

      <div className="space-y-4 rounded-card border border-line bg-surface p-4 shadow-soft sm:p-5">
        <form action="/admin/shops" method="get" role="search" className="flex flex-col gap-2 sm:flex-row">
          {statusFilter ? <input type="hidden" name="status" value={statusFilter} /> : null}
          <label htmlFor="admin-shops-search" className="sr-only">
            Search shops
          </label>
          <input
            id="admin-shops-search"
            name="q"
            type="search"
            defaultValue={search}
            placeholder="Search by shop name, address slug or city…"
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
          <ModerationTabs tabs={tabs} label="Filter shops by status" />
        </div>
      </div>

      {result.error ? <Alert variant="error">{result.error}</Alert> : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={Store}
          eyebrow={statusFilter ? `Filter: ${activeTab.label}` : "No shop records"}
          title={
            statusFilter
              ? `No shops with status “${activeTab.label}”`
              : "No shops have been created yet"
          }
          description={
            statusFilter
              ? "Try another status filter or clear the filter to see every shop on the marketplace."
              : "Once an approved seller saves a draft or submits a storefront for review, it will appear here with its owner, status and location."
          }
          action={
            statusFilter ? (
              <ButtonLink href="/admin/shops" variant="secondary">
                Clear filter
              </ButtonLink>
            ) : (
              <ButtonLink href="/admin/sellers" variant="secondary">
                Review seller applications
              </ButtonLink>
            )
          }
        />
      ) : null}

      {result.data.length > 0 ? (
        <>
          <p className="text-xs font-medium text-muted" aria-live="polite">
            Showing {result.data.length}{" "}
            {result.data.length === 1 ? "shop" : "shops"}
            {statusFilter ? ` with status “${activeTab.label}”` : ""}, most recently
            updated first.
          </p>

          <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
            <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_auto_auto] items-center gap-4 border-b border-line bg-surface-muted/60 px-5 py-3 text-[0.65rem] font-semibold uppercase tracking-[0.12em] text-muted lg:grid">
              <span>Shop</span>
              <span>Owner</span>
              <span>Status</span>
              <span className="text-right">Review</span>
            </div>

            <ul className="divide-y divide-line">
              {result.data.map((shop) => {
                const isPublic = PUBLIC_SHOP_STATUSES.includes(shop.status);
                const category = getCategoryDefinition(shop.category);
                const place =
                  [shop.district, shop.city].filter(Boolean).join(", ") || shop.country;

                return (
                  <li
                    key={shop.id}
                    className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.1fr)_auto_auto] lg:items-center lg:gap-4"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate font-semibold text-ink">{shop.name}</p>
                        {isPublic ? (
                          <Link
                            href={`/shop/${shop.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open public page for ${shop.name}`}
                            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                          >
                            <ArrowUpRight aria-hidden="true" className="size-3.5" />
                          </Link>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        /shop/{shop.slug} · {place}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {category?.name ?? "No category set"}
                        {shop.submittedAt
                          ? ` · Submitted ${formatDate(shop.submittedAt)}`
                          : " · Not submitted yet"}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm text-ink-soft">{shop.ownerName}</p>
                      <p className="truncate text-xs text-muted">{shop.ownerEmail}</p>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        Updated {formatDate(shop.updatedAt)}
                      </p>
                    </div>

                    <div>
                      <ShopStatusBadge status={shop.status} />
                    </div>

                    <div className="flex items-center gap-2 lg:justify-end">
                      <ButtonLink href={`/admin/shops/${shop.id}`} size="sm">
                        Review shop
                      </ButtonLink>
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
          Showing the 200 most recently updated shops. Use the status filters to
          narrow the list.
        </p>
      ) : null}
    </div>
  );
}
