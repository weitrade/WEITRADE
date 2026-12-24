import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/guards";
import { getCustomerOrders } from "@/lib/data/orders";
import { CustomerOrderCard } from "@/components/orders/order-card";
import { money, totals } from "@/lib/markets";
import { Estimate, T } from "@/components/preferences";
import { ButtonLink } from "@/components/ui/button";
export default async function Confirmation({
  params,
}: {
  params: Promise<{ key: string }>;
}) {
  const localize = translator(await getLocale());

  const { key } = await params;
  await requireUser("/customer/orders/confirmation/" + key);
  if (!z.string().uuid().safeParse(key).success) notFound();
  const { data, error } = await getCustomerOrders(key);
  if (error)
    return (
      <p role="alert">
        {localize(
          "Unable to load orders. Check your order history before retrying.",
        )}
      </p>
    );
  if (!data.length) notFound();
  return (
    <div className="space-y-5">
      <section className="rounded-panel bg-brand-950 p-6 text-white">
        <h1 className="text-2xl font-bold">
          <T id="Order confirmation" />
        </h1>
        <p className="my-3">
          <T id="Payment is arranged with each seller." />
        </p>
        <p className="text-sm">
          <T id="Total including known fees" />
        </p>
        <strong className="wrap-anywhere text-2xl">
          {totals(data, (o) => o.totalRwf)}
        </strong>
        <Estimate
          rows={data.map((o) => ({ currency: o.currency, value: o.totalRwf }))}
        />
      </section>
      {data.map((order) => (
        <section key={order.id}>
          <p className="mb-2 text-sm">
            <T id="Shipping" /> ·{" "}
            {order.shippingFee == null ? (
              <T id="Quote separately" />
            ) : (
              money(order.shippingFee, order.currency)
            )}
          </p>
          <CustomerOrderCard order={order} />
        </section>
      ))}
      <ButtonLink href="/customer/orders">
        <T id="My orders" />
      </ButtonLink>
    </div>
  );
}
