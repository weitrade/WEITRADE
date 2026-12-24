"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { T } from "@/components/preferences";
import { useActionState } from "react";
import { ShoppingBag } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { addToCartAction } from "@/lib/cart/actions";

export function PurchaseForm({ id, stock }: { id: string; stock: number }) {
  const localize = translator(useLocale());

  const [added, submit, pending] = useActionState(
    async (_previous: number, form: FormData) => {
      await addToCartAction(form);
      return Number(form.get("quantity"));
    },
    0,
  );

  return (
    <form action={submit} className="mt-5">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex w-20 flex-col gap-1 text-sm font-semibold">
          <T id="Quantity" />
          <input
            name="quantity"
            type="number"
            min={1}
            max={Math.min(1000, stock)}
            defaultValue={1}
            required
            className="h-12 rounded-xl border border-line-strong bg-white px-3 text-base"
          />
        </label>
        <input type="hidden" name="productId" value={id} />
        <Button
          type="submit"
          disabled={pending}
          size="lg"
          className="flex-1 basis-36 bg-clay px-3 hover:bg-clay-dark"
        >
          <ShoppingBag size={18} aria-hidden="true" />{" "}
          {pending ? "…" : <T id="Add to cart" />}
        </Button>
      </div>
      <div role="status" className="text-sm">
        {added > 0 && !pending && (
          <p className="mt-2">
            {added} {localize("added to cart.")}{" "}
            <Link href="/cart" className="market-link">
              <T id="View cart" />
            </Link>
          </p>
        )}
      </div>
    </form>
  );
}
