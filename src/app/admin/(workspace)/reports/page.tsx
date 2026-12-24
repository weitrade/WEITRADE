import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import Link from "next/link";
import type { Metadata } from "next";
import {
  Activity,
  Ban,
  CircleCheck,
  CircleDollarSign,
  Clock,
  CreditCard,
  Eye,
  Package,
  Percent,
  ShoppingBag,
  Store,
  UserCheck,
  UsersRound,
  Wallet,
} from "lucide-react";

import { BarList } from "@/components/charts/bar-list";
import { CHART_COLORS } from "@/components/charts/chart-colors";
import { DonutChart } from "@/components/charts/donut-chart";
import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminBusinessMetrics } from "@/lib/data/admin";
import { money, currencies } from "@/lib/markets";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Reports") };
}

interface AdminReportsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function AdminReportsPage({
  searchParams,
}: AdminReportsPageProps) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/reports");
  const params = await searchParams;
  const since = typeof params.since === "string" ? params.since : "";
  const until = typeof params.until === "string" ? params.until : "";
  const currency =
    typeof params.currency === "string" && currencies.includes(params.currency)
      ? params.currency
      : "RWF";
  const formatSales = (value: number) => money(value, currency);
  const metrics = await getAdminBusinessMetrics({
    currency,
    since: since || null,
    until: until || null,
  });

  if (metrics.error) {
    return (
      <div className="space-y-6">
        <AdminHeader
          eyebrow={localize("Operations")}
          title={localize("Reports")}
          description={localize(
            "Marketplace analytics and business summaries.",
          )}
        />
        <Alert variant="error">{localize(metrics.error)}</Alert>
      </div>
    );
  }

  const groups = [
    {
      title: "People & shops",
      tone: "bg-brand-50 text-brand-700 ring-brand-100",
      items: [
        {
          label: "Registered users",
          value: metrics.totalUsers.toLocaleString(),
          icon: UsersRound,
        },
        {
          label: "Active sellers",
          value: metrics.activeSellers.toLocaleString(),
          icon: UserCheck,
        },
        {
          label: "Approved shops",
          value: metrics.approvedShops.toLocaleString(),
          icon: Store,
        },
        {
          label: "Active shops",
          value: metrics.activeShops.toLocaleString(),
          icon: CircleCheck,
        },
      ],
    },
    {
      title: "Orders & catalogue",
      tone: "bg-accent-50 text-accent-700 ring-accent-200",
      items: [
        {
          label: "Total orders",
          value: metrics.totalOrders.toLocaleString(),
          icon: ShoppingBag,
        },
        {
          label: "Delivered orders",
          value: metrics.deliveredOrders.toLocaleString(),
          icon: CircleCheck,
        },
        {
          label: "Pending orders",
          value: metrics.pendingOrders.toLocaleString(),
          icon: Clock,
        },
        {
          label: "Cancelled orders",
          value: metrics.cancelledOrders.toLocaleString(),
          icon: Ban,
        },
        {
          label: "Unpaid orders",
          value: metrics.unpaidOrders.toLocaleString(),
          icon: CreditCard,
        },
        {
          label: "Delivered sales",
          value: formatSales(metrics.deliveredSalesRwf),
          icon: Wallet,
        },
        {
          label: "All order value",
          value: formatSales(metrics.totalOrdersRwf),
          icon: CircleDollarSign,
        },
        {
          label: "Published products",
          value: metrics.publishedProducts.toLocaleString(),
          icon: Package,
        },
      ],
    },
    {
      title: "Engagement & business",
      tone: "bg-[#e6eef8] text-[#2b5f92] ring-[#c9dcf0]",
      items: [
        {
          label: "Shop visits",
          value: metrics.shopVisits.toLocaleString(),
          icon: Activity,
        },
        {
          label: "Product views",
          value: metrics.productViews.toLocaleString(),
          icon: Eye,
        },
        {
          label: "Active subscriptions",
          value: metrics.activeSubscriptions.toLocaleString(),
          icon: CreditCard,
        },
        {
          label: "Commissions pending",
          value: formatSales(metrics.commissionsPendingRwf),
          icon: Percent,
        },
        {
          label: "Commissions reversed",
          value: formatSales(metrics.commissionsReversedRwf),
          icon: Percent,
        },
      ],
    },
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
  const deliveredShare =
    metrics.totalOrdersRwf > 0
      ? Math.min(
          100,
          Math.round(
            (metrics.deliveredSalesRwf / metrics.totalOrdersRwf) * 100,
          ),
        )
      : 0;
  const unpaidShare =
    metrics.totalOrders > 0
      ? Math.round((metrics.unpaidOrders / metrics.totalOrders) * 100)
      : 0;
  const visitItems = [
    {
      label: "Shop visits",
      value: metrics.shopVisits,
      color: CHART_COLORS.emerald,
    },
    {
      label: "Product views",
      value: metrics.productViews,
      color: CHART_COLORS.emeraldDeep,
    },
  ];

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Operations")}
        title={localize("Reports")}
        description={localize(
          "Real marketplace metrics. No data is invented; empty states mean no records exist yet.",
        )}
      />

      <Card>
        <CardBody className="p-4 sm:p-5">
          <form
            action="/admin/reports"
            method="get"
            className="flex flex-wrap items-end gap-3"
          >
            <label className="discovery-field">
              {localize("Currency")}
              <select name="currency" defaultValue={currency}>
                {currencies.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <div className="min-w-0 flex-1 basis-44 space-y-1.5">
              <label
                htmlFor="report-since"
                className="text-[0.8125rem] font-semibold text-ink-soft"
              >
                {localize("From")}
              </label>
              <Input
                id="report-since"
                type="date"
                name="since"
                defaultValue={since}
                className="w-full min-w-0"
              />
            </div>
            <div className="min-w-0 flex-1 basis-44 space-y-1.5">
              <label
                htmlFor="report-until"
                className="text-[0.8125rem] font-semibold text-ink-soft"
              >
                {localize("To")}
              </label>
              <Input
                id="report-until"
                type="date"
                name="until"
                defaultValue={until}
                className="w-full min-w-0"
              />
            </div>
            <Button type="submit" variant="secondary">
              {localize("Apply")}
            </Button>
            {since || until ? (
              <Link
                href="/admin/reports"
                className="self-center text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
              >
                {localize("Clear")}
              </Link>
            ) : null}
          </form>
        </CardBody>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2 [&>*:last-child]:xl:col-span-2">
        <Card className="p-5">
          <h2 className="font-display text-lg font-bold tracking-tight text-brand-950">
            {localize("Orders by status")}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {since || until
              ? localize("Filtered by the selected dates.")
              : localize("All recorded orders.")}
          </p>
          <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row xl:flex-col 2xl:flex-row">
            <DonutChart
              size={140}
              thickness={14}
              segments={orderSegments}
              centerValue={metrics.totalOrders.toLocaleString()}
              centerLabel="orders"
              ariaLabel={`Orders by status: ${orderSegments
                .map((segment) => `${segment.label} ${segment.value}`)
                .join(", ")}`}
            />
            <div className="w-full flex-1">
              <BarList
                ariaLabel="Order counts by status"
                items={orderSegments}
                emptyLabel={localize("No orders in this range")}
              />
            </div>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-lg font-bold tracking-tight text-brand-950">
            {localize("Order value")}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {localize(
              "Delivered sales as a share of all recorded order value.",
            )}
          </p>
          <div className="mt-5 flex items-end justify-between gap-3">
            <div>
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-muted">
                {localize("Delivered sales")}
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold tracking-[-0.04em] text-ink">
                {formatSales(metrics.deliveredSalesRwf)}
              </p>
            </div>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-800 ring-1 ring-inset ring-brand-100">
              {deliveredShare}
              {localize("% of order value")}
            </span>
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted">
            <div
              className="h-full rounded-full bg-brand-600"
              style={{ width: `${deliveredShare}%` }}
            />
          </div>
          <dl className="mt-5 space-y-2.5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="text-muted">{localize("All order value")}</dt>
              <dd className="font-semibold text-ink">
                {formatSales(metrics.totalOrdersRwf)}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="text-muted">{localize("Unpaid orders")}</dt>
              <dd className="font-semibold text-ink">
                {metrics.unpaidOrders.toLocaleString()} ({unpaidShare}%)
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="text-muted">{localize("Commissions pending")}</dt>
              <dd className="font-semibold text-ink">
                {formatSales(metrics.commissionsPendingRwf)}
              </dd>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <dt className="text-muted">{localize("Commissions reversed")}</dt>
              <dd className="font-semibold text-ink">
                {formatSales(metrics.commissionsReversedRwf)}
              </dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-lg font-bold tracking-tight text-brand-950">
            {localize("Engagement")}
          </h2>
          <p className="mt-1 text-xs text-muted">
            {localize(
              "Recorded storefront visits and product page views in this range.",
            )}
          </p>
          <BarList
            className="mt-5"
            ariaLabel="Shop visits and product views"
            items={visitItems}
            emptyLabel={localize("No visits or views in this range")}
          />
          <div className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-4 text-sm">
            <div>
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-muted">
                {localize("Active subscriptions")}
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold tracking-[-0.04em] text-ink">
                {metrics.activeSubscriptions.toLocaleString()}
              </p>
            </div>
            <div>
              <p className="text-[0.625rem] font-semibold uppercase tracking-[0.12em] text-muted">
                {localize("Published products")}
              </p>
              <p className="mt-1 font-display text-2xl font-extrabold tracking-[-0.04em] text-ink">
                {metrics.publishedProducts.toLocaleString()}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {groups.map((group) => (
        <section key={group.title} className="space-y-3">
          <h2 className="font-display text-xl font-bold tracking-[-0.025em] text-ink">
            {localize(group.title)}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.label} className="p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                      {localize(item.label)}
                    </p>
                    <span
                      className={`inline-flex size-9 items-center justify-center rounded-xl ring-1 ring-inset ${group.tone}`}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                  </div>
                  <p className="mt-3 font-display text-2xl font-extrabold tracking-[-0.04em] text-ink">
                    {item.value}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>
      ))}

      <Card className="bg-surface-muted/50">
        <CardBody className="text-xs leading-relaxed text-muted">
          {localize(
            "Financial figures come only from recorded orders and commission records. Order, visit, view and commission metrics respect the selected date range; user, seller and shop counts are all-time. Payments, payouts and settlement are not implemented, so no settled amounts are shown.",
          )}
        </CardBody>
      </Card>
    </div>
  );
}
