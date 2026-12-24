import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { T } from "@/components/preferences";
import { money } from "@/lib/markets";
import {
  DashboardTitle,
  DashboardTiles,
  DashboardPanel,
} from "@/components/shared/dashboard";
import { SalesChart } from "@/components/seller/sales-chart";
import { getCommissions } from "@/lib/data/commissions";
import { getSellerProducts } from "@/lib/data/products";
import {
  Trophy,
  Crown,
  MessageSquare,
  ClipboardList,
  Coins,
} from "lucide-react";
import Image from "next/image";
import { getEntitlements } from "@/lib/data/entitlements";
import type { Metadata } from "next";
import {
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Eye,
  MessageSquareText,
  Package,
  Plus,
  ShoppingBag,
  Store,
  Wallet,
} from "lucide-react";
import Link from "next/link";

import { BarList } from "@/components/charts/bar-list";
import { CHART_COLORS } from "@/components/charts/chart-colors";
import { DonutChart } from "@/components/charts/donut-chart";
import {
  ManagedShopCard,
  isShopPublic,
} from "@/components/seller/managed-shop-card";
import { SellerMetric } from "@/components/seller/workspace";
import { ShopStatusBadge } from "@/components/shared/status-badge";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { getSellerAnalytics } from "@/lib/data/analytics";
import { getSellerOrders } from "@/lib/data/orders";
import {
  getSellerProductContext,
  getSellerProductCounts,
} from "@/lib/data/products";
import { getMySellerApplication } from "@/lib/data/seller";
import { getManagedShopActivity, getManagedShops } from "@/lib/data/shops";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Seller dashboard"),
  };
}

const applicationAlert = {
  draft: {
    variant: "info" as const,
    title: "Seller application draft",
    body: "Your application is saved as a draft and has not been submitted for review yet. Continue where you left off whenever you are ready. Shop creation unlocks after approval.",
  },
  pending: {
    variant: "info" as const,
    title: "Seller application under review",
    body: "A marketplace administrator will review your business details. You cannot approve your own application, and shop creation unlocks once it is approved.",
  },
  changes_requested: {
    variant: "warning" as const,
    title: "Changes requested on your seller application",
    body: "A marketplace administrator asked for updates. Read the reviewer's note in your application, make the changes and resubmit for review.",
  },
  approved: {
    variant: "success" as const,
    title: "Seller account approved",
    body: "Your seller role is active. Create a shop, customise its storefront and submit it for review whenever you are ready.",
  },
  rejected: {
    variant: "warning" as const,
    title: "Seller application not approved",
    body: "Read the reviewer's note, correct your details and resubmit your application for another review. Your account still works normally for shopping.",
  },
  suspended: {
    variant: "warning" as const,
    title: "Seller account suspended",
    body: "Seller access is paused while a marketplace administrator reviews your account. Shops you manage are hidden from customers until it is reinstated.",
  },
};

