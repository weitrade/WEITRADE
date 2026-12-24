import { ArrowRight, Package } from "lucide-react";

import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PublicProductGrid } from "@/components/storefront/public-product-card";
import { getPublicProducts } from "@/lib/data/public-products";

export async function PopularProducts() {
  const result = await getPublicProducts({ pageSize: 6 });
  const hasProducts = result.data.length > 0;

  return (
    <section className="container-page py-16 sm:py-20">
      <SectionHeading
        eyebrow="Products"
        title={hasProducts ? "Published products on Weitrade" : "Product listings are on the way"}
        description={
          hasProducts
            ? "Browse real inventory from approved shops with genuine photos, prices in RWF and availability."
            : "We only show real inventory from approved sellers. Product catalogues, photos and prices in RWF open as sellers publish them."
        }
        action={
          hasProducts ? (
            <ButtonLink href="/products" variant="secondary" size="sm">
              Browse all products
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          ) : (
            <Badge variant="outline">Phase 3</Badge>
          )
        }
      />

      {hasProducts ? (
        <div className="mt-8">
          <PublicProductGrid products={result.data} />
        </div>
      ) : (
        <EmptyState
          icon={Package}
          className="mt-8"
          title="No products have been listed here yet."
          description="Once product catalogues launch, items uploaded by approved shops will appear here with genuine photos, prices in RWF and availability."
          action={
            <ButtonLink href="/categories" variant="secondary">
              Explore categories
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          }
          secondaryAction={
            <ButtonLink href="/seller/onboarding" variant="ghost">
              Apply to sell
            </ButtonLink>
          }
        />
      )}
    </section>
  );
}
