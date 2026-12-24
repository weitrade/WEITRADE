import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ArrowUpRight, Eye, MapPin, Pencil } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";

import { getCategoryDefinition } from "@/config/marketplace";
import { getBrandPalette } from "@/config/shop-theme";
import { ShopStatusBadge } from "@/components/shared/status-badge";
import { Badge } from "@/components/ui/badge";
import { ButtonLink, buttonStyles } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { ManagedShop } from "@/types/domain";
import { PUBLIC_SHOP_STATUSES } from "@/types/domain";

export function isShopPublic(shop: Pick<ManagedShop, "status">) {
  return PUBLIC_SHOP_STATUSES.includes(shop.status);
}

export function ManagedShopCard({ shop }: { shop: ManagedShop }) {
  const localize = translator(useLocale());

  const isPublic = isShopPublic(shop);
  const palette = getBrandPalette(shop.brandColor);
  const category = getCategoryDefinition(shop.category);
  const location =
    [shop.district, shop.city].filter(Boolean).join(", ") || shop.country;

  const themeVars = {
    "--shop-primary": palette.primary,
    "--shop-deep": palette.deep,
    "--shop-soft": palette.soft,
    "--shop-on-soft": palette.onSoft,
    "--shop-border": palette.border,
  } as CSSProperties;

  return (
    <article
      style={themeVars}
      className="flex min-w-0 flex-col overflow-hidden rounded-panel border border-line bg-white shadow-soft transition hover:border-brand-300"
    >
      <div
        className="relative h-36 overflow-hidden"
        style={{ backgroundColor: palette.soft }}
      >
        {shop.coverImageUrl ? (
          <Image
            src={shop.coverImageUrl}
            alt={localize.format("{0} cover", [shop.name])}
            fill
            unoptimized
            sizes="(min-width: 1024px) 40vw, 100vw"
            className="object-cover"
          />
        ) : (
          <>
            <div
              aria-hidden="true"
              className="dot-grid absolute inset-0 opacity-40"
            />
            <div
              aria-hidden="true"
              className="absolute -right-8 -top-12 size-36 rounded-full border"
              style={{ borderColor: palette.border }}
            />
            <div
              aria-hidden="true"
              className="absolute -bottom-14 -left-10 size-32 rounded-full border opacity-60"
              style={{ borderColor: palette.primary }}
            />
          </>
        )}
        <div className="absolute left-4 top-4">
          <ShopStatusBadge status={shop.status} />
        </div>
        {category ? (
          <span
            className="absolute right-4 top-4 inline-flex items-center rounded-full border px-2.5 py-1 text-[0.625rem] font-semibold uppercase tracking-[0.07em] backdrop-blur"
            style={{
              borderColor: palette.border,
              backgroundColor: "rgba(255,255,255,0.82)",
              color: palette.deep,
            }}
          >
            {localize(category.name)}
          </span>
        ) : null}
      </div>

      <div className="relative flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          {shop.logoUrl ? (
            <Image
              src={shop.logoUrl}
              alt={localize.format("{0} logo", [shop.name])}
              width={48}
              height={48}
              unoptimized
              className="size-14 shrink-0 rounded-card border border-line bg-surface object-cover"
            />
          ) : (
            <span
              className="flex size-12 shrink-0 items-center justify-center rounded-xl font-display text-sm font-extrabold text-white"
              style={{ backgroundColor: palette.primary }}
            >
              {shop.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div className="min-w-0">
            <h3 className="font-display text-xl font-bold tracking-[-0.02em] text-ink">
              {shop.name}
            </h3>
            <p className="mt-0.5 truncate text-xs text-muted">
              {localize("/shop/")}
              {shop.slug}
            </p>
          </div>
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
          <MapPin
            aria-hidden="true"
            className="size-3.5 shrink-0"
            style={{ color: palette.primary }}
          />
          {location}
        </p>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">
          {shop.description || localize("No shop story has been added yet.")}
        </p>

        <div className="mt-5 flex flex-1 flex-col justify-end gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-muted">
              {localize("Updated")} {localize.date(shop.updatedAt)}
            </span>
            {!isPublic ? (
              <Badge variant="outline">
                {localize("Private until approved")}
              </Badge>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href={`/seller/shops/${shop.id}/edit`} size="sm">
              <Pencil aria-hidden="true" className="size-3.5" />
              {localize("Edit shop")}
            </ButtonLink>
            <ButtonLink
              href={`/seller/shops/${shop.id}/preview`}
              variant="secondary"
              size="sm"
            >
              <Eye aria-hidden="true" className="size-3.5" />
              {localize("Preview")}
            </ButtonLink>
            {isPublic ? (
              <Link
                href={`/shop/${shop.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonStyles({ variant: "ghost", size: "sm" }),
                  "text-brand-700",
                )}
              >
                {localize("Public page")}
                <ArrowUpRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </article>
  );
}
