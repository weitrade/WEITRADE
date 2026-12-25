"use client";

import { Check, Share2 } from "lucide-react";
import { useLocale } from "next-intl";
import { useState } from "react";

import { translator } from "@/i18n/translate";
import { cn } from "@/lib/utils";

interface StorefrontShareButtonProps {
  shopName: string;
  /** White overlay style for use on top of the cover image. */
  onCover?: boolean;
  className?: string;
}

/**
 * Share the current storefront URL with the native share sheet when the
 * browser supports it, otherwise copy the link. No follow state is stored
 * because the database has no shop-follow feature.
 */
export function StorefrontShareButton({
  shopName,
  onCover = false,
  className,
}: StorefrontShareButtonProps) {
  const localize = translator(useLocale());
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    const url = window.location.href;
    try {
      if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
        await navigator.share({ title: shopName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch (error) {
      // Closing the native share sheet throws AbortError; ignore it.
      if (error instanceof DOMException && error.name === "AbortError") return;
      console.error("Unable to share this shop.", error);
    }
  }

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={localize("Share this shop")}
      className={cn(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold shadow-sm backdrop-blur transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2",
        onCover
          ? "border border-white/50 bg-white/95 text-[#063B80] hover:bg-white focus-visible:ring-white"
          : "border border-line bg-surface text-ink hover:bg-[#F3F7FC] focus-visible:ring-[#2D83E8]",
        className,
      )}
    >
      {copied ? (
        <Check aria-hidden="true" className="size-4" />
      ) : (
        <Share2 aria-hidden="true" className="size-4" />
      )}
      <span>{copied ? localize("Link copied") : localize("Share")}</span>
    </button>
  );
}
