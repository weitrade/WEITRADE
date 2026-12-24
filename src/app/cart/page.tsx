import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { T } from "@/components/preferences";
import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { requireUser } from "@/lib/auth/guards";
import { getCart } from "@/lib/data/cart";
import { needsReview } from "@/lib/cart/summary";
import {
  BasketFrame,
  BasketLines,
  BasketNotice,
  OrderTotal,
} from "@/components/orders/basket";
import { ClearCart } from "@/components/orders/cart-controls";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Your cart") };
}

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const localize = translator(await getLocale());

  await requireUser("/cart");
  const [{ data: cart, error }, params] = await Promise.all([
    getCart(),
    searchParams,
  ]);
  const blocked = cart.items.some(needsReview);
  return (
    <BasketFrame>
      {params.error && (
        <Alert
          variant="error"
          title={localize("Cart change failed")}
          className="mb-4"
        >
          {localize("Review your cart and try again.")}
        </Alert>
      )}
      {error || !cart.items.length ? (
        <BasketNotice failed={!!error} />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <BasketLines cart={cart} editable />
          <aside className="min-w-0 lg:sticky lg:top-32">
            <OrderTotal cart={cart}>
              {blocked ? (
                <Alert variant="warning" title={localize("Check your items")}>
                  {localize("Resolve stock issues before checkout.")}
                </Alert>
              ) : (
                <ButtonLink
                  href="/checkout"
                  className="w-full bg-clay hover:bg-clay-dark"
                >
                  <T id="Proceed to checkout" />{" "}
                  <ArrowRight size={17} aria-hidden="true" />
                </ButtonLink>
              )}
              <ClearCart />
            </OrderTotal>
            <p className="mt-3 text-center text-sm text-muted">
              <T id="Prices and stock are confirmed at checkout." />
            </p>
          </aside>
        </div>
      )}
    </BasketFrame>
  );
}
