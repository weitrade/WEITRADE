import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Estimate } from "@/components/preferences";
import { money, countryName } from "@/lib/markets";
import { MapPin, Store } from "lucide-react";
import Link from "next/link";
import { getCategoryDefinition } from "@/config/marketplace";
import { FavouriteButton } from "@/components/storefront/favourite-button";
import { ProductPhoto } from "./product-media";
import { cn } from "@/lib/utils";
import type { PublicProductCard } from "@/lib/data/public-products";

export function PublicProductCard({
  product,
  signedIn = false,
}: {
  product: PublicProductCard;
  signedIn?: boolean;
}) {
  const localize = translator(useLocale());

  const place = [
    localize.region(product.shopCountry, countryName(product.shopCountry)),
    product.shopCity,
    product.shopDistrict,
  ]
    .filter(Boolean)
    .join(", ");
  return (
    <article className="group relative flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-white transition-shadow hover:shadow-lift">
      <div className="relative aspect-square overflow-hidden bg-surface-muted">
        <ProductPhoto url={product.imageUrl} alt={product.name} />
        <div className="absolute right-2 top-2 z-10">
          <FavouriteButton productId={product.id} signedIn={signedIn} />
        </div>
        {product.stockQuantity <= 0 && (
          <span className="absolute bottom-2 left-2 rounded-lg bg-brand-950 px-2 py-1 text-xs font-semibold text-white">
            {localize("Out of stock")}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-2.5 sm:p-3">
        <p className="truncate text-xs font-semibold text-clay">
          {getCategoryDefinition(product.category)?.name ?? product.category}
        </p>
        <h3 className="mt-1 min-h-[2.75em] font-display text-sm font-semibold leading-snug text-ink">
          <Link
            href={`/products/${product.id}`}
            className="line-clamp-2 wrap-anywhere after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-brand-700"
          >
            {product.name}
          </Link>
        </h3>
        <p className="mb-1 mt-1.5 font-display text-base font-extrabold tracking-tight text-brand-800 wrap-anywhere sm:text-lg">
          {money(product.priceRwf, product.currency)}
          <Estimate
            rows={[{ currency: product.currency, value: product.priceRwf }]}
          />
        </p>
        <Link
          className="relative mt-auto flex min-h-9 items-center gap-1.5 border-t border-line pt-1 text-xs font-semibold hover:underline"
          href={`/shop/${product.shopSlug}`}
        >
          <Store size={14} aria-hidden="true" />
          <span className="truncate">{product.shopName}</span>
        </Link>
        {place && (
          <p className="flex items-center gap-1.5 text-xs text-muted">
            <MapPin size={14} aria-hidden="true" />
            <span className="truncate">{place}</span>
          </p>
        )}
      </div>
    </article>
  );
}

export function PublicProductGrid({
  products,
  className,
  signedIn = false,
}: {
  products: PublicProductCard[];
  className?: string;
  signedIn?: boolean;
}) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6",
        className,
      )}
    >
      {products.map((product) => (
        <PublicProductCard
          key={product.id}
          product={product}
          signedIn={signedIn}
        />
      ))}
    </div>
  );
}
