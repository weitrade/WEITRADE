import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import { OrderLines, OrderStatusBadge } from "@/components/orders/order-card";
import type { Metadata } from "next";
import { ArrowLeft, Package } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { getSellerOrder } from "@/lib/data/orders";
import { sellerUpdateOrderStatusAction } from "@/lib/orders/actions";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Manage order") };
}

const NEXT_STATUSES: Record<string, string[]> = {
  pending: ["confirmed", "processing"],
  confirmed: ["processing", "shipped"],
  processing: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export default async function SellerOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const localize = translator(await getLocale());

  const { id } = await params;
  const sp = await searchParams;
  const error = typeof sp.error === "string" ? sp.error : null;
  await requireRole(["seller"], "/seller/orders");
  const { data: order, error: loadError } = await getSellerOrder(id);

  if (loadError || !order) {
    return (
      <EmptyState
        icon={Package}
        title={localize("Order not found")}
        description={localize(
          "This order does not exist or you do not have access to it.",
        )}
        action={
          <ButtonLink href="/seller/orders" variant="secondary">
            <Translation id="Back to orders" />
          </ButtonLink>
        }
      />
    );
  }

  const nextStatuses = NEXT_STATUSES[order.status] ?? [];

  return (
    <div className="space-y-6">
      <SellerHeader
        eyebrow={localize("Manage order")}
        title={order.orderNumber}
        description={`${order.shopName} · ${order.contactName} · ${localize.date(order.createdAt)}`}
        actions={
          <ButtonLink href="/seller/orders" variant="secondary">
            <ArrowLeft aria-hidden="true" className="size-4" />
            <Translation id="All orders" />
          </ButtonLink>
        }
      />

      {error ? (
        <div className="rounded-card border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
          {localize(error)}
        </div>
      ) : null}

      <div className="grid gap-6 items-start xl:grid-cols-[minmax(0,1fr)_21rem]">
        <Card>
          <CardBody>
            <div className="flex items-center gap-2">
              <OrderStatusBadge status={order.status} />
              <Badge variant="outline">{order.paymentStatus}</Badge>
            </div>
            <h2 className="mt-4 font-display text-lg font-bold tracking-[-0.02em] text-ink">
              {localize("Items")}
            </h2>
            <OrderLines currency={order.currency} items={order.items} />
            <div className="mt-4 rounded-card bg-brand-950 text-white p-5 flex flex-wrap gap-2 items-center justify-between text-sm">
              <span>{localize("Total")}</span>
              <span className="font-display text-lg font-bold text-white">
                {money(order.totalRwf, order.currency)}
              </span>
            </div>
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardBody>
              <h2 className="font-display text-base font-bold tracking-[-0.015em] text-ink">
                {localize("Customer")}
              </h2>
              <p className="mt-2 text-sm text-ink-soft">{order.contactName}</p>
              <p className="text-sm text-muted">{order.contactEmail}</p>
              {order.contactPhone ? (
                <p className="text-sm text-muted">{order.contactPhone}</p>
              ) : null}
              <p className="mt-4 border-t border-line pt-4 text-sm text-ink-soft">
                <strong className="block">{localize("Shipping fee")}</strong>
                <p className="mb-3">
                  {order.shippingFee == null
                    ? localize("Quote separately")
                    : money(order.shippingFee, order.currency)}
                </p>
                <strong className="block">
                  {localize("Delivery address")}
                </strong>
                {order.deliveryAddress}
              </p>
              {order.deliveryNotes ? (
                <p className="mt-1 text-xs text-muted">{order.deliveryNotes}</p>
              ) : null}
            </CardBody>
          </Card>

          {nextStatuses.length > 0 ? (
            <Card>
              <CardBody>
                <h2 className="font-display text-base font-bold tracking-[-0.015em] text-ink">
                  {localize("Update status")}
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {nextStatuses.map((status) => (
                    <form key={status} action={sellerUpdateOrderStatusAction}>
                      <input type="hidden" name="orderId" value={order.id} />
                      <input type="hidden" name="status" value={status} />
                      <Button
                        type="submit"
                        variant={
                          status === "cancelled" ? "danger" : "secondary"
                        }
                      >
                        {localize("Mark")} {status}
                      </Button>
                    </form>
                  ))}
                </div>
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
