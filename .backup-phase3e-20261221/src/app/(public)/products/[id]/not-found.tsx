import { Package } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

export default function ProductNotFound() {
  return (
    <div className="container-page py-16">
      <EmptyState
        icon={Package}
        title="Product not found"
        description="This product is not available. It may have been archived, suspended, or never published. We do not show placeholder stock."
        action={
          <ButtonLink href="/products" variant="secondary">
            Browse products
          </ButtonLink>
        }
        secondaryAction={
          <ButtonLink href="/" variant="ghost">
            Go home
          </ButtonLink>
        }
      />
    </div>
  );
}

