import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ArrowUpRight, Filter, Store } from "lucide-react";
import Link from "next/link";

import {
  ModerationTabs,
  type ModerationTab,
} from "@/components/admin/moderation-tabs";
import { AdminHeader } from "@/components/admin/workspace";
import { ShopStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminShops } from "@/lib/data/admin";
import { PUBLIC_SHOP_STATUSES, SHOP_STATUSES } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Shops"),
  };
}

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

export default async function AdminShopsPage({
  searchParams,
}: AdminShopsPageProps) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/shops");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : null;
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const statusFilter =
    rawStatus && (SHOP_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : null;

  const result = await getAdminShops(statusFilter, search || null);
  const activeTab =
    STATUS_TABS.find((tab) => tab.value === statusFilter) ?? STATUS_TABS[0];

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
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Marketplace review")}
        title={localize("Shops")}
        description={localize(
          "Every shop on Weitrade, including private drafts and storefronts awaiting review. Open a shop to see its full details, moderation history and audit log, then approve, request changes, reject or suspend it with a written reason.",
        )}
        actions={
          <ButtonLink href="/admin/dashboard" variant="secondary">
            <Translation id="Back to overview" />
          </ButtonLink>
        }
      />

      <div className="space-y-5 rounded-panel border border-brand-100 bg-brand-50/60 p-4 sm:p-6">
        <form
          action="/admin/shops"
          method="get"
          role="search"
          className="flex flex-col gap-2 sm:flex-row"
        >
          {statusFilter ? (
            <input type="hidden" name="status" value={statusFilter} />
          ) : null}
          <label htmlFor="admin-shops-search" className="sr-only">
            {localize("Search shops")}
          </label>
          <input
            id="admin-shops-search"
            name="q"
            type="search"
            defaultValue={search}
            placeholder={localize("Search by shop name, address slug or city…")}
            className="h-11 min-w-0 flex-1 rounded-card border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
          />
          <button
            type="submit"
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white transition-colors hover:bg-brand-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            {localize("Search")}
          </button>
        </form>
        <div>
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold text-ink-soft">
            <Filter aria-hidden="true" className="size-3.5 text-accent-600" />
            {localize("Filter by status")}
          </div>
          <ModerationTabs
            tabs={tabs}
            label={localize("Filter shops by status")}
          />
        </div>
      </div>

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={Store}
          eyebrow={
            statusFilter
              ? localize.format("Filter: {0}", [activeTab.label])
              : localize("No shop records")
          }
          title={
            statusFilter
              ? localize.format("No shops with status “{0}”", [activeTab.label])
              : localize("No shops have been created yet")
          }
          description={
            statusFilter
              ? localize(
                  "Try another status filter or clear the filter to see every shop on the marketplace.",
                )
              : localize(
                  "Once an approved seller saves a draft or submits a storefront for review, it will appear here with its owner, status and location.",
                )
          }
          action={
            statusFilter ? (
              <ButtonLink href="/admin/shops" variant="secondary">
                <Translation id="Clear filter" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/admin/sellers" variant="secondary">
                <Translation id="Review seller applications" />
              </ButtonLink>
            )
          }
        />
      ) : null}

      {result.data.length > 0 ? (
        <>
          <p className="text-xs font-medium text-muted" aria-live="polite">
            {localize("Showing")} {result.data.length}{" "}
            {result.data.length === 1 ? localize("shop") : localize("shops")}
            {statusFilter
              ? localize.format(" with status “{0}”", [activeTab.label])
              : ""}
            {localize(", most recently updated first.")}
          </p>

          <div>
            <ul className="grid items-stretch gap-4 xl:grid-cols-2">
              {result.data.map((shop) => {
                const isPublic = PUBLIC_SHOP_STATUSES.includes(shop.status);
                const category = getCategoryDefinition(shop.category);
                const place =
                  [shop.district, shop.city].filter(Boolean).join(", ") ||
                  shop.country;

                return (
                  <li
                    key={shop.id}
                    className="grid min-w-0 content-start gap-3 rounded-panel border border-line bg-white p-5 shadow-soft transition hover:border-brand-300 sm:grid-cols-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-display text-lg font-bold text-brand-950">
                          {shop.name}
                        </p>
                        {isPublic ? (
                          <Link
                            href={`/shop/${shop.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={localize.format(
                              "Open public page for {0}",
                              [shop.name],
                            )}
                            className="inline-flex size-6 shrink-0 items-center justify-center rounded-full text-brand-700 transition-colors hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                          >
                            <ArrowUpRight
                              aria-hidden="true"
                              className="size-3.5"
                            />
                          </Link>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {localize("/shop/")}
                        {shop.slug} · {place}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {category?.name ?? localize("No category set")}
                        {shop.submittedAt
                          ? localize.format(" · Submitted {0}", [
                              localize.date(shop.submittedAt),
                            ])
                          : localize(" · Not submitted yet")}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm text-ink-soft">{shop.ownerName}</p>
                      <p className="text-xs text-muted">{shop.ownerEmail}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {localize("Updated")} {localize.date(shop.updatedAt)}
                      </p>
                    </div>

                    <div>
                      <ShopStatusBadge status={shop.status} />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <ButtonLink href={`/admin/shops/${shop.id}`} size="sm">
                        {localize("Review shop")}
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
          {localize(
            "Showing the 200 most recently updated shops. Use the status filters to narrow the list.",
          )}
        </p>
      ) : null}
    </div>
  );
}
