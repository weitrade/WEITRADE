import { Package, Store } from "lucide-react";
import Image from "next/image";
import Link from "next/link";

import { getCategoryDefinition } from "@/config/marketplace";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatRwf } from "@/lib/utils";
import type { PublicProductCard } from "@/lib/data/public-products";

export function PublicProductCard({ product }: { product: PublicProductCard }) {
  const category = getCategoryDefinition(product.category);

  return (
    <Link
      href={`/products/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-brand-300 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      <div className="relative h-40 overflow-hidden bg-surface-muted">
        {product.imageUrl ? (
          <Image
            src={product.imageUrl}
            alt={product.name}
            fill
            unoptimized
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-muted">
            <Package aria-hidden="true" className="size-8" />
          </div>
        )}
        {product.stockQuantity <= 0 ? (
          <Badge
            variant="warning"
            className="absolute left-3 top-3 bg-surface/90 backdrop-blur"
          >
            Out of stock
          </Badge>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <h3 className="line-clamp-2 font-display text-base font-bold tracking-[-0.02em] text-ink">
          {product.name}
        </h3>
        <p className="mt-1 text-xs text-muted">
          {category?.name ?? product.category}
        </p>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <Store aria-hidden="true" className="size-3.5 shrink-0" />
          <Link
            href={`/shop/${product.shopSlug}`}
            onClick={(event) => event.stopPropagation()}
            className="truncate font-medium text-brand-700 underline-offset-4 hover:underline"
          >
            {product.shopName}
          </Link>
        </div>
        {product.shopCity || product.shopDistrict ? (
          <p className="mt-1 truncate text-xs text-muted">
            {[product.shopDistrict, product.shopCity].filter(Boolean).join(", ")}
          </p>
        ) : null}

        <div className="mt-auto pt-3">
          <p className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink">
            {formatRwf(product.priceRwf)}
          </p>
        </div>
      </div>
    </Link>
  );
}

export function PublicProductGrid({
  products,
  className,
}: {
  products: PublicProductCard[];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid gap-5 sm:grid-cols-2 lg:grid-cols-3",
        className,
      )}
    >
      {products.map((product) => (
        <PublicProductCard key={product.id} product={product} />
      ))}
    </div>
  );
}
