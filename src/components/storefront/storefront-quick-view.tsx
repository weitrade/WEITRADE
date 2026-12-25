"use client";

import { Eye, Store, Truck, X } from "lucide-react";
import Link from "next/link";
import { useLocale } from "next-intl";
import { useRef } from "react";

import { Estimate } from "@/components/preferences";
import { buttonStyles } from "@/components/ui/button";
import { getCategoryDefinition } from "@/config/marketplace";
import { translator } from "@/i18n/translate";
import { money } from "@/lib/markets";
import type { PublicProductCard } from "@/lib/data/public-products";
import { ProductPhoto } from "./product-media";
import { StorefrontAddToCart } from "./storefront-add-to-cart";

interface StorefrontQuickViewProps {
  product: PublicProductCard;
}

/**
 * Compact product dialog. Shows only stored product fields and links to the
 * full product page for description, gallery and delivery details.
 */
export function StorefrontQuickView({ product }: StorefrontQuickViewProps) {
  const localize = translator(useLocale());
  const dialog = useRef<HTMLDialogElement>(null);
  const category = getCategoryDefinition(product.category);
  const inStock = product.stockQuantity > 0;

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={localize.format("Quick view: {0}", [product.name])}
        title={localize("Quick view")}
        className="inline-flex size-9 items-center justify-center rounded-full border border-white/70 bg-white/95 text-[#063B80] shadow-soft backdrop-blur transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D83E8] focus-visible:ring-offset-2"
      >
        <Eye aria-hidden="true" className="size-4" />
      </button>

      <dialog
        ref={dialog}
        aria-label={localize.format("Quick view: {0}", [product.name])}
        className="m-auto max-h-[88dvh] w-[calc(100vw-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink shadow-lift backdrop:bg-[#041c49]/70"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="relative grid sm:grid-cols-2">
          <button
            type="button"
            onClick={() => dialog.current?.close()}
            aria-label={localize("Close quick view")}
            className="absolute right-3 top-3 z-10 inline-flex size-9 items-center justify-center rounded-full bg-white/95 text-ink shadow-soft transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D83E8]"
          >
            <X aria-hidden="true" className="size-4" />
          </button>

          <div className="relative aspect-square min-h-56 overflow-hidden bg-[var(--shop-soft)] sm:aspect-auto sm:min-h-[24rem]">
            <ProductPhoto
              url={product.imageUrl}
              alt={product.name}
              contain
            />
          </div>

          <div className="flex min-w-0 flex-col p-5 sm:p-6">
            <p className="text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-[var(--shop-primary)]">
              {localize(category?.name ?? product.category)}
            </p>
            <h2 className="mt-2 font-display text-xl font-extrabold leading-tight tracking-[-0.025em] text-[var(--shop-ink)] wrap-anywhere sm:text-2xl">
              {product.name}
            </h2>
            <p className="mt-3 font-display text-2xl font-extrabold tracking-tight text-[var(--shop-deep)] wrap-anywhere">
              {money(product.priceRwf, product.currency)}
              <Estimate
                rows={[{ currency: product.currency, value: product.priceRwf }]}
              />
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span
                className={
                  inStock
                    ? "inline-flex items-center gap-1.5 rounded-full bg-[var(--shop-soft)] px-3 py-1.5"
                    : "inline-flex items-center gap-1.5 rounded-full bg-warning-100 px-3 py-1.5 text-warning-700"
                }
                style={
                  inStock
                    ? { backgroundColor: "var(--shop-soft)", color: "var(--shop-deep)" }
                    : undefined
                }
              >
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-current"
                />
                {inStock
                  ? localize.format("{0} in stock", [product.stockQuantity])
                  : localize("Out of stock")}
              </span>
              <Link
                href={`/shop/${product.shopSlug}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-ink-soft transition hover:border-line-strong"
              >
                <Store aria-hidden="true" className="size-3.5" />
                <span className="truncate">{product.shopName}</span>
              </Link>
            </div>

            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted">
              <Truck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {localize(
                "Delivery and pickup options are shown on the full product page.",
              )}
            </p>

            <div className="mt-auto space-y-2 pt-5">
              <StorefrontAddToCart
                productId={product.id}
                stock={product.stockQuantity}
                size="lg"
              />
              <Link
                href={`/products/${product.id}`}
                className={buttonStyles({
                  variant: "secondary",
                  size: "md",
                  className: "w-full",
                })}
              >
                {localize("View full details")}
              </Link>
            </div>
          </div>
        </div>
      </dialog>
    </>
  );
}
