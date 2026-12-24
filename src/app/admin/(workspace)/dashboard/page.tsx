import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { DashboardTitle, DashboardTiles } from "@/components/shared/dashboard";
import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  Ban,
  BarChart3,
  CircleCheck,
  CircleDollarSign,
  Clock,
  CreditCard,
  Eye,
  Percent,
  ScrollText,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCheck,
  UsersRound,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { BarList } from "@/components/charts/bar-list";
import { CHART_COLORS } from "@/components/charts/chart-colors";
import { DonutChart } from "@/components/charts/donut-chart";
import { AdminHeader } from "@/components/admin/workspace";
import { AdminMetric } from "@/components/admin/workspace";
import {
  SellerStatusBadge,
  ShopStatusBadge,
} from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getCategoryDefinition } from "@/config/marketplace";
import { requireAdminMfa } from "@/lib/auth/guards";
import {
  getAdminAuditLogs,
  getAdminBusinessMetrics,
  getAdminOverview,
  getAdminShopBreakdown,
} from "@/lib/data/admin";
import { money, currencies } from "@/lib/markets";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Admin dashboard"),
  };
}

export default async function AdminDashboardPage({
  searchParams,
}: { searchParams?: Promise<{ currency?: string }> } = {}) {
  const localize = translator(await getLocale());

  const selected = (await searchParams)?.currency;
  const currency = selected && currencies.includes(selected) ? selected : "RWF";
  const formatSales = (value: number) => money(value, currency);
  const { security } = await requireAdminMfa("/admin/dashboard");
  const [overview, recentActivity, metrics, breakdown] = await Promise.all([
    getAdminOverview(),
    getAdminAuditLogs({ limit: 6 }),
    getAdminBusinessMetrics({ currency }),
    getAdminShopBreakdown(),
  ]);

  if (overview.error || !overview.data) {
    return (
      <div className="space-y-6">
        <AdminHeader
          eyebrow={localize("Admin console")}
          title={localize("Dashboard")}
          description={localize(
            "Live counts and review queues across Weitrade.",
          )}
        />
        <Alert
          variant="error"
          title={localize("Marketplace data could not be loaded")}
        >
          {overview.error ?? localize("Refresh the page to try again.")}
        </Alert>
      </div>
    );
  }

  const { counts, pendingShops, pendingSellers } = overview.data;

  const otherShops = Math.max(
    0,
    counts.shops -
      counts.activeShops -
      counts.approvedShops -
      counts.pendingShops -
      counts.suspendedShops,
  );

  const shopSegments = [
    { label: "Active", value: counts.activeShops, color: CHART_COLORS.emerald },
    {
      label: "Approved",
      value: counts.approvedShops,
      color: CHART_COLORS.emeraldDeep,
    },
    {
      label: "Pending review",
      value: counts.pendingShops,
      color: CHART_COLORS.gold,
    },
    {
      label: "Suspended",
      value: counts.suspendedShops,
      color: CHART_COLORS.red,
    },
    { label: "Draft & other", value: otherShops, color: CHART_COLORS.slate },
  ];

  const otherOrders = Math.max(
    0,
    metrics.totalOrders -
      metrics.pendingOrders -
      metrics.deliveredOrders -
      metrics.cancelledOrders,
  );
  const orderSegments = [
    {
      label: "Delivered",
      value: metrics.deliveredOrders,
      color: CHART_COLORS.emeraldDeep,
    },
    {
      label: "Pending",
      value: metrics.pendingOrders,
      color: CHART_COLORS.gold,
    },
    {
      label: "Cancelled",
      value: metrics.cancelledOrders,
      color: CHART_COLORS.slate,
    },
    { label: "Shipped & other", value: otherOrders, color: CHART_COLORS.sky },
  ];

  const categoryItems = Object.entries(breakdown.byCategory)
    .map(([slug, count]) => ({
      label: getCategoryDefinition(slug)?.name ?? slug,
      value: count,
    }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 8)
    .map((item, index) => ({
      ...item,
      color: [
        CHART_COLORS.emerald,
        CHART_COLORS.emeraldDeep,
        CHART_COLORS.gold,
        CHART_COLORS.sky,
        CHART_COLORS.purple,
        CHART_COLORS.lime,
        CHART_COLORS.rose,
        CHART_COLORS.slate,
      ][index % 8],
    }));

  const totalProducts = metrics.publishedProducts;

  return (
    <div className="space-y-4">
      <DashboardTitle
        title={localize("Marketplace overview")}
        description={localize("Review applications and manage Weitrade.")}
      >
        <ButtonLink href={"/admin/reports?currency=" + currency} size="sm">
          <BarChart3 size={17} />
          {localize("Reports")}
        </ButtonLink>
      </DashboardTitle>
      <form className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-white p-3 text-sm">
        <label className="flex items-center gap-2 font-bold">
          {localize("Sales and commissions")}
          <select
            name="currency"
            defaultValue={currency}
            className="rounded-lg border border-line px-3 py-2"
          >
            {currencies.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <button className="rounded-lg bg-brand-700 px-4 py-2 font-bold text-white">
          {localize("Update")}
        </button>
        <span className="text-xs text-muted">
          {localize("Activity counts include all currencies")}
        </span>
      </form>
      <DashboardTiles
        items={[
          {
            label: "Shop reviews",
            value: counts.pendingShops,
            hint: "Pending approval",
            href: "/admin/shops?status=pending_review",
            icon: Store,
          },
          {
            label: "Seller applications",
            value: counts.pendingSellers,
            hint: "Pending approval",
            href: "/admin/sellers?status=pending",
            icon: UserCheck,
          },
          {
            label: "Total orders",
            value: metrics.error ? "—" : metrics.totalOrders,
            hint: "Order management",
            href: "/admin/orders",
            icon: ShoppingBag,
          },
          {
            label: "Customers",
            value: counts.customers,
            hint: "View accounts",
            href: "/admin/customers",
            icon: UsersRound,
          },
        ]}
      />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-200/70 bg-brand-50/70 px-4 py-3 text-xs text-brand-900">
        <span className="flex items-center gap-2 font-medium">
          <ShieldCheck aria-hidden="true" className="size-4 text-brand-700" />
          {localize("Signed in with two-factor authentication (AAL2) ·")}{" "}
          {counts.admins} {localize("administrator")}{" "}
          {counts.admins === 1 ? localize("account") : localize("accounts")}{" "}
          {localize("active")}
        </span>
        <Link
          href="/admin/security"
          className="font-semibold text-brand-800 underline underline-offset-4 hover:text-brand-950"
        >
          {security.security.recentAal2
            ? localize("Manage MFA")
            : localize("Re-confirm code for high-risk actions")}
        </Link>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <Card>
          <CardBody>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-700">
                  {localize("Moderation")}
                </p>
                <h2 className="mt-1.5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  {localize("Shops awaiting approval")}
                </h2>
              </div>
              <Badge variant={counts.pendingShops > 0 ? "warning" : "neutral"}>
                {counts.pendingShops} {localize("in review")}
              </Badge>
            </div>

            {pendingShops.length === 0 ? (
              <EmptyState
                compact
                icon={CircleCheck}
                className="mt-5"
                title={localize("No shops waiting for review")}
                description={localize(
                  "Submitted storefronts appear here when sellers ask to go live.",
                )}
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
                        className="block text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                      >
                        {shop.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {shop.ownerName} {localize("· /shop/")}
                        {shop.slug}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <ShopStatusBadge status={shop.status} />
                      <span className="hidden text-xs text-muted sm:inline">
                        {localize.date(shop.updatedAt)}
                      </span>
                      <ButtonLink href={`/admin/shops/${shop.id}`} size="sm">
                        {localize("Review")}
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
              {localize("View shops awaiting review")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </CardBody>
        </Card>

        <Card>
          <CardBody>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-700">
                  {localize("Moderation")}
                </p>
                <h2 className="mt-1.5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  {localize("Seller applications")}
                </h2>
              </div>
              <Badge
                variant={counts.pendingSellers > 0 ? "warning" : "neutral"}
              >
                {counts.pendingSellers} {localize("pending")}
              </Badge>
            </div>

            {pendingSellers.length === 0 ? (
              <EmptyState
                compact
                icon={CircleCheck}
                className="mt-5"
                title={localize("No seller applications waiting")}
                description={localize(
                  "You haven't received any new applications to review yet.",
                )}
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
                        className="block text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                      >
                        {seller.businessName}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {seller.ownerName}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <SellerStatusBadge status={seller.status} />
                      <span className="hidden text-xs text-muted sm:inline">
                        {localize.date(seller.createdAt)}
                      </span>
                      <ButtonLink
                        href={`/admin/sellers/${seller.id}`}
                        size="sm"
                      >
                        {localize("Review")}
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
              {localize("View pending seller applications")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </CardBody>
        </Card>
      </div>

      <nav
        aria-label={localize("Marketplace management")}
        className="flex flex-wrap gap-x-6 gap-y-1 rounded-card bg-brand-50 px-5 py-2"
      >
        {[
          ["Shops", "shops"],
          ["Seller applications", "sellers"],
          ["Products", "products"],
          ["Orders", "orders"],
        ].map(([name, path]) => (
          <Link key={path} className="market-link" href={"/admin/" + path}>
            {name}
            <ArrowRight size={15} />
          </Link>
        ))}
      </nav>
      <h2 className="font-display text-2xl font-bold tracking-tight">
        {localize("Business performance")}
      </h2>
      {metrics.error ? (
        <Alert
          variant="info"
          title={localize("Business metrics are not available right now")}
        >
          {localize(metrics.error)}
        </Alert>
      ) : null}
      {!metrics.error && (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          {" "}
          <AdminMetric
            label={localize("Published products")}
            value={totalProducts.toLocaleString()}
            hint={localize("Visible in the public catalogue")}
            icon={ShoppingBag}
          />
          <AdminMetric
            label={localize("Total orders")}
            value={metrics.totalOrders.toLocaleString()}
            hint={localize.format("{0} delivered · {1} cancelled", [
              metrics.deliveredOrders,
              metrics.cancelledOrders,
            ])}
            icon={CircleDollarSign}
          />
          <AdminMetric
            label={localize("Delivered order value")}
            value={formatSales(metrics.deliveredSalesRwf)}
            hint={localize("From delivered orders only · no estimates")}
            icon={Wallet}
          />
          <AdminMetric
            label={localize("Unpaid orders")}
            value={metrics.unpaidOrders.toLocaleString()}
            hint={localize("Payment is arranged outside the platform for now")}
            icon={CreditCard}
          />
          <AdminMetric
            label={localize("Active subscriptions")}
            value={metrics.activeSubscriptions.toLocaleString()}
            hint={localize.format("{0} seller applications on file", [
              counts.sellers,
            ])}
            icon={CircleCheck}
          />
          <AdminMetric
            label={localize("Shop visits & product views")}
            value={`${metrics.shopVisits.toLocaleString()} / ${metrics.productViews.toLocaleString()}`}
            hint={localize("Real storefront visits and product page views")}
            icon={Eye}
          />
        </div>
      )}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="relative overflow-hidden p-5 sm:p-6">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-14 size-40 rounded-full bg-brand-100/50 blur-2xl"
          />
          <div className="relative flex items-start justify-between gap-3">
            <div>
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-brand-700">
                {localize("Marketplace overview")}
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                {localize("Shop lifecycle")}
              </h2>
              <p className="mt-1 text-xs text-muted">
                {localize(
                  "Active, approved, pending and suspended storefronts.",
                )}
              </p>
            </div>
            <Link
              href="/admin/shops"
              aria-label={localize("Open shop moderation")}
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800"
            >
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </div>

          <div className="relative mt-5 flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row sm:gap-7">
            <DonutChart
              size={178}
              thickness={17}
              segments={shopSegments}
              centerValue={counts.shops.toLocaleString()}
              centerLabel={counts.shops === 1 ? "shop" : "shops"}
              ariaLabel={`Shop lifecycle: ${shopSegments
                .map((segment) => `${segment.label} ${segment.value}`)
                .join(", ")}`}
              className="mx-auto sm:mx-0"
            />
            <div className="w-full flex-1 space-y-3">
              {shopSegments.map((segment) => {
                const pct =
                  counts.shops > 0
                    ? Math.round((segment.value / counts.shops) * 100)
                    : 0;
                return (
                  <div key={segment.label}>
                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                      <span className="flex items-center gap-2 font-medium text-ink-soft">
                        <span
                          aria-hidden="true"
                          className="size-2 rounded-full"
                          style={{ backgroundColor: segment.color }}
                        />
                        {localize(segment.label)}
                      </span>
                      <span className="font-semibold text-ink">
                        {segment.value.toLocaleString()}
                        <span className="ml-1 font-normal text-muted">
                          {pct}%
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: segment.color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="relative mt-5 grid grid-cols-3 gap-2 border-t border-line pt-4 text-center">
            <div>
              <p className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink">
                {counts.users.toLocaleString()}
              </p>
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-muted">
                {localize("Users")}
              </p>
            </div>
            <div>
              <p className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink">
                {counts.customers.toLocaleString()}
              </p>
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-muted">
                {localize("Customers")}
              </p>
            </div>
            <div>
              <p className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink">
                {counts.verifiedSellers.toLocaleString()}
              </p>
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-muted">
                {localize("Sellers")}
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-brand-950">
              {localize("Order status")}
            </h2>
            <Link
              href="/admin/orders"
              aria-label={localize("View all orders")}
              className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-brand-300 hover:text-brand-800"
            >
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
          <p className="mt-1 text-xs text-muted">
            {localize("Platform-wide orders by fulfilment state.")}
          </p>
          <div className="mt-4 flex flex-col items-center gap-4">
            <DonutChart
              size={150}
              thickness={15}
              segments={orderSegments}
              centerValue={metrics.totalOrders.toLocaleString()}
              centerLabel="orders"
              ariaLabel={`Order status distribution: ${orderSegments
                .map((segment) => `${segment.label} ${segment.value}`)
                .join(", ")}`}
            />
            <div className="w-full">
              <BarList
                ariaLabel="Order counts by status"
                items={orderSegments.map((segment) => ({
                  label: segment.label,
                  value: segment.value,
                  color: segment.color,
                }))}
                emptyLabel={localize("No orders yet")}
              />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-brand-950">
              {localize("Shop categories")}
            </h2>
            <span className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted">
              <Store aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {localize("Storefronts by department.")}
          </p>
          {categoryItems.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              {breakdown.error ?? localize("No shops have been created yet.")}
            </p>
          ) : (
            <BarList
              className="mt-4"
              ariaLabel="Shops by category"
              items={categoryItems}
            />
          )}
          <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line pt-4 text-xs">
            <div className="rounded-xl bg-surface-muted/60 px-3 py-2">
              <p className="font-semibold text-ink">
                {localize("Pending shops")}
              </p>
              <p className="mt-0.5 text-muted">{counts.pendingShops}</p>
            </div>
            <div className="rounded-xl bg-surface-muted/60 px-3 py-2">
              <p className="font-semibold text-ink">
                {localize("Suspended shops")}
              </p>
              <p className="mt-0.5 text-muted">{counts.suspendedShops}</p>
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold tracking-tight text-brand-950">
              {localize("Business figures")}
            </h2>
            <span className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted">
              <Percent aria-hidden="true" className="size-4" />
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {localize(
              "Recorded commissions and order value. Payments are deferred.",
            )}
          </p>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
              <dt className="flex items-center gap-2 text-muted">
                <Wallet aria-hidden="true" className="size-4 text-brand-600" />
                {localize("All order value")}
              </dt>
              <dd className="font-semibold text-ink">
                {formatSales(metrics.totalOrdersRwf)}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
              <dt className="flex items-center gap-2 text-muted">
                <Clock aria-hidden="true" className="size-4 text-accent-600" />
                {localize("Commissions pending")}
              </dt>
              <dd className="font-semibold text-ink">
                {formatSales(metrics.commissionsPendingRwf)}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
              <dt className="flex items-center gap-2 text-muted">
                <Ban aria-hidden="true" className="size-4 text-muted" />
                {localize("Commissions reversed")}
              </dt>
              <dd className="font-semibold text-ink">
                {formatSales(metrics.commissionsReversedRwf)}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
              <dt className="flex items-center gap-2 text-muted">
                <UsersRound
                  aria-hidden="true"
                  className="size-4 text-brand-600"
                />
                {localize("Seller applications")}
              </dt>
              <dd className="font-semibold text-ink">{counts.sellers}</dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
              <dt className="flex items-center gap-2 text-muted">
                <UserCheck
                  aria-hidden="true"
                  className="size-4 text-brand-600"
                />
                {localize("Changes requested")}
              </dt>
              <dd className="font-semibold text-ink">
                {counts.changesRequestedSellers}
              </dd>
            </div>
          </dl>
          <ButtonLink
            href={"/admin/reports?currency=" + currency}
            variant="secondary"
            size="sm"
            className="mt-4"
          >
            {localize("Open reports")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </ButtonLink>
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
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-700">
                  {localize("Audit activity")}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  {localize("Recent platform actions")}
                </h2>
              </div>
            </div>
            <ButtonLink href="/admin/audit-logs" variant="secondary" size="sm">
              {localize("Full audit log")}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </ButtonLink>
          </div>

          {recentActivity.data.length === 0 ? (
            <p className="mt-4 text-sm text-muted">
              {localize(
                "No audited admin or status-change events have been recorded yet.",
              )}
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {recentActivity.data.map((entry) => (
                <li
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm first:pt-1 last:pb-0"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {entry.action
                        .replace(/[_.]+/g, " ")
                        .replace(/^./, (c) => c.toUpperCase())}
                    </p>
                    <p className="text-xs text-muted">
                      {entry.entityType} {localize("· by")}{" "}
                      {entry.actorName ?? localize("System")}
                      {entry.reason ? ` · “${entry.reason}”` : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs text-muted">
                    {localize.date(entry.createdAt, {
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
