import { ArrowRight, Package } from "lucide-react";

import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

/**
 * Product catalogues arrive in Phase 3. No invented items, photos or prices
 * are rendered on the marketplace.
 */
export function PopularProducts() {
  return (
    <section className="container-page py-16 sm:py-20">
      <SectionHeading
        eyebrow="Products"
        title="Product listings are on the way"
        description="We only show real inventory from approved sellers. Product catalogues, photos and prices in RWF open in Phase 3."
        action={<Badge variant="outline">Phase 3</Badge>}
      />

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
    </section>
  );
}
