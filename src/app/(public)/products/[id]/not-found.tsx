import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Package } from "lucide-react";

import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";

export default function ProductNotFound() {
  const localize = translator(useLocale());

  return (
    <div className="container-page py-16">
      <EmptyState
        icon={Package}
        title={localize("Product not found")}
        description={localize(
          "This product is not available. It may have been archived, suspended, or never published. We do not show placeholder stock.",
        )}
        action={
          <ButtonLink href="/products" variant="secondary">
            <Translation id="Browse products" />
          </ButtonLink>
        }
        secondaryAction={
          <ButtonLink href="/" variant="ghost">
            <Translation id="Go home" />
          </ButtonLink>
        }
      />
    </div>
  );
}
