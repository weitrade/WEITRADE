import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { money } from "@/lib/markets";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { OrderStatusBadge } from "@/components/orders/order-card";
import type { OrderView } from "@/lib/data/orders";

export function SellerHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  const localize = translator(useLocale());

  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div className="min-w-0 max-w-2xl">
        <p className="market-label">{localize(eyebrow)}</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl">
          {localize(title)}
        </h1>
        {description && (
          <div className="mt-2 text-sm leading-relaxed text-muted">
            {localize(description)}
          </div>
        )}
      </div>
      {actions && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}

export function SellerMetric({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint: string;
}) {
  const localize = translator(useLocale());

  return (
    <div className="min-w-0 rounded-card border border-line bg-white p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-brand-800">
        <Icon size={17} aria-hidden="true" />
        {localize(label)}
      </div>
      <p className="my-2 font-display text-2xl font-bold tracking-tight text-brand-950 tabular-nums">
        {value}
      </p>
      <p className="text-xs leading-relaxed text-muted">{localize(hint)}</p>
    </div>
  );
}

export function SellerOrderList({ orders }: { orders: OrderView[] }) {
  const localize = translator(useLocale());

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white shadow-soft">
      {orders.map((order) => (
        <li key={order.id}>
          <Link
            href={"/seller/orders/" + order.id}
            className="grid items-center gap-4 p-5 hover:bg-brand-50 sm:grid-cols-[1fr_auto] xl:grid-cols-[1fr_1fr_auto]"
          >
            <div>
              <p className="font-display text-lg font-bold">
                {order.orderNumber}
              </p>
              <p className="text-sm text-muted">
                {order.shopName} · {localize.date(order.createdAt)}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <OrderStatusBadge status={order.status} />
              <span className="text-sm">{order.contactName}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-2 xl:col-auto">
              <strong>{money(order.totalRwf, order.currency)}</strong>
              <span className="inline-flex items-center gap-1 text-sm font-bold text-brand-700">
                {localize("Manage order")} <ArrowUpRight size={16} />
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function SellerLoading() {
  const localize = translator(useLocale());

  return (
    <div role="status" className="space-y-6 motion-safe:animate-pulse">
      <span className="sr-only">{localize("Loading workspace")}</span>
      <div className="h-40 rounded-panel bg-brand-100" />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {[1, 2, 3, 4].map((key) => (
          <div key={key} className="h-32 rounded-card bg-surface-muted" />
        ))}
      </div>
      <div className="h-72 rounded-panel bg-surface-muted" />
    </div>
  );
}
