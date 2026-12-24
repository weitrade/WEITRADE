import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import { ArrowLeft, Package } from "lucide-react";

import { AdminHeader } from "@/components/admin/workspace";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminOrder } from "@/lib/data/orders";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Order details") };
}

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/orders");
  const { id } = await params;
  const { data: order, error } = await getAdminOrder(id);

  if (error || !order) {
    return (
      <EmptyState
        icon={Package}
        title={localize("Order not found")}
        description={localize(
          "This order does not exist or you do not have access to it.",
        )}
        action={
          <ButtonLink href="/admin/orders" variant="secondary">
            <Translation id="Back to orders" />
          </ButtonLink>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Order administration")}
        title={order.orderNumber}
        description={`${order.shopName} · ${order.contactName} · ${localize.date(order.createdAt)}`}
        actions={
          <ButtonLink href="/admin/orders" variant="secondary">
            <ArrowLeft aria-hidden="true" className="size-4" />
            <Translation id="All orders" />
          </ButtonLink>
        }
      />

      <div className="grid gap-6 items-start xl:grid-cols-[minmax(0,1fr)_21rem]">
        <Card className="min-w-0 overflow-hidden rounded-panel">
          <CardBody>
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={order.status === "cancelled" ? "neutral" : "brand"}
              >
                {order.status}
              </Badge>
              <Badge variant="outline">{order.paymentStatus}</Badge>
            </div>
            <h2 className="mt-4 font-display text-lg font-bold tracking-[-0.025em] text-ink">
              {localize("Items")}
            </h2>
            <ul className="mt-3 divide-y divide-line">
              {order.items.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {item.productName}
                    </p>
                    <p className="text-xs text-muted">
                      {money(item.unitPriceRwf, order.currency)} ×{" "}
                      {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold text-ink">
                    {money(item.lineTotalRwf, order.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm">
              {localize("Shipping ·")}{" "}
              {order.shippingFee == null
                ? localize("Quote separately")
                : money(order.shippingFee, order.currency)}
            </p>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-sm">
              <span className="text-muted">{localize("Total")}</span>
              <span className="font-display text-lg font-bold text-ink">
                {money(order.totalRwf, order.currency)}
              </span>
            </div>
            {order.cancellationReason ? (
              <p className="mt-3 text-xs text-muted">
                {localize("Cancellation reason:")} {order.cancellationReason}
              </p>
            ) : null}
          </CardBody>
        </Card>

        <div className="space-y-4">
          <Card className="min-w-0 overflow-hidden rounded-panel">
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
          <Card className="bg-surface-muted/40">
            <CardBody className="text-xs leading-relaxed text-muted">
              {localize(
                "Administrators can view orders but cannot mark unpaid orders as paid. Payment processing is not implemented.",
              )}
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