const ORDER_STATUS_COLORS: Record<string, string> = {
  pending: CHART_COLORS.gold,
  confirmed: CHART_COLORS.sky,
  processing: CHART_COLORS.emerald,
  shipped: CHART_COLORS.purple,
  delivered: CHART_COLORS.emeraldDeep,
  cancelled: CHART_COLORS.slate,
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default async function SellerDashboardPage({
  searchParams,
}: { searchParams?: Promise<{ currency?: string }> } = {}) {
  const localize = translator(await getLocale());

  const auth = await requireRole(["seller"], "/seller/dashboard");
  const [
    shopsResult,
    applicationResult,
    productContextResult,
    analytics,
    ordersResult,
  ] = await Promise.all([
    getManagedShops(),
    getMySellerApplication(auth.user.id),
    getSellerProductContext(),
    getSellerAnalytics(),
    getSellerOrders(),
  ]);

  const shops = shopsResult.data;
  const application = applicationResult.data;
  const productCounts = productContextResult.data
    ? await getSellerProductCounts(productContextResult.data)
    : null;
  const activity =
    shops.length > 0 && !shopsResult.error
      ? await getManagedShopActivity(shops, 5)
      : [];

  // A multi-role account can also read its own purchases under RLS.
  const shopIds = new Set(shops.map((s) => s.id));
  const orders = ordersResult.data.filter((order) => shopIds.has(order.shopId));
  const codes = Array.from(new Set(shops.map((s) => s.currency ?? "RWF")));
  const requested = (await searchParams)?.currency;
  const currency =
    requested && codes.includes(requested) ? requested : (codes[0] ?? "RWF");
  const marketOrders = orders.filter((o) => (o.currency ?? "RWF") === currency);
  const deliveredSales = marketOrders.reduce(
    (total, order) =>
      order.status === "delivered" ? total + order.totalRwf : total,
    0,
  );
  const analyticsData = analytics;

  const liveCount = shops.filter((shop) => isShopPublic(shop)).length;
  const reviewCount = shops.filter(
    (shop) => shop.status === "pending_review",
  ).length;
  const privateCount = shops.length - liveCount;

  const statusCounts = Object.keys(ORDER_STATUS_LABELS).map((status) => ({
    status,
    label: ORDER_STATUS_LABELS[status],
    count: orders.filter((order) => order.status === status).length,
  }));
  const unpaidOrders = orders.filter(
    (order) => order.paymentStatus !== "paid",
  ).length;

  const productSegments = [
    {
      label: "Published",
      value: productCounts?.counts.published ?? 0,
      color: CHART_COLORS.emerald,
    },
    {
      label: "Drafts",
      value: productCounts?.counts.draft ?? 0,
      color: CHART_COLORS.gold,
    },
    {
      label: "Archived",
      value: productCounts?.counts.archived ?? 0,
      color: CHART_COLORS.slate,
    },
    {
      label: "Suspended",
      value: productCounts?.counts.suspended ?? 0,
      color: CHART_COLORS.red,
    },
  ];
  const totalProducts = productCounts?.total ?? 0;

  const quotas = await Promise.all(
    (productContextResult.data?.shops ?? [])
      .filter((shop) => shop.canManage)
      .map(async (shop) => ({ shop, plan: await getEntitlements(shop.id) })),
  );

  const stats = [
    {
      label: "Shops you manage",
      value: shopsResult.error ? "—" : shops.length,
      hint: shopsResult.error
        ? "Shops unavailable"
        : `${liveCount} live · ${reviewCount} in review · ${privateCount} private`,
      icon: Store,
    },
    {
      label: "Published products",
      value: productCounts?.counts.published ?? "—",
      hint: !productCounts
        ? "Catalogue unavailable"
        : `${totalProducts} total across your shops`,
      icon: Package,
    },
    {
      label: "Shop visits",
      value: analyticsData.shopVisits.toLocaleString(),
      hint: "Visits to your public storefronts",
      icon: Eye,
    },
    {
      label: "Product views",
      value: analyticsData.productViews.toLocaleString(),
      hint: "Views on product detail pages",
      icon: BarChart3,
    },
  ];

  const showApplicationAlert =
    (!auth.isAdmin || Boolean(application)) &&
    (application?.status !== "approved" || !shops.length);
  const attentionShops = shops.filter(
    (shop) => shop.status === "changes_requested" || shop.status === "rejected",
  );

  const [products, commissions] = await Promise.all([
    productContextResult.data
      ? getSellerProducts(productContextResult.data, { pageSize: 4 })
      : null,
    getCommissions(),
  ]);
  const records = commissions.data.filter(
    (c) =>
      shopIds.has(c.shopId) &&
      (c.currency ?? "RWF") === currency &&
      c.status !== "reversed",
  );
  const earnings = records.reduce((sum, c) => sum + c.sellerEarningRwf, 0);
  const now = new Date();
  const months = Array.from({ length: 12 }, (_, i) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + i, 1),
    );
    return {
      label: date.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      }),
      value: marketOrders.reduce(
        (sum, o) =>
          sum +
          (o.status === "delivered" &&
          o.createdAt.slice(0, 7) === date.toISOString().slice(0, 7)
            ? o.totalRwf
            : 0),
        0,
      ),
    };
  });
  const selected = quotas[0];
  const canAdd = quotas.length > 0;
  const name = auth.profile?.fullName || auth.user.email?.split("@")[0];
  return (
    <div className="space-y-4">
      <DashboardTitle
        title={name ? "Welcome, " + name + "!" : localize("Seller dashboard")}
        description={localize(
          "Manage your shops, products and orders on Weitrade.",
        )}
      >
        <Link className="market-link" href="/seller/onboarding">
          {localize("Seller application")}
          {application?.status === "approved" ? localize(" · Approved") : ""}
        </Link>
        {auth.isSeller && (
          <ButtonLink href="/seller/shops/new" variant="secondary" size="sm">
            <Plus size={16} />
            <T id="New shop" />
          </ButtonLink>
        )}
        {shops.length > 0 && (
          <ButtonLink
            size="sm"
            href={
              shops.length === 1
                ? "/seller/shops/" + shops[0].id + "/edit#display"
                : "/seller/shops"
            }
          >
            <T id="Customize storefront" />
          </ButtonLink>
        )}
      </DashboardTitle>
      {codes.length > 0 && (
        <nav
          aria-label={localize("Reporting currency")}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-3 text-sm"
        >
          <strong className="mr-2">
            <T id="Sales and earnings" />
          </strong>
          {codes.map((code) => (
            <Link
              key={code}
              aria-current={currency === code ? "page" : undefined}
              className={
                currency === code
                  ? "rounded-lg bg-brand-700 px-4 py-2 font-bold text-white"
                  : "rounded-lg bg-brand-50 px-4 py-2 font-bold text-brand-800"
              }
              href={"/seller/dashboard?currency=" + code}
            >
              {code}
            </Link>
          ))}
          <span className="text-xs text-muted">
            {localize("Order counts include all currencies")}
          </span>
        </nav>
      )}
      <DashboardTiles
        items={[
          {
            label: "Total products",
            value: productCounts?.total ?? "—",
            hint: productCounts
              ? productCounts.counts.published + " published"
              : "Unavailable",
            href: "/seller/products",
            icon: Package,
          },
          {
            label: "Total orders",
            value:
              ordersResult.error || shopsResult.error ? "—" : orders.length,
            hint: ordersResult.error ? "Unavailable" : unpaidOrders + " unpaid",
            href: "/seller/orders",
            icon: ShoppingBag,
          },
          {
            label: "Delivered sales",
            value:
              ordersResult.error || shopsResult.error
                ? "—"
                : money(deliveredSales, currency),
            hint: "View analytics",
            href: "/seller/analytics",
            icon: Coins,
          },
          {
            label: "Recorded earnings",
            value:
              commissions.error || shopsResult.error
                ? "—"
                : money(earnings, currency),
            hint: "Recent commission records",
            href: "/seller/commissions",
            icon: Wallet,
          },
        ]}
      />
      {productContextResult.error && (
        <Alert variant="error">{localize(productContextResult.error)}</Alert>
      )}
      {shopsResult.error ? (
        <Alert variant="error">{localize(shopsResult.error)}</Alert>
      ) : null}
      {showApplicationAlert ? (
        applicationResult.error ? (
          <Alert variant="error">{localize(applicationResult.error)}</Alert>
        ) : application ? (
          <Alert
            variant={applicationAlert[application.status].variant}
            title={localize(applicationAlert[application.status].title)}
          >
            {applicationAlert[application.status].body}{" "}
            {application.status === "pending" ? (
              <>
                {localize("Business:")}{" "}
                <span className="font-semibold">
                  {application.businessName}
                </span>
                .{" "}
              </>
            ) : null}
            <Link
              href="/seller/onboarding"
              className="font-semibold underline underline-offset-4"
            >
              {application.status === "rejected"
                ? localize("Read the note and resubmit")
                : localize("View seller application")}
            </Link>
            .
          </Alert>
        ) : (
          <Alert
            variant="info"
            title={localize("No seller application on file yet")}
          >
            {auth.isAdmin
              ? localize(
                  "Administrator accounts can review shops and sellers. A seller application is only needed for selling.",
                )
              : localize(
                  "Complete your seller application so a marketplace administrator can review your business. Approval grants seller access and unlocks shop creation.",
                )}{" "}
            <Link
              href="/seller/onboarding"
              className="font-semibold underline underline-offset-4"
            >
              {auth.isAdmin
                ? localize("Open seller onboarding")
                : localize("Start seller application")}
            </Link>
            .
          </Alert>
        )
      ) : null}
      {attentionShops.length > 0 ? (
        <Card className="border-accent-200 bg-gradient-to-br from-accent-50 to-surface">
          <CardBody>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                  {localize("Needs attention")}
                </p>
                <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                  {localize("Shops awaiting your updates")}
                </h2>
              </div>
              <Badge variant="warning">
                {attentionShops.length} {localize("to review")}
              </Badge>
            </div>
            <ul className="mt-4 divide-y divide-line">
              {attentionShops.map((shop) => (
                <li
                  key={shop.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/seller/shops/${shop.id}/edit`}
                      className="block truncate text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                    >
                      {shop.name}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {shop.status === "changes_requested"
                        ? localize("Administrator requested changes")
                        : localize("Application not approved")}
                    </p>
                  </div>
                  <ButtonLink href={`/seller/shops/${shop.id}/edit`} size="sm">
                    {localize("Update shop")}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      ) : null}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1.6fr_1fr_0.9fr]">
        {ordersResult.error ? (
          <Alert variant="error">{localize(ordersResult.error)}</Alert>
        ) : (
          <SalesChart currency={currency} months={months} />
        )}
        <DashboardPanel icon={Crown} title={localize("Your subscription")}>
          {selected?.plan ? (
            <>
              <p className="text-lg font-bold">{selected.plan.name}</p>
              <p className="mb-3 truncate text-sm text-muted">
                {selected.shop.name}
              </p>
              <p className="text-sm font-semibold">
                {selected.plan.used} {localize("of")} {selected.plan.limit}{" "}
                {localize("products")}
              </p>
              <progress
                className="my-2 h-2 w-full appearance-none overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-brand-100 [&::-webkit-progress-value]:bg-brand-600 [&::-moz-progress-bar]:bg-brand-600"
                aria-label={localize("Product quota used")}
                max={selected.plan.limit}
                value={selected.plan.used}
              />
              <p className="text-sm">
                {selected.plan.premium
                  ? localize("Premium storefront")
                  : localize("Standard storefront")}
              </p>
              <p className="text-sm">
                {selected.plan.sponsored
                  ? localize("Sponsored listings included")
                  : localize("No sponsored listings")}
              </p>
            </>
          ) : (
            <p className="text-sm text-muted">
              {selected
                ? localize("Plan details unavailable.")
                : localize("Manage a shop to see your product limits.")}
            </p>
          )}
          <ButtonLink
            size="sm"
            className="mt-4 w-full"
            href="/seller/subscriptions"
          >
            {localize("Manage subscriptions")}
          </ButtonLink>
        </DashboardPanel>
        <section className="flex flex-col items-center justify-center gap-3 rounded-card bg-linear-to-br from-brand-950 via-brand-800 to-blue-600 p-5 text-center text-white md:col-span-2 xl:col-span-1">
          <Trophy className="size-16 text-amber-300" strokeWidth={1.6} />
          <h2 className="font-display text-xl font-extrabold">
            {localize("Grow your reach")}
          </h2>
          <p className="text-sm text-blue-100">
            {localize("Check your shop’s eligibility for sponsored listings.")}
          </p>
          <ButtonLink
            size="sm"
            className="bg-amber-300 text-ink hover:bg-amber-200"
            href="/seller/promotions"
          >
            {localize("Explore promotions")}
          </ButtonLink>
        </section>
      </div>
      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-[1.2fr_1.2fr_1fr]">
        <DashboardPanel
          icon={Package}
          title={localize("My products")}
          href="/seller/products"
        >
          {products?.error ? (
            <Alert variant="error">{localize(products.error)}</Alert>
          ) : products?.data.length ? (
            <ul className="divide-y divide-line">
              {products.data.map((p) => (
                <li key={p.id}>
                  <Link
                    href={"/seller/products/" + p.id + "/edit"}
                    className="flex items-center gap-2 py-3 text-xs hover:text-brand-700"
                  >
                    {p.imageUrl ? (
                      <Image
                        unoptimized
                        src={p.imageUrl}
                        width={36}
                        height={36}
                        className="size-9 rounded-md object-cover"
                        alt=""
                      />
                    ) : (
                      <Package className="shrink-0 text-muted" size={21} />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold">{p.name}</p>
                      <p className="text-muted">
                        {p.stockQuantity} {localize("in stock ·")} {p.status}
                      </p>
                    </div>
                    <strong>{money(p.priceRwf, p.currency)}</strong>
                    <span className="text-brand-700">
                      {p.canEdit ? localize("Edit") : localize("View")}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">{localize("No products yet.")}</p>
          )}
          {canAdd && (
            <ButtonLink href="/seller/products/new" className="mt-3" size="sm">
              <Plus size={16} />
              {localize("Add product")}
            </ButtonLink>
          )}
        </DashboardPanel>
        <DashboardPanel
          icon={ShoppingBag}
          title={localize("Recent orders")}
          href="/seller/orders"
        >
          {ordersResult.error ? (
            <p>{localize("Orders unavailable.")}</p>
          ) : orders.length ? (
            <ul className="divide-y divide-line">
              {orders.slice(0, 5).map((o) => (
                <li key={o.id}>
                  <Link
                    className="flex items-center justify-between gap-2 py-3 text-xs hover:text-brand-700"
                    href={"/seller/orders/" + o.id}
                  >
                    <div className="min-w-0">
                      <strong>{o.orderNumber}</strong>
                      <p className="truncate text-muted">
                        {o.contactName} · {o.shopName}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <strong>{money(o.totalRwf, o.currency)}</strong>
                      <p className="capitalize text-brand-700">{o.status}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted">
              {localize("New orders will appear here.")}
            </p>
          )}
        </DashboardPanel>
        <div className="space-y-3 md:col-span-2 xl:col-span-1">
          <DashboardPanel
            title={localize("Earnings")}
            icon={Coins}
            href="/seller/commissions"
          >
            {commissions.error || shopsResult.error ? (
              <p>{localize("Records unavailable.")}</p>
            ) : (
              <>
                <p className="text-xs text-muted">
                  {localize("Excludes reversals · Up to 100 recent records")}
                </p>
                <p className="mt-2 flex flex-wrap justify-between gap-1 text-sm">
                  {localize("Commission")}{" "}
                  <strong>
                    {money(
                      records.reduce(
                        (sum, c) => sum + c.commissionAmountRwf,
                        0,
                      ),
                      currency,
                    )}
                  </strong>
                </p>
                <p className="mt-2 flex flex-wrap justify-between gap-1 rounded-md bg-brand-50 p-2 text-sm text-brand-800">
                  {localize("Net earnings")}{" "}
                  <strong>{money(earnings, currency)}</strong>
                </p>
              </>
            )}
          </DashboardPanel>
          <DashboardPanel
            icon={ClipboardList}
            title={localize("Quick actions")}
          >
            <div className="grid grid-cols-3 gap-1 text-center text-xs font-bold text-brand-800">
              {[
                { href: "orders", label: "Orders", icon: ShoppingBag },
                { href: "messages", label: "Inbox", icon: MessageSquare },
                { href: "shops", label: "Shops", icon: Store },
              ].map(({ icon: Icon, label, href }) => (
                <Link
                  className="rounded-md bg-brand-50 py-2 hover:bg-brand-100"
                  key={href}
                  href={"/seller/" + href}
                >
                  <Icon className="mx-auto mb-1" size={18} />
                  {localize(label)}
                </Link>
              ))}
            </div>
          </DashboardPanel>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => (
          <SellerMetric key={stat.label} {...stat} />
        ))}
      </div>
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {localize("Catalogue & performance")}
          </h2>
          <Link href="/seller/analytics" className="market-link">
            {localize("Analytics")} <ArrowRight size={16} />
          </Link>
        </div>
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="min-w-0 p-5">
            <Link className="market-link" href="/seller/products">
              {localize("Manage products")} <ArrowRight size={15} />
            </Link>
            <div className="relative mt-5 flex flex-col items-center gap-5 sm:flex-row xl:flex-col 2xl:flex-row sm:items-center sm:gap-7">
              <DonutChart
                size={178}
                thickness={17}
                segments={productSegments}
                centerValue={totalProducts.toLocaleString()}
                centerLabel={totalProducts === 1 ? "product" : "products"}
                ariaLabel={`Catalogue breakdown: ${productSegments
                  .map((segment) => `${segment.label} ${segment.value}`)
                  .join(", ")}`}
                className="mx-auto sm:mx-0"
              />
              <div className="w-full flex-1 space-y-3">
                {productSegments.map((segment) => {
                  const pct =
                    totalProducts > 0
                      ? Math.round((segment.value / totalProducts) * 100)
                      : 0;
                  return (
                    <div key={segment.label}>
                      <div className="flex items-center justify-between gap-3 text-xs">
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
          </Card>{" "}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink">
                {localize("Orders by status")}
              </h2>
              <Link
                href="/seller/orders"
                aria-label={localize("View all orders")}
                className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-brand-300 hover:text-brand-800"
              >
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            <p className="mt-1 text-xs text-muted">
              {localize("Every order placed with your shops.")}
            </p>
            <BarList
              className="mt-4"
              ariaLabel="Orders by status"
              items={statusCounts.map((item) => ({
                label: item.label,
                value: item.count,
                color: ORDER_STATUS_COLORS[item.status],
              }))}
              emptyLabel={localize("No orders yet")}
            />
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink">
                {localize("Engagement")}
              </h2>
              <span className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted">
                <BarChart3 aria-hidden="true" className="size-4" />
              </span>
            </div>
            <p className="mt-1 text-xs text-muted">
              {localize("Recorded visits, views and orders.")}
            </p>
            <BarList
              className="mt-4"
              ariaLabel="Shop engagement"
              items={[
                {
                  label: "Shop visits",
                  value: analyticsData.shopVisits,
                  color: CHART_COLORS.emerald,
                },
                {
                  label: "Product views",
                  value: analyticsData.productViews,
                  color: CHART_COLORS.sky,
                },
                {
                  label: "Orders",
                  value: orders.length,
                  color: CHART_COLORS.gold,
                },
              ]}
              emptyLabel={localize("No engagement recorded yet")}
            />
            {analyticsData.shopVisits +
              analyticsData.productViews +
              orders.length ===
            0 ? (
              <p className="mt-4 text-xs leading-relaxed text-muted">
                {localize(
                  "Visits, views and orders appear here as customers find your shops.",
                )}
              </p>
            ) : null}
          </Card>
          <Card className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-base font-bold tracking-[-0.02em] text-ink">
                {localize("Product limits by shop")}
              </h2>
              <Link
                href="/seller/subscriptions"
                aria-label={localize("View plans")}
                className="inline-flex size-8 items-center justify-center rounded-full border border-line text-muted transition-colors hover:border-brand-300 hover:text-brand-800"
              >
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </Link>
            </div>
            {quotas.map(({ shop, plan }) => (
              <div
                key={shop.id}
                className="mt-3 flex flex-wrap justify-between gap-2 text-sm"
              >
                <span>
                  {shop.name}
                  {plan ? " · " + plan.name : ""}
                </span>
                <Badge
                  variant={
                    plan && plan.used >= plan.limit ? "warning" : "brand"
                  }
                >
                  {plan
                    ? plan.used + " / " + plan.limit
                    : localize("Limit unavailable")}
                </Badge>
              </div>
            ))}
            <p className="mt-3 text-xs text-muted">
              {localize(
                "Each shop has its own limit. Drafts and archived products count toward it.",
              )}
            </p>
            <ButtonLink
              href="/seller/subscriptions"
              variant="secondary"
              size="sm"
              className="mt-4"
            >
              {localize("View plans")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </Card>
        </div>
      </section>{" "}
      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-700">
              {localize("Storefronts")}
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-ink">
              {localize("Your shops")}
            </h2>
          </div>
          {shops.length > 4 ? (
            <ButtonLink href="/seller/shops" variant="ghost" size="sm">
              {localize("View all")} {shops.length}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          ) : null}
        </div>

        {!shopsResult.error && shops.length === 0 ? (
          <EmptyState
            icon={Store}
            eyebrow={localize("Storefront builder")}
            title={localize("Your first shop starts here")}
            description={
              auth.isSeller
                ? localize(
                    "Create a storefront by choosing a unique /shop/ address, adding your logo, cover image, brand colour, story and contact details. Save drafts as often as you like, then submit it for administrator review.",
                  )
                : localize(
                    "Once your seller application is approved, you can create a storefront, customise its brand and submit it for review.",
                  )
            }
            action={
              auth.isSeller ? (
                <ButtonLink href="/seller/shops/new">
                  <Plus aria-hidden="true" className="size-4" />
                  <Translation id="Create a shop" />
                </ButtonLink>
              ) : (
                <ButtonLink href="/seller/onboarding">
                  <Translation id="View seller application" />
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
              )
            }
            secondaryAction={
              auth.isSeller ? (
                <ButtonLink href="/seller/onboarding" variant="secondary">
                  <Translation id="Seller application" />
                </ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {shops.slice(0, 4).map((shop) => (
              <ManagedShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        )}
      </section>
      {shops.length > 0 && !shopsResult.error ? (
        <Card>
          <CardBody>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <MessageSquareText aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-700">
                    {localize("Activity")}
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                    {localize("Recent review activity")}
                  </h2>
                </div>
              </div>
              <Badge variant="outline">
                {localize("Latest")} {activity.length}
              </Badge>
            </div>

            {activity.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">
                {localize(
                  "No review decisions have been recorded for your shops yet. When an administrator approves, rejects, requests changes or suspends a shop, the decision and note appear here.",
                )}
              </p>
            ) : (
              <ul className="mt-5 space-y-3">
                {activity.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-muted/40 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/seller/shops/${item.shopId}/edit`}
                          className="text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                        >
                          {item.shopName}
                        </Link>
                        <ShopStatusBadge status={item.status} />
                      </div>
                      <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                        {item.note ||
                          localize(
                            "No written note was left for this decision.",
                          )}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">
                      {localize.date(item.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      ) : null}
    </div>
  );
}
