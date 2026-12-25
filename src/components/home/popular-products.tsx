import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { ArrowRight, Package } from "lucide-react";

import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { PublicProductGrid } from "@/components/storefront/public-product-card";
import {
  getPublicProducts,
  type PublicProductCard,
} from "@/lib/data/public-products";

interface PopularProductsProps {
  products?: PublicProductCard[];
  signedIn?: boolean;
}

export async function PopularProducts({
  products: provided,
  signedIn = false,
}: PopularProductsProps = {}) {
  const localize = translator(await getLocale());

  const products = provided ?? (await getPublicProducts({ pageSize: 6 })).data;
  const hasProducts = products.length > 0;

  return (
    <section className="container-page pb-9 sm:pb-12">
      <SectionHeading
        eyebrow={localize("Fresh finds")}
        title={
          hasProducts
            ? localize("Recently added products")
            : localize("Product listings are on the way")
        }
        description={
          hasProducts
            ? localize("New arrivals from independent sellers.")
            : localize(
                "We only show real inventory from approved sellers. Product catalogues, photos and prices in each shop’s currency open as sellers publish them.",
              )
        }
        action={
          hasProducts ? (
            <ButtonLink href="/products" variant="secondary" size="sm">
              <Translation id="Browse all products" />
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          ) : (
            <Badge variant="outline">
              <Translation id="Live catalogue" />
            </Badge>
          )
        }
      />

      {hasProducts ? (
        <div className="mt-8">
          <PublicProductGrid products={products} signedIn={signedIn} />
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-4 rounded-panel border border-dashed border-line bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
            <Package aria-hidden="true" className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-lg font-semibold text-ink">
              {localize("No products have been listed yet.")}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-muted">
              {localize(
                "As soon as approved shops publish their first products, they will appear here with genuine photos, prices in each shop’s currency and availability.",
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href="/categories" variant="secondary" size="sm">
              <Translation id="Explore categories" />
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
            <ButtonLink href="/seller/onboarding" variant="ghost" size="sm">
              <Translation id="Apply to sell" />
            </ButtonLink>
          </div>
        </div>
      )}
    </section>
  );
}
