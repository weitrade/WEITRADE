"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Trash2 } from "lucide-react";
import { useFormStatus } from "react-dom";
import {
  clearCartAction,
  removeCartItemAction,
  updateCartItemAction,
} from "@/lib/cart/actions";
import type { CartItemView } from "@/lib/data/cart";
import { Button } from "@/components/ui/button";

function Submit({ label, remove }: { label: string; remove?: string }) {
  const localize = translator(useLocale());

  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={remove ? "ghost" : "secondary"}
      size="sm"
      disabled={pending}
      aria-label={remove ? "Remove " + remove : undefined}
      className="min-h-11 px-3"
    >
      {remove && <Trash2 aria-hidden="true" size={16} />}
      {pending ? localize("Saving…") : localize(label)}
    </Button>
  );
}

export function CartControls({ item }: { item: CartItemView }) {
  const localize = translator(useLocale());

  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
      {item.stockQuantity > 0 && (
        <form
          action={updateCartItemAction}
          className="flex flex-wrap items-center gap-2"
        >
          <input type="hidden" name="productId" value={item.productId} />
          <input
            type="number"
            name="quantity"
            aria-label={localize("Quantity for") + " " + item.name}
            required
            min={1}
            max={Math.min(item.stockQuantity, 1000)}
            defaultValue={item.quantity}
            className="h-11 w-20 rounded-xl border border-line-strong px-2"
          />
          <Submit label={localize("Update")} />
        </form>
      )}
      <form action={removeCartItemAction}>
        <input type="hidden" name="productId" value={item.productId} />
        <Submit label={localize("Remove")} remove={item.name} />
      </form>
    </div>
  );
}

export function ClearCart() {
  const localize = translator(useLocale());

  return (
    <details className="mt-3 text-center text-sm">
      <summary className="cursor-pointer py-3 font-semibold text-muted">
        {localize("Clear cart")}
      </summary>
      <form action={clearCartAction}>
        <p className="mb-2">{localize("Remove all items from your cart?")}</p>
        <Submit label={localize("Yes, clear cart")} />
      </form>
    </details>
  );
}
