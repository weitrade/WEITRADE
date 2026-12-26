"use client";

import { signInPath } from "@/lib/auth/routes";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Heart } from "lucide-react";
import Link from "next/link";
import { useState, useTransition } from "react";

import { toggleFavouriteAction } from "@/lib/customer/favourites-actions";
import { cn } from "@/lib/utils";

interface FavouriteButtonProps {
  productId: string;
  /** Whether the visitor is signed in. Signed-out visitors get a sign-in link. */
  signedIn?: boolean;
  initialSaved?: boolean;
  /** Extra classes for positioning when used as an overlay on product cards. */
  className?: string;
  size?: "sm" | "md";
}

/**
 * Wishlist heart control. Optimistically reflects the saved state and calls the
 * existing server action. Signed-out visitors are sent to sign in instead.
 */
export function FavouriteButton({
  productId,
  signedIn = false,
  initialSaved = false,
  className,
  size = "md",
}: FavouriteButtonProps) {
  const localize = translator(useLocale());

  const [saved, setSaved] = useState(initialSaved);
  const [pending, startTransition] = useTransition();

  const sizeClass = size === "sm" ? "size-9" : "size-10";
  const iconClass = size === "sm" ? "size-4" : "size-[1.125rem]";

  const base = cn(
    "inline-flex items-center justify-center rounded-full border border-line bg-surface/95 text-ink-soft shadow-soft backdrop-blur transition-colors hover:border-accent-300 hover:bg-accent-50 hover:text-accent-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400",
    sizeClass,
    className,
  );

  if (!signedIn) {
    return (
      <Link
        href={signInPath(`/products/${productId}`)}
        aria-label={localize("Sign in to save to wishlist")}
        title={localize("Sign in to save to wishlist")}
        className={base}
      >
        <Heart aria-hidden="true" className={iconClass} />
      </Link>
    );
  }

  return (
    <button
      type="button"
      aria-label={
        saved ? localize("Remove from wishlist") : localize("Save to wishlist")
      }
      title={
        saved ? localize("Remove from wishlist") : localize("Save to wishlist")
      }
      aria-pressed={saved}
      disabled={pending}
      onClick={() => {
        const next = !saved;
        setSaved(next);
        const formData = new FormData();
        formData.set("productId", productId);
        startTransition(async () => {
          await toggleFavouriteAction(formData);
        });
      }}
      className={cn(
        base,
        saved && "border-danger-200 bg-danger-50 text-danger-600",
        pending && "opacity-70",
      )}
    >
      <Heart
        aria-hidden="true"
        className={cn(iconClass, saved && "fill-danger-500 text-danger-500")}
      />
    </button>
  );
}
