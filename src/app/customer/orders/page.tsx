import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { totals } from "@/lib/markets";
import type { Metadata } from "next";
import { ShoppingBag } from "lucide-react";
import { CustomerOrderCard } from "@/components/orders/order-card";
import { ButtonLink } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { getCustomerOrders } from "@/lib/data/orders";
import { AccountPage, AccountState } from "@/components/shared/customer-ui";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Your orders") };
}

export default async function CustomerOrdersPage() {
  const localize = translator(await getLocale());

  await requireUser("/customer/orders");
  const { data: orders, error } = await getCustomerOrders();
  const totalValue = totals(orders, (order) => order.totalRwf);
  const openOrders = orders.filter(
    (order) => order.status !== "delivered" && order.status !== "cancelled",
  ).length;

  return (
    <AccountPage
      title={localize("My orders")}
      description={
        !error && (
          <>
            {orders.length} {localize("total ·")} {openOrders}{" "}
            {localize("open ·")} {totalValue} {localize("in order value")}
          </>
        )
      }
      action={
        <ButtonLink href="/products">
          <ShoppingBag size={17} /> <Translation id="Browse products" />
        </ButtonLink>
      }
    >
      <AccountState
        error={localize(error)}
        empty={!orders.length ? localize("No orders yet") : undefined}
      >
        <div className="grid gap-5">
          {orders.map((order) => (
            <CustomerOrderCard key={order.id} order={order} />
          ))}
        </div>
      </AccountState>
      <Link className="market-link" href="/categories">
        {localize("Explore categories")}
      </Link>
    </AccountPage>
  );
}
