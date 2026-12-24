import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { T, Estimate } from "@/components/preferences";
import { money, totals } from "@/lib/markets";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  ShoppingBag,
  Store,
  Wallet,
} from "lucide-react";
import type { CartView } from "@/lib/data/cart";
import { groupByShop, needsReview } from "@/lib/cart/summary";
import { ButtonLink } from "@/components/ui/button";
import { ProductPhoto } from "@/components/storefront/product-media";
import { CartControls } from "./cart-controls";

export function BasketFrame({
  checkout = false,
  children,
}: {
  checkout?: boolean;
  children: ReactNode;
}) {
  const localize = translator(useLocale());

  return (
    <>
      <div className="bg-brand-950 text-white">
        <div className="container-page flex flex-wrap items-center justify-between gap-4 py-6 sm:py-9">
          <div>
            <p className="market-label text-gold-300">
              {localize("Step")} {checkout ? 2 : 1} {localize("of 2")}
            </p>
            <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight sm:text-5xl">
              <T id={checkout ? "Checkout" : "Cart"} />
            </h1>
          </div>
          <ButtonLink
            href={checkout ? "/cart" : "/products"}
            variant="outline-light"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <T id={checkout ? "Back to cart" : "Continue shopping"} />
          </ButtonLink>
        </div>
      </div>
      <div className="container-page py-6 sm:py-10">{children}</div>
    </>
  );
}

export function BasketNotice({
  failed,
  checkout = false,
}: {
  failed: boolean;
  checkout?: boolean;
}) {
  const localize = translator(useLocale());

  const Icon = failed ? CircleAlert : ShoppingBag;
  return (
    <section
      role={failed ? "alert" : "status"}
      className="mx-auto max-w-xl rounded-panel border border-line bg-white px-5 py-12 text-center shadow-soft"
    >
      <Icon aria-hidden="true" className="mx-auto mb-5 size-12 text-clay" />
      <h2 className="market-title">
        {failed
          ? localize("We couldn’t load your cart")
          : localize("Your cart is empty")}
      </h2>
      <p className="my-4 text-muted">
        {failed
          ? localize("Try loading your items again before continuing.")
          : localize(
              "Explore independent shops and add products to start an order.",
            )}
      </p>
      {failed ? (
        <a className="market-link" href={checkout ? "/checkout" : "/cart"}>
          {localize("Try again")} <ArrowRight size={16} aria-hidden="true" />
        </a>
      ) : (
        <div className="flex flex-wrap justify-center gap-2">
          <ButtonLink href={checkout ? "/search" : "/products"}>
            {checkout
              ? localize("Browse the marketplace")
              : localize("Browse products")}
          </ButtonLink>
          <ButtonLink href="/categories" variant="ghost">
            {localize("Explore categories")}
          </ButtonLink>
        </div>
      )}
    </section>
  );
}

export function BasketLines({
  cart,
  editable = false,
}: {
  cart: CartView;
  editable?: boolean;
}) {
  const localize = translator(useLocale());

  return (
    <div className="min-w-0 space-y-5">
      {groupByShop(cart.items).map((shop) => (
        <section
          key={shop.id}
          className="overflow-hidden rounded-card border border-line bg-white shadow-soft"
        >
          <h2 className="flex items-center gap-2 bg-surface-muted px-4 py-3 font-display font-bold wrap-anywhere">
            <Store size={18} className="text-brand-700" aria-hidden="true" />
            {shop.id ? shop.name : localize("Unavailable items")}
          </h2>
          <ul className="divide-y divide-line">
            {shop.lines.map((item) => (
              <li key={item.id} className="p-4">
                <div className="flex items-start gap-3">
                  <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-surface-muted sm:size-20 [&_span]:text-[0px]">
                    <ProductPhoto url={item.imageUrl} alt="" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
                      <Link
                        href={`/products/${item.productId}`}
                        className="min-w-0 flex-1 basis-44 font-bold wrap-anywhere hover:underline"
                      >
                        {item.name}
                      </Link>
                      {item.shopId && (
                        <strong className="text-brand-800 wrap-anywhere">
                          {money(item.lineTotalRwf, item.currency)}
                          <Estimate
                            rows={[
                              {
                                currency: item.currency,
                                value: item.lineTotalRwf,
                              },
                            ]}
                          />
                        </strong>
                      )}
                    </div>
                    {item.shopId && (
                      <p className="mt-1 text-sm text-muted">
                        {item.quantity} × {money(item.priceRwf, item.currency)}
                      </p>
                    )}
                    {needsReview(item) && (
                      <p className="mt-2 text-sm font-semibold text-danger">
                        {item.stockQuantity > 0
                          ? localize.format(
                              "Reduce quantity to {0} or fewer.",
                              [Math.min(1000, item.stockQuantity)],
                            )
                          : localize(
                              "Unavailable. Remove this item to continue.",
                            )}
                      </p>
                    )}
                  </div>
                </div>
                {editable && <CartControls key={item.quantity} item={item} />}
              </li>
            ))}
          </ul>
          {shop.id && (
            <p className="flex flex-wrap justify-between gap-2 border-t border-line px-4 py-3 text-sm text-muted">
              <T id="Shop subtotal" />{" "}
              <strong className="text-ink">
                {money(shop.subtotal, shop.lines[0]?.currency)}
              </strong>
            </p>
          )}
        </section>
      ))}
    </div>
  );
}

export function OrderTotal({
  cart,
  children,
}: {
  cart: CartView;
  children: ReactNode;
}) {
  const localize = translator(useLocale());

  const shops = groupByShop(cart.items).filter((group) => group.id).length;
  return (
    <section className="rounded-panel border border-line bg-white p-5 shadow-soft sm:p-6">
      <h2 className="market-title">
        <T id="Order summary" />
      </h2>
      <p className="mt-2 text-sm text-muted">
        {cart.itemCount}{" "}
        {cart.itemCount === 1 ? localize("item") : localize("items")} · {shops}{" "}
        {shops === 1 ? localize("shop") : localize("shops")}
      </p>
      <div className="my-4 flex flex-wrap items-center justify-between gap-2 border-y border-line py-4">
        <span>
          <T id="Subtotal by currency" />
        </span>
        <strong className="font-display text-2xl tracking-tight text-brand-800 wrap-anywhere">
          {totals(
            cart.items.filter((i) => i.shopId),
            (i) => i.lineTotalRwf,
          )}
        </strong>
      </div>
      <Estimate
        rows={cart.items
          .filter((i) => i.shopId)
          .map((i) => ({ currency: i.currency, value: i.lineTotalRwf }))}
      />
      <div className="mb-5 flex gap-3 text-sm leading-relaxed text-ink-soft">
        <Wallet className="mt-1 text-clay" size={19} aria-hidden="true" />
        <p>
          <T id="One unpaid order per shop. Shipping rates are calculated at checkout." />
        </p>
      </div>
      {children}
    </section>
  );
}
