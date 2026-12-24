import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import { MapPin } from "lucide-react";
import { OrderLines, OrderStatusBadge } from "@/components/orders/order-card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { getCustomerOrder } from "@/lib/data/orders";
import { cancelOrderAction } from "@/lib/orders/actions";
import { Panel, AccountPage } from "@/components/shared/customer-ui";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Order details") };
}

export default async function CustomerOrderDetailPage({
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
  await requireUser("/customer/orders");
  const { data: order, error: loadError } = await getCustomerOrder(id);

  if (loadError || !order)
    return (
      <AccountPage back="orders" title={localize("Order unavailable")}>
        <p>{localize("We couldn’t find this order in your account.")}</p>
      </AccountPage>
    );
  const canCancel = order.status === "pending" || order.status === "confirmed";
  const count = order.items.reduce((total, item) => total + item.quantity, 0);
  return (
    <AccountPage
      back="orders"
      title={order.orderNumber}
      description={order.shopName + " · " + localize.date(order.createdAt)}
      action={
        <div className="flex flex-wrap gap-2">
          <OrderStatusBadge status={order.status} />
          <Badge>
            <Translation id="Payment" /> {order.paymentStatus}
          </Badge>
        </div>
      }
    >
      {error && (
        <Alert variant="error" title={localize("Order update failed")}>
          {localize(error)}
        </Alert>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Panel title={"Order summary (" + count + ")"}>
          <OrderLines currency={order.currency} items={order.items} />
          <div className="flex flex-wrap justify-between gap-2 border-t border-line py-4 text-sm">
            {localize("Subtotal")}{" "}
            <span>{money(order.subtotalRwf, order.currency)}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-2 rounded-card bg-brand-950 p-5 text-lg font-bold text-white">
            {localize("Shipping")}{" "}
            <span>
              {order.shippingFee == null
                ? localize("Quote separately")
                : money(order.shippingFee, order.currency)}
            </span>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 p-4 font-bold">
            {localize("Total")}{" "}
            <span>{money(order.totalRwf, order.currency)}</span>
          </div>
          {order.cancellationReason && (
            <p className="mt-4">
              {localize("Cancellation reason:")} {order.cancellationReason}
            </p>
          )}
          {canCancel && (
            <details className="mt-4">
              <summary className="cursor-pointer py-3 font-bold text-danger-700">
                {localize("Cancel order")}
              </summary>
              <form action={cancelOrderAction}>
                <input type="hidden" name="orderId" value={order.id} />
                <p className="mb-3 text-sm">
                  {localize("Cancel this entire order? This can’t be undone.")}
                </p>
                <Button type="submit" variant="danger">
                  {localize("Confirm cancellation")}
                </Button>
              </form>
            </details>
          )}
        </Panel>
        <Panel title={localize("Delivery")} action={<MapPin size={19} />}>
          <strong>{order.contactName}</strong>
          <p>{order.contactEmail}</p>
          <p>{order.contactPhone}</p>
          <p className="my-4 whitespace-pre-line border-t border-line pt-4">
            {order.deliveryAddress}
          </p>
          {order.deliveryNotes && (
            <p className="mb-4 text-sm">
              {localize("Notes:")} {order.deliveryNotes}
            </p>
          )}
          <p className="mb-3 text-sm text-muted">
            {localize("Arrange payment and delivery directly with")}{" "}
            {order.shopName}
            {localize(". Include your order number when you message them.")}
          </p>
          <ButtonLink href="/customer/messages" variant="secondary">
            {localize("Open messages")}
          </ButtonLink>
        </Panel>
      </div>
    </AccountPage>
  );
}
