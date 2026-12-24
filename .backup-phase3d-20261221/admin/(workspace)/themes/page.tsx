import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { BRAND_PALETTES } from "@/config/shop-theme";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminShopBreakdown } from "@/lib/data/admin";

export const metadata: Metadata = {
  title: "Store themes",
};

export default async function AdminThemesPage() {
  await requireAdminMfa("/admin/themes");
  const breakdown = await getAdminShopBreakdown();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Business"
        title="Store themes"
        description="Approved accessible brand palettes available to sellers. Custom colours are blocked to preserve contrast and visual consistency."
      />

      {breakdown.error ? <Alert variant="error">{breakdown.error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {Object.values(BRAND_PALETTES).map((palette) => {
          const count = breakdown.byTheme[palette.id] ?? 0;
          return (
            <Card key={palette.id} className="overflow-hidden">
              <div
                className="flex h-20 items-end justify-between p-4"
                style={{ backgroundColor: palette.primary }}
              >
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-white backdrop-blur">
                  {palette.label}
                </span>
                <span
                  className="size-6 rounded-full border-2 border-white/80"
                  style={{ backgroundColor: palette.border }}
                />
              </div>
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted">{palette.id}</span>
                  <Badge variant={count > 0 ? "brand" : "outline"}>
                    {count} {count === 1 ? "shop" : "shops"}
                  </Badge>
                </div>
                <div className="flex gap-1.5">
                  <span
                    className="h-3 flex-1 rounded-full"
                    style={{ backgroundColor: palette.soft }}
                    title="Soft surface"
                  />
                  <span
                    className="h-3 flex-1 rounded-full"
                    style={{ backgroundColor: palette.border }}
                    title="Border"
                  />
                  <span
                    className="h-3 flex-1 rounded-full"
                    style={{ backgroundColor: palette.deep }}
                    title="Deep ink"
                  />
                </div>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
