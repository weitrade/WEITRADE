import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { ArrowRight, Package } from "lucide-react";

import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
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
        <EmptyState
          icon={Package}
          className="mt-8"
          eyebrow={localize("Approved shops only")}
          title={localize("No products have been listed yet.")}
          description={localize(
            "As soon as approved shops publish their first products, they will appear here with genuine photos, prices in each shop’s currency and availability.",
          )}
          action={
            <ButtonLink href="/categories" variant="secondary">
              <Translation id="Explore categories" />
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          }
          secondaryAction={
            <ButtonLink href="/seller/onboarding" variant="ghost">
              <Translation id="Apply to sell" />
            </ButtonLink>
          }
        />
      )}
    </section>
  );
}
