import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import type { Metadata } from "next";
import { Heart, ShoppingBag } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { getCustomerFavourites } from "@/lib/data/favourites";
import { removeFavouriteAction } from "@/lib/customer/favourites-actions";
import { AccountPage, AccountState } from "@/components/shared/customer-ui";
import { ProductPhoto } from "@/components/storefront/product-media";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Wishlist") };
}

export default async function CustomerWishlistPage() {
  const localize = translator(await getLocale());

  await requireUser("/customer/wishlist");
  const { data, error } = await getCustomerFavourites();

  return (
    <AccountPage
      title={localize("Wishlist")}
      description={!error && data.length + " saved"}
      action={
        <ButtonLink href="/products">
          <ShoppingBag size={17} /> <Translation id="Browse products" />
        </ButtonLink>
      }
    >
      <AccountState
        error={localize(error)}
        empty={
          !data.length
            ? localize("Tap the heart on a product to save it here")
            : undefined
        }
      >
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {data.map((item) => (
            <article
              key={item.productId}
              className="relative overflow-hidden rounded-panel border border-line bg-white shadow-soft"
            >
              <Link
                className="group block"
                href={"/products/" + item.productId}
              >
                <div className="relative aspect-[5/4] overflow-hidden">
                  <ProductPhoto url={item.imageUrl} alt={item.name} />
                </div>
                <h2 className="px-5 pt-4 font-display text-lg font-bold group-hover:underline">
                  {item.name}
                </h2>
              </Link>
              <div className="flex flex-wrap items-center justify-between gap-2 px-5 pb-4">
                <Link href={"/shop/" + item.shopSlug} className="market-link">
                  {item.shopName}
                </Link>
                <strong>{money(item.priceRwf, item.currency)}</strong>
              </div>
              <form
                action={removeFavouriteAction}
                className="absolute right-3 top-3"
              >
                <input type="hidden" name="productId" value={item.productId} />
                <button
                  className="grid size-11 place-items-center rounded-full bg-white text-danger-700 shadow-soft"
                  aria-label={"Remove " + item.name + " from wishlist"}
                  title={localize("Remove from wishlist")}
                >
                  <Heart size={19} fill="currentColor" />
                </button>
              </form>
            </article>
          ))}
        </div>
      </AccountState>
    </AccountPage>
  );
}
