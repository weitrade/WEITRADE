import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { T } from "@/components/preferences";
import type { Metadata } from "next";
import { requireUser } from "@/lib/auth/guards";
import { getCart } from "@/lib/data/cart";
import { groupByShop, needsReview } from "@/lib/cart/summary";
import {
  BasketFrame,
  BasketLines,
  BasketNotice,
  OrderTotal,
} from "@/components/orders/basket";
import { CheckoutForm } from "@/components/orders/checkout-form";
import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Checkout") };
}

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const localize = translator(await getLocale());

  const auth = await requireUser("/checkout");
  const [{ data: cart, error }, params] = await Promise.all([
    getCart(),
    searchParams,
  ]);
  if (error || !cart.items.length)
    return (
      <BasketFrame checkout>
        <BasketNotice failed={!!error} checkout />
      </BasketFrame>
    );

  const blocked = cart.items.some(needsReview);
  const items = (
    <div className="min-w-0">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="market-title">
          <T id="Your items" />
        </h2>
        <ButtonLink href="/cart" variant="secondary" size="sm">
          <T id="Edit cart" />
        </ButtonLink>
      </div>
      <BasketLines cart={cart} />
    </div>
  );
  return (
    <BasketFrame checkout>
      {blocked ? (
        <div className="mx-auto max-w-2xl space-y-6">
          <Alert
            variant="warning"
            title={localize("Your cart needs attention")}
          >
            {localize("Update or remove unavailable items before checkout.")}
          </Alert>
          {items}
        </div>
      ) : (
        <CheckoutForm
          shops={groupByShop(cart.items).map((group) => ({
            id: group.id,
            name: group.name,
            subtotal: group.subtotal,
            currency: group.lines[0].currency,
            ...group.lines[0].shipping,
          }))}
          name={auth.profile?.fullName ?? ""}
          email={auth.user.email ?? ""}
          idempotencyKey={crypto.randomUUID()}
          initialError={!!params.error}
          items={items}
        >
          <OrderTotal cart={cart}>
            <p className="text-sm text-muted">
              <T id="Placing your order reserves stock. No payment is taken now." />
            </p>
          </OrderTotal>
        </CheckoutForm>
      )}
    </BasketFrame>
  );
}
