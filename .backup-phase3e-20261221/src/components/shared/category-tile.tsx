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

export function CategoryTile({ category, className, size = "default" }: CategoryTileProps) {
  const Icon = category.icon;
  const tone = categoryToneStyles[category.tone];

  return (
    <Link
      href={`/search?category=${category.slug}`}
      className={cn(
        "group relative flex flex-col rounded-2xl border border-line bg-surface p-4 shadow-[0_1px_2px_rgb(21_36_30_/_0.03)] transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        size === "large" ? "gap-3 p-5 sm:p-6" : "gap-4",
        tone.tileHover,
        className,
      )}
    >
      <span
        className={cn(
          "inline-flex size-11 items-center justify-center rounded-xl",
          size === "large" && "size-12 rounded-2xl",
          tone.iconWrap,
        )}
      >
        <Icon aria-hidden="true" className={cn("size-5", size === "large" && "size-5.5")} />
      </span>

      <span className="block">
        <span className="flex items-center justify-between gap-2">
          <span
            className={cn(
              "font-display font-bold leading-tight tracking-[-0.02em] text-ink",
              size === "large" ? "text-lg" : "text-[0.9375rem]",
            )}
          >
            {category.name}
          </span>
          <ArrowUpRight
            aria-hidden="true"
            className="size-4 shrink-0 text-muted/50 transition-[color,transform] duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-600"
          />
        </span>
        <span
          className={cn(
            "mt-1 block leading-relaxed text-muted",
            size === "large" ? "text-sm" : "text-xs",
          )}
        >
          {category.description}
        </span>
      </span>
    </Link>
  );
}
