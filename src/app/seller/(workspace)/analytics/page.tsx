import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { BarChart3, Eye, Package, Store, Wallet } from "lucide-react";

import { BarList } from "@/components/charts/bar-list";
import { CHART_COLORS } from "@/components/charts/chart-colors";
import { DonutChart } from "@/components/charts/donut-chart";
import { SellerHeader } from "@/components/seller/workspace";
import { SellerMetric } from "@/components/seller/workspace";
import { Alert } from "@/components/ui/alert";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { getSellerAnalytics } from "@/lib/data/analytics";
import { getSellerOrders } from "@/lib/data/orders";
import { formatRwf } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Analytics") };
}

const ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
] as const;

const STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default async function SellerAnalyticsPage() {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/analytics");
  const [a, ordersResult] = await Promise.all([
    getSellerAnalytics(),
    getSellerOrders(),
  ]);

  const orders = ordersResult.data;
  const counts = ORDER_STATUSES.map((status) => ({
    status,
    label: STATUS_LABELS[status] ?? status,
    value: orders.filter((order) => order.status === status).length,
  }));
  const ordered = counts
    .filter((item) => item.value > 0)
    .sort((x, y) => y.value - x.value);
  const colors = [
    CHART_COLORS.emeraldDeep,
    CHART_COLORS.gold,
    CHART_COLORS.sky,
    CHART_COLORS.emerald,
    CHART_COLORS.slate,
  ];
  const segments = ordered.map((item, index) => ({
    label: item.label,
    value: item.value,
    color:
      item.status === "cancelled"
        ? CHART_COLORS.slate
        : colors[index % colors.length],
  }));

  const hasData = a.shopVisits > 0 || a.productViews > 0 || a.orders > 0;
  const engagementItems = [
    { label: "Shop visits", value: a.shopVisits, color: CHART_COLORS.emerald },
    {
      label: "Product views",
      value: a.productViews,
      color: CHART_COLORS.emeraldDeep,
    },
  ];

  return (
    <div className="space-y-7">
      <SellerHeader
        eyebrow={localize("Business")}
        title={localize("Analytics")}
        description={localize(
          "Real counts from shop visits, product views and orders. No estimated or fabricated metrics are shown.",
        )}
      />

      {a.error || ordersResult.error ? (
        <Alert
          variant="error"
          title={localize("Some analytics data could not be loaded")}
        >
          {a.error ?? localize(ordersResult.error)}
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SellerMetric
          label={localize("Shop visits")}
          value={a.shopVisits.toLocaleString()}
          hint={localize("Visits to your public storefronts")}
          icon={Store}
        />
        <SellerMetric
          label={localize("Product views")}
          value={a.productViews.toLocaleString()}
          hint={localize("Views on product pages")}
          icon={Eye}
        />
        <SellerMetric
          label={localize("Orders")}
          value={a.orders.toLocaleString()}
          hint={localize("Orders placed with your shops")}
          icon={Package}
        />
        <SellerMetric
          label={localize("Delivered revenue")}
          value={a.revenue ?? formatRwf(a.revenueRwf)}
          hint={localize("From delivered orders only")}
          icon={Wallet}
        />
      </div>

      {!hasData ? (
        <EmptyState
          icon={BarChart3}
          eyebrow={localize("Real metrics only")}
          title={localize("No data yet")}
          description={localize(
            "Visits, product views and orders will appear here as customers interact with your shop.",
          )}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="p-5">
            <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink">
              {localize("Orders by status")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {localize("All recorded orders across your shops.")}
            </p>
            <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row xl:flex-col 2xl:flex-row">
              <DonutChart
                size={140}
                thickness={14}
                segments={segments}
                centerValue={orders.length.toLocaleString()}
                centerLabel={orders.length === 1 ? "order" : "orders"}
                ariaLabel={`Orders by status: ${segments
                  .map((segment) => `${segment.label} ${segment.value}`)
                  .join(", ")}`}
              />
              <div className="w-full flex-1">
                <BarList
                  ariaLabel="Order counts by status"
                  items={segments}
                  emptyLabel={localize("No orders yet")}
                />
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink">
              {localize("Storefront engagement")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {localize("Visits and product views recorded for your shops.")}
            </p>
            <BarList
              className="mt-5"
              ariaLabel="Shop visits and product views"
              items={engagementItems}
              emptyLabel={localize("No visits or views yet")}
            />
            <p className="mt-5 border-t border-line pt-4 text-xs leading-relaxed text-muted">
              {localize(
                "Visits are counted on your public shop pages. Product views are counted on product detail pages.",
              )}
            </p>
          </Card>

          <Card className="p-5 xl:col-span-2">
            <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink">
              {localize("How to read these numbers")}
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-3 text-sm leading-relaxed text-muted">
              <li className="rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
                {localize(
                  "Delivered revenue includes delivered orders only. Pending, shipped or cancelled orders are not counted as sales.",
                )}
              </li>
              <li className="rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
                {localize(
                  "Payment status is tracked separately. Orders marked unpaid stay visible in your orders list.",
                )}
              </li>
              <li className="rounded-xl bg-surface-muted/60 px-3.5 py-2.5">
                {localize(
                  "Empty states and zeros mean no records exist yet — nothing is estimated.",
                )}
              </li>
            </ul>
          </Card>
        </div>
      )}
    </div>
  );
}
