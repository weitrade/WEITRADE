import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import Link from "next/link";
import { Award, Sparkles } from "lucide-react";

import { Estimate } from "@/components/preferences";
import { FavouriteButton } from "@/components/storefront/favourite-button";
import { ProductPhoto } from "@/components/storefront/product-media";
import { StorefrontAddToCart } from "@/components/storefront/storefront-add-to-cart";
import { StorefrontQuickView } from "@/components/storefront/storefront-quick-view";
import { getCategoryDefinition } from "@/config/marketplace";
import { money } from "@/lib/markets";
import type { PublicProductCard } from "@/lib/data/public-products";
import { cn } from "@/lib/utils";

interface StorefrontProductCardProps {
  product: PublicProductCard;
  signedIn?: boolean;
  badge?: "new" | "best_seller" | null;
  className?: string;
}

/**
 * Storefront-only product card. Uses the same real product data as the
 * marketplace card, with quick view, wishlist and add-to-cart controls.
 */
export function StorefrontProductCard({
  product,
  signedIn = false,
  badge = null,
  className,
}: StorefrontProductCardProps) {
  const localize = translator(useLocale());
  const category = getCategoryDefinition(product.category);
  const inStock = product.stockQuantity > 0;

  return (
    <article
      className={cn(
        "group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--shop-border)] bg-surface shadow-[0_1px_2px_rgba(16,35,63,0.04)] transition duration-300 hover:-translate-y-0.5 hover:border-[var(--shop-accent)] hover:shadow-[0_20px_45px_-28px_rgba(7,86,185,0.45)]",
        className,
      )}
    >
      <div className="relative aspect-square overflow-hidden bg-[var(--shop-soft)]">
        <Link
          href={`/products/${product.id}`}
          aria-label={product.name}
          className="absolute inset-0 block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--shop-accent)]"
        >
          <ProductPhoto url={product.imageUrl} alt={product.name} />
        </Link>

        <div className="pointer-events-none absolute inset-x-0 top-2.5 z-10 flex items-start justify-between gap-2 px-2.5">
          <div className="flex flex-wrap gap-1.5">
            {!inStock ? (
              <span className="inline-flex items-center rounded-full bg-[#10233F] px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-white">
                {localize("Out of stock")}
              </span>
            ) : badge === "best_seller" ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#063B80] px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-white shadow-sm">
                <Award aria-hidden="true" className="size-3" />
                {localize("Best seller")}
              </span>
            ) : badge === "new" ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--shop-border)] bg-white/95 px-2.5 py-1 text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-[#0756B9] shadow-sm backdrop-blur">
                <Sparkles aria-hidden="true" className="size-3" />
                {localize("New")}
              </span>
            ) : null}
          </div>
          <div className="pointer-events-auto relative z-20">
            <FavouriteButton
              productId={product.id}
              signedIn={signedIn}
              size="sm"
              className="size-9 border-white/70 bg-white/95 shadow-soft"
            />
          </div>
        </div>

        <div className="absolute bottom-2.5 right-2.5 z-20">
          <StorefrontQuickView product={product} />
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-3.5">
        <p className="truncate text-[0.6875rem] font-bold uppercase tracking-[0.12em] text-[var(--shop-primary)]">
          {localize(category?.name ?? product.category)}
        </p>
        <h3 className="mt-1.5 min-h-[2.6em] font-display text-sm font-bold leading-snug text-[var(--shop-ink)] wrap-anywhere sm:text-[0.9375rem]">
          <Link
            href={`/products/${product.id}`}
            className="line-clamp-2 rounded transition-colors hover:text-[var(--shop-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--shop-accent)]"
          >
            {product.name}
          </Link>
        </h3>

        <div className="mt-2">
          <p className="font-display text-base font-extrabold tracking-tight text-[var(--shop-deep)] wrap-anywhere sm:text-lg">
            {money(product.priceRwf, product.currency)}
          </p>
          <div className="text-muted">
            <Estimate
              rows={[{ currency: product.currency, value: product.priceRwf }]}
            />
          </div>
        </div>

        <p
          className={cn(
            "mt-2 flex items-center gap-1.5 text-xs font-medium",
            inStock ? "text-ink-soft" : "text-warning-700",
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 rounded-full",
              inStock ? "bg-[#2D83E8]" : "bg-warning-500",
            )}
          />
          {inStock
            ? localize.format("{0} in stock", [product.stockQuantity])
            : localize("Out of stock")}
        </p>

        <div className="mt-auto flex items-center gap-2 pt-3">
          <StorefrontAddToCart
            productId={product.id}
            stock={product.stockQuantity}
            className="min-w-0 flex-1"
          />
        </div>
      </div>
    </article>
  );
}

export function StorefrontProductGrid({
  products,
  signedIn = false,
  badgeFor,
  className,
}: {
  products: PublicProductCard[];
  signedIn?: boolean;
  badgeFor?: (product: PublicProductCard) => "new" | "best_seller" | null;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4",
        className,
      )}
    >
      {products.map((product) => (
        <StorefrontProductCard
          key={product.id}
          product={product}
          signedIn={signedIn}
          badge={badgeFor ? badgeFor(product) : null}
        />
      ))}
    </div>
  );
}
