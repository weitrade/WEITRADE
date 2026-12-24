import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";

import { AdminHeader } from "@/components/admin/workspace";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { BRAND_PALETTES } from "@/config/shop-theme";
import { requireAdminMfa } from "@/lib/auth/guards";
import { getAdminShopBreakdown } from "@/lib/data/admin";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Store themes"),
  };
}

export default async function AdminThemesPage() {
  const localize = translator(await getLocale());

  await requireAdminMfa("/admin/themes");
  const breakdown = await getAdminShopBreakdown();

  return (
    <div className="space-y-6">
      <AdminHeader
        eyebrow={localize("Business")}
        title={localize("Store themes")}
        description={localize(
          "Approved accessible brand palettes available to sellers. Custom colours are blocked to preserve contrast and visual consistency.",
        )}
      />

      {breakdown.error ? (
        <Alert variant="error">{localize(breakdown.error)}</Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {Object.values(BRAND_PALETTES).map((palette) => {
          const count = breakdown.byTheme[palette.id] ?? 0;
          return (
            <Card key={palette.id} className="overflow-hidden">
              <div
                className="flex h-32 items-end justify-between p-4"
                style={{ backgroundColor: palette.primary }}
              >
                <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-950">
                  {localize(palette.label)}
                </span>
                <span
                  className="size-6 rounded-full border-2 border-white/80"
                  style={{ backgroundColor: palette.border }}
                />
              </div>
              <div className="space-y-2 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-muted">
                    {palette.id}
                  </span>
                  <Badge variant={count > 0 ? "brand" : "outline"}>
                    {count} {count === 1 ? localize("shop") : localize("shops")}
                  </Badge>
                </div>
                <div className="flex gap-1.5">
                  <span
                    className="h-6 flex-1 rounded-card"
                    style={{ backgroundColor: palette.soft }}
                    title={localize("Soft surface")}
                  />
                  <span
                    className="h-3 flex-1 rounded-full"
                    style={{ backgroundColor: palette.border }}
                    title={localize("Border")}
                  />
                  <span
                    className="h-3 flex-1 rounded-full"
                    style={{ backgroundColor: palette.deep }}
                    title={localize("Deep ink")}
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
