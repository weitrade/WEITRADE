import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { T } from "@/components/preferences";
import { money } from "@/lib/markets";
import { ArrowRight } from "lucide-react";

import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import type { OrderView } from "@/lib/data/orders";

const ORDER_STATUS: Record<
  string,
  { label: string; variant: BadgeVariant; dot: string; accent: string }
> = {
  pending: {
    label: "Pending",
    variant: "warning",
    dot: "bg-accent-500",
    accent: "border-l-accent-400",
  },
  confirmed: {
    label: "Confirmed",
    variant: "brand",
    dot: "bg-brand-500",
    accent: "border-l-brand-500",
  },
  processing: {
    label: "Processing",
    variant: "brand",
    dot: "bg-brand-500",
    accent: "border-l-brand-500",
  },
  shipped: {
    label: "Shipped",
    variant: "info",
    dot: "bg-info-500",
    accent: "border-l-info-500",
  },
  delivered: {
    label: "Delivered",
    variant: "success",
    dot: "bg-brand-500",
    accent: "border-l-brand-500",
  },
  cancelled: {
    label: "Cancelled",
    variant: "neutral",
    dot: "bg-muted",
    accent: "border-l-line-strong",
  },
};

export function orderStatusMeta(status: string) {
  return (
    ORDER_STATUS[status] ?? {
      label: status,
      variant: "outline" as BadgeVariant,
      dot: "bg-muted",
      accent: "border-l-line-strong",
    }
  );
}

export function OrderStatusBadge({ status }: { status: string }) {
  const meta = orderStatusMeta(status);
  return (
    <Badge variant={meta.variant} dot>
      <T id={meta.label} />
    </Badge>
  );
}

/**
 * Customer order card. Shows only supported actions: view details (and cancel
 * inside details when the order state allows it). No invented tracking steps.
 */
export function OrderLines({
  items,
  currency,
}: {
  currency: string;
  items: OrderView["items"];
}) {
  return (
    <ul className="divide-y divide-line">
      {items.map((item) => (
        <li
          key={item.id}
          className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm"
        >
          <div>
            <p className="font-bold">{item.productName}</p>
            <p className="mt-1 text-muted">
              {money(item.unitPriceRwf, currency)} × {item.quantity}
            </p>
          </div>
          <strong>{money(item.lineTotalRwf, currency)}</strong>
        </li>
      ))}
    </ul>
  );
}
export function CustomerOrderCard({ order }: { order: OrderView }) {
  const localize = translator(useLocale());

  const count = order.items.reduce((sum, item) => sum + item.quantity, 0);
  return (
    <article className="overflow-hidden rounded-panel border border-line bg-white shadow-soft">
      <header className="flex flex-wrap items-center justify-between gap-3 bg-brand-50/60 p-5">
        <div>
          <h2 className="font-display text-xl font-bold text-brand-950">
            {order.shopName}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {order.orderNumber} · {localize.date(order.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OrderStatusBadge status={order.status} />
          <Badge variant="outline">
            <T id="Payment" /> <T id={order.paymentStatus} />
          </Badge>
        </div>
      </header>
      <div className="px-5">
        <OrderLines currency={order.currency} items={order.items.slice(0, 3)} />
        {order.items.length > 3 && (
          <p className="pb-3 text-sm text-muted">
            + {order.items.length - 3} {localize("more")}
          </p>
        )}
        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-4">
          <p>
            {count} <T id={count === 1 ? "item" : "items"} /> ·{" "}
            <strong>{money(order.totalRwf, order.currency)}</strong>
          </p>
          <ButtonLink href={"/customer/orders/" + order.id} variant="secondary">
            <T id="View order" /> <ArrowRight size={16} />
          </ButtonLink>
        </footer>
      </div>
    </article>
  );
}
