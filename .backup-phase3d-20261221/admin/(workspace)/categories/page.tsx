import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { categoryToneStyles, marketplaceCategories } from "@/config/categories";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminShopBreakdown } from "@/lib/data/admin";

export const metadata: Metadata = {
  title: "Categories",
};

export default async function AdminCategoriesPage() {
  await requireAdminMfa("/admin/categories");
  const breakdown = await getAdminShopBreakdown();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Marketplace"
        title="Categories"
        description="Shared department taxonomy used across seller onboarding, storefronts and marketplace browsing. Product counts appear once catalogues launch."
      />

      {breakdown.error ? <Alert variant="error">{breakdown.error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {marketplaceCategories.map((category) => {
          const Icon = category.icon;
          const style = categoryToneStyles[category.tone];
          const count = breakdown.byCategory[category.slug] ?? 0;
          return (
            <Card key={category.slug} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`inline-flex size-10 items-center justify-center rounded-xl ${style.iconWrap}`}
                >
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <Badge variant={count > 0 ? "brand" : "outline"}>
                  {count} {count === 1 ? "shop" : "shops"}
                </Badge>
              </div>
              <h2 className="mt-4 font-display text-base font-bold tracking-[-0.02em] text-ink">
                {category.name}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">{category.description}</p>
              <p className="mt-3 font-mono text-[0.6875rem] text-muted">/{category.slug}</p>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
