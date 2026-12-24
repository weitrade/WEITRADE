import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ArrowUpRight, Filter, UsersRound } from "lucide-react";
import Link from "next/link";

import {
  ModerationTabs,
  type ModerationTab,
} from "@/components/admin/moderation-tabs";
import { AdminHeader } from "@/components/admin/workspace";
import { SellerStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminSellers } from "@/lib/data/admin";
import { SELLER_STATUSES } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Seller applications"),
  };
}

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

export default async function AdminSellersPage({
  searchParams,
}: AdminSellersPageProps) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/sellers");
  const params = await searchParams;
  const rawStatus = typeof params.status === "string" ? params.status : null;
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const statusFilter =
    rawStatus && (SELLER_STATUSES as readonly string[]).includes(rawStatus)
      ? rawStatus
      : null;

  const result = await getAdminSellers(statusFilter, search || null);
  const activeTab =
    STATUS_TABS.find((tab) => tab.value === statusFilter) ?? STATUS_TABS[0];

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
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Marketplace review")}
        title={localize("Seller applications")}
        description={localize(
          "Every seller profile on record, with its owner, contact details and review status. Open an application to read the full business profile, approve, reject or suspend it with a written reason and review the audit history.",
        )}
        actions={
          <ButtonLink href="/admin/dashboard" variant="secondary">
            <Translation id="Back to overview" />
          </ButtonLink>
        }
      />

      <div className="space-y-5 rounded-panel border border-brand-100 bg-brand-50/60 p-4 sm:p-6">
        <form
          action="/admin/sellers"
          method="get"
          role="search"
          className="flex flex-col gap-2 sm:flex-row"
        >
          {statusFilter ? (
            <input type="hidden" name="status" value={statusFilter} />
          ) : null}
          <label htmlFor="admin-sellers-search" className="sr-only">
            {localize("Search seller applications")}
          </label>
          <input
            id="admin-sellers-search"
            name="q"
            type="search"
            defaultValue={search}
            placeholder={localize(
              "Search by applicant name, business name, shop name or email…",
            )}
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
            label={localize("Filter seller applications by status")}
          />
        </div>
      </div>

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {!result.error && result.data.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          eyebrow={
            statusFilter
              ? localize.format("Filter: {0}", [activeTab.label])
              : localize("No seller applications")
          }
          title={
            statusFilter
              ? localize.format("No seller applications with status “{0}”", [
                  activeTab.label,
                ])
              : localize("No seller profiles on record yet")
          }
          description={
            statusFilter
              ? localize(
                  "Try another status filter or clear the filter to see every seller application on record.",
                )
              : localize(
                  "Once a customer applies to sell through seller onboarding, their business details and review status will appear here for an administrator to review.",
                )
          }
          action={
            statusFilter ? (
              <ButtonLink href="/admin/sellers" variant="secondary">
                <Translation id="Clear filter" />
              </ButtonLink>
            ) : (
              <ButtonLink href="/admin/dashboard" variant="secondary">
                <Translation id="Back to overview" />
              </ButtonLink>
            )
          }
        />
      ) : null}

      {result.data.length > 0 ? (
        <>
          <p className="text-xs font-medium text-muted" aria-live="polite">
            {localize("Showing")} {result.data.length}{" "}
            {result.data.length === 1
              ? localize("application")
              : localize("applications")}
            {statusFilter
              ? localize.format(" with status “{0}”", [activeTab.label])
              : ""}
            {localize(", most recent first.")}
          </p>

          <div>
            <ul className="grid items-stretch gap-4 xl:grid-cols-2">
              {result.data.map((seller) => {
                const category = getCategoryDefinition(seller.businessCategory);
                const place =
                  [seller.district, seller.city].filter(Boolean).join(", ") ||
                  seller.country;
                const latestNote = seller.reviewNotes[0] ?? null;

                return (
                  <li
                    key={seller.id}
                    className="grid min-w-0 content-start gap-3 rounded-panel border border-line bg-white p-5 shadow-soft transition hover:border-brand-300 sm:grid-cols-2"
                  >
                    <div className="min-w-0">
                      <p className="font-display text-lg font-bold text-brand-950">
                        {seller.businessName}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {seller.businessEmail}
                        {seller.businessPhone
                          ? ` · ${seller.businessPhone}`
                          : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {category?.name ?? localize("No category set")} ·{" "}
                        {place}
                      </p>
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm text-ink-soft">
                        {seller.ownerName}
                      </p>
                      <p className="text-xs text-muted">{seller.ownerEmail}</p>
                      <p className="mt-0.5 text-xs text-muted">
                        {localize("Applied")} {localize.date(seller.createdAt)}
                      </p>
                    </div>

                    <div className="min-w-0 space-y-1.5">
                      <SellerStatusBadge status={seller.status} />
                      {latestNote ? (
                        <p className="max-w-full text-xs text-muted">
                          {latestNote.note || localize("Decision recorded")}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                      <Link
                        href={`/admin/sellers/${seller.id}`}
                        className="inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-line-strong bg-surface px-4 text-[0.8125rem] font-semibold text-ink transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
                      >
                        {localize("Review application")}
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
          {localize(
            "Showing the 200 most recent seller applications. Use the status filters to narrow the list.",
          )}
        </p>
      ) : null}
    </div>
  );
}
