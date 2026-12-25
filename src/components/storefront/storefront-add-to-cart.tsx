"use client";

import { Check, LoaderCircle, ShoppingBag } from "lucide-react";
import { useLocale } from "next-intl";
import { useActionState } from "react";

import { translator } from "@/i18n/translate";
import { addToCartAction } from "@/lib/cart/actions";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface StorefrontAddToCartProps {
  productId: string;
  stock: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}

/**
 * Adds one unit through the existing cart server action. Signed-out visitors
 * are redirected to sign in by that action; failures redirect to the product
 * page with the existing error notice.
 */
export function StorefrontAddToCart({
  productId,
  stock,
  size = "sm",
  className,
}: StorefrontAddToCartProps) {
  const localize = translator(useLocale());
  const [added, submit, pending] = useActionState(
    async (_previous: boolean, form: FormData) => {
      await addToCartAction(form);
      return true;
    },
    false,
  );
  const outOfStock = stock <= 0;

  return (
    <form action={submit} className={cn("min-w-0", className)}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="quantity" value={1} />
      <Button
        type="submit"
        variant="primary"
        size={size}
        disabled={pending || outOfStock}
        className="w-full justify-center px-3 text-xs hover:brightness-110 sm:text-[0.8125rem]"
        style={{ backgroundColor: "var(--shop-primary)" }}
      >
        {pending ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
        ) : added ? (
          <Check aria-hidden="true" className="size-4" />
        ) : (
          <ShoppingBag aria-hidden="true" className="size-4" />
        )}
        {outOfStock
          ? localize("Out of stock")
          : pending
            ? localize("Adding…")
            : added
              ? localize("Added to cart")
              : localize("Add to cart")}
      </Button>
      <span role="status" className="sr-only">
        {added && !pending ? localize("Added to cart.") : ""}
      </span>
    </form>
  );
}
