import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { categoryToneStyles, marketplaceCategories } from "@/config/categories";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminShopBreakdown } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Categories"),
  };
}

export default async function AdminCategoriesPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/categories");
  const breakdown = await getAdminShopBreakdown();

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Marketplace")}
        title={localize("Categories")}
        description={localize(
          "Shared department taxonomy used across seller onboarding, storefronts and marketplace browsing. Product counts appear once catalogues launch.",
        )}
      />

      {breakdown.error ? (
        <Alert variant="error">{localize(breakdown.error)}</Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {marketplaceCategories.map((category) => {
          const Icon = category.icon;
          const style = categoryToneStyles[category.tone];
          const count = breakdown.byCategory[category.slug] ?? 0;
          return (
            <Card
              key={category.slug}
              className="rounded-panel border-t-4 border-t-brand-700 p-6"
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`inline-flex size-12 items-center justify-center rounded-xl ${style.iconWrap}`}
                >
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <Badge variant={count > 0 ? "brand" : "outline"}>
                  {count} {count === 1 ? localize("shop") : localize("shops")}
                </Badge>
              </div>
              <h2 className="mt-4 font-display text-lg font-bold tracking-tight text-brand-950">
                {localize(category.name)}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {localize(category.description)}
              </p>
              <p className="mt-3 font-mono text-[0.6875rem] text-muted">
                /{category.slug}
              </p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
