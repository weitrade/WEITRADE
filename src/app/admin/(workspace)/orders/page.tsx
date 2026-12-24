import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminOrders } from "@/lib/data/orders";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Orders") };
}

interface AdminOrdersPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const STATUS_TABS = [
  { label: "All", value: null },
  { label: "Pending", value: "pending" },
  { label: "Confirmed", value: "confirmed" },
  { label: "Processing", value: "processing" },
  { label: "Shipped", value: "shipped" },
  { label: "Delivered", value: "delivered" },
  { label: "Cancelled", value: "cancelled" },
];

export default async function AdminOrdersPage({
  searchParams,
}: AdminOrdersPageProps) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/orders");
  const params = await searchParams;
  const status = typeof params.status === "string" ? params.status : null;
  const search =
    typeof params.q === "string" ? params.q.trim().slice(0, 80) : "";
  const page = Math.max(1, Number(params.page ?? 1) || 1);

  const result = await getAdminOrders({
    status,
    query: search || null,
    page,
    pageSize: 20,
  });
  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));

  function pageHref(nextPage: number) {
    const query = new URLSearchParams();
    if (status) query.set("status", status);
    if (search) query.set("q", search);
    if (nextPage > 1) query.set("page", String(nextPage));
    const qs = query.toString();
    return qs ? `/admin/orders?${qs}` : "/admin/orders";
  }

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Operations")}
        title={localize("Orders")}
        description={localize(
          "Platform-wide order visibility. Payment processing is not implemented; statuses reflect fulfilment only.",
        )}
      />

      <form
        action="/admin/orders"
        method="get"
        role="search"
        className="flex flex-col gap-3 rounded-panel border border-line bg-white p-4 sm:flex-row"
      >
        {status ? <input type="hidden" name="status" value={status} /> : null}
        <input
          name="q"
          aria-label={localize("Search orders")}
          type="search"
          defaultValue={search}
          placeholder={localize(
            "Search by order number, customer name or email…",
          )}
          className="h-11 min-w-0 flex-1 rounded-card border border-line bg-canvas px-4 text-sm"
        />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-800 px-5 text-sm font-semibold text-white"
        >
          {localize("Search")}
        </button>
      </form>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const query = new URLSearchParams();
          if (tab.value) query.set("status", tab.value);
          if (search) query.set("q", search);
          const qs = query.toString();
          const href = qs ? `/admin/orders?${qs}` : "/admin/orders";
          const active = tab.value === status;
          return (
            <ButtonLink
              key={tab.label}
              href={href}
              variant={active ? "primary" : "secondary"}
              size="sm"
            >
              {localize(tab.label)}
            </ButtonLink>
          );
        })}
      </div>

      {result.error ? (
        <Alert variant="error">{localize(result.error)}</Alert>
      ) : null}

      {result.data.length === 0 ? (
        <EmptyState
          title={localize("No orders found")}
          description={localize("Orders appear here once customers check out.")}
        />
      ) : (
        <>
          <p className="text-xs text-muted">
            {localize("Showing")} {result.data.length} {localize("of")}{" "}
            {result.total} {localize("orders")}
          </p>
          <div className="grid gap-4 xl:grid-cols-2">
            {result.data.map((order) => (
              <Card
                key={order.id}
                className="rounded-panel border-t-4 border-t-brand-700"
              >
                <CardBody className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold text-brand-950">
                      {order.orderNumber}
                    </p>
                    <p className="text-xs text-muted">
                      {order.shopName} · {order.contactName} ·{" "}
                      {localize.date(order.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        order.status === "cancelled" ? "neutral" : "brand"
                      }
                    >
                      {order.status}
                    </Badge>
                    <Badge variant="outline">{order.paymentStatus}</Badge>
                    <span className="font-display text-base font-bold text-ink">
                      {money(order.totalRwf, order.currency)}
                    </span>
                    <ButtonLink
                      href={`/admin/orders/${order.id}`}
                      variant="secondary"
                      size="sm"
                    >
                      {localize("View")}
                    </ButtonLink>
                  </div>
                </CardBody>
              </Card>
            ))}
          </div>
        </>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label={localize("Pagination")}
          className="flex flex-wrap items-center justify-between gap-3"
        >
          {page > 1 ? (
            <ButtonLink href={pageHref(page - 1)} variant="secondary" size="sm">
              {localize("Previous")}
            </ButtonLink>
          ) : (
            <span />
          )}
          <p className="text-xs text-muted">
            {localize("Page")} {page} {localize("of")} {totalPages}
          </p>
          {page < totalPages ? (
            <ButtonLink href={pageHref(page + 1)} variant="secondary" size="sm">
              {localize("Next")}
            </ButtonLink>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}
