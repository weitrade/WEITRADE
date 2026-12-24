import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import {
  categoryToneStyles,
  type MarketplaceCategory,
} from "@/config/categories";
import { cn } from "@/lib/utils";

interface CategoryTileProps {
  category: MarketplaceCategory;
  className?: string;
  size?: "default" | "large";
}

export function CategoryTile({
  category,
  className,
  size = "default",
}: CategoryTileProps) {
  const localize = translator(useLocale());

  const Icon = category.icon;
  const tone = categoryToneStyles[category.tone];

  return (
    <Link
      href={`/search?category=${category.slug}`}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-card border border-line bg-surface shadow-soft transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-1 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        size === "large" ? "gap-4 p-5 sm:p-6" : "gap-3.5 p-4",
        tone.tileHover,
        className,
      )}
    >
      <span className="flex items-start justify-between gap-3">
        <span
          className={cn(
            "inline-flex size-11 items-center justify-center rounded-xl shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.45)] transition-transform duration-200 group-hover:scale-105",
            size === "large" && "size-13 rounded-2xl",
            tone.iconWrap,
          )}
        >
          <Icon
            aria-hidden="true"
            className={cn("size-5", size === "large" && "size-6")}
          />
        </span>
        <span className="inline-flex size-7 items-center justify-center rounded-full border border-line bg-surface text-muted transition-colors group-hover:border-brand-300 group-hover:bg-brand-50 group-hover:text-brand-700">
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </span>
      </span>

      <span className="block">
        <span
          className={cn(
            "block font-display font-bold leading-tight tracking-[-0.02em] text-ink",
            size === "large" ? "text-lg" : "text-[0.9375rem]",
          )}
        >
          {localize(category.name)}
        </span>
        <span
          className={cn(
            "mt-1 block leading-relaxed text-muted",
            size === "large" ? "text-sm" : "text-xs",
          )}
        >
          {localize(category.description)}
        </span>
      </span>
    </Link>
  );
}
