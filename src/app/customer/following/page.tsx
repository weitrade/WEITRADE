import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { Heart, UserRound } from "lucide-react";
import Link from "next/link";

import { requireUser } from "@/lib/auth/guards";
import { getFollowedShops, getFollowedSellers } from "@/lib/data/follows";
import { toggleSellerFollowAction, toggleShopFollowAction } from "@/lib/follows/actions";
import { AccountPage } from "@/components/shared/customer-ui";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Following") };
}

export default async function CustomerFollowingPage() {
  const localize = translator(await getLocale());

  await requireUser("/customer/following");
  const [shopsResult, sellersResult] = await Promise.all([
    getFollowedShops(),
    getFollowedSellers(),
  ]);

  const hasAny =
    shopsResult.data.length > 0 || sellersResult.data.length > 0;

  return (
    <AccountPage
      title={localize("Following")}
      description={localize("Shops and sellers you follow")}
    >
      {!hasAny ? (
        <EmptyState
          icon={Heart}
          title={localize("You are not following anyone yet")}
          description={localize(
            "Follow a shop or seller from its storefront to see updates here.",
          )}
        />
      ) : null}

      {shopsResult.data.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">
            {localize("Followed shops")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shopsResult.data.map((shop) => (
              <article
                key={shop.shopId}
                className="overflow-hidden rounded-panel border border-line bg-white shadow-soft"
              >
                <Link href={`/shop/${shop.slug}`} className="block">
                  <div className="aspect-[16/9] overflow-hidden bg-brand-50">
                    {shop.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={shop.coverImageUrl}
                        alt={shop.name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="p-4">
                    <h3 className="font-display text-lg font-bold">{shop.name}</h3>
                    <p className="mt-1 text-sm text-muted">
                      {shop.city || shop.country}
                    </p>
                    {shop.newProductCount > 0 ? (
                      <p className="mt-2 text-xs font-semibold text-brand-700">
                        {localize.format("{0} new products", [shop.newProductCount])}
                      </p>
                    ) : null}
                  </div>
                </Link>
                <div className="border-t border-line p-4">
                  <form action={toggleShopFollowAction}>
                    <input type="hidden" name="shopId" value={shop.shopId} />
                    <input type="hidden" name="slug" value={shop.slug} />
                    <input type="hidden" name="nextPath" value="/customer/following" />
                    <Button type="submit" variant="secondary" size="sm">
                      {localize("Unfollow")}
                    </Button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {sellersResult.data.length > 0 ? (
        <section className="space-y-3">
          <h2 className="font-display text-xl font-bold">
            {localize("Followed sellers")}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {sellersResult.data.map((seller) => (
              <article
                key={seller.sellerId}
                className="rounded-panel border border-line bg-white p-5 shadow-soft"
              >
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-full bg-brand-50 text-brand-700">
                    <UserRound size={20} />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold">
                      {seller.businessName}
                    </h3>
                    <p className="text-xs text-muted">
                      {seller.shops.length === 1
                        ? localize("1 shop")
                        : localize.format("{0} shops", [seller.shops.length])}
                    </p>
                  </div>
                </div>
                {seller.shops.length > 0 ? (
                  <ul className="mt-3 space-y-1 text-sm">
                    {seller.shops.map((shop) => (
                      <li key={shop.id}>
                        <Link href={`/shop/${shop.slug}`} className="market-link">
                          {shop.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="mt-4">
                  <form action={toggleSellerFollowAction}>
                    <input type="hidden" name="sellerId" value={seller.sellerId} />
                    <input type="hidden" name="nextPath" value="/customer/following" />
                    <Button type="submit" variant="secondary" size="sm">
                      {localize("Unfollow")}
                    </Button>
                  </form>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {shopsResult.error || sellersResult.error ? (
        <p className="text-sm text-danger-700">
          {localize(shopsResult.error || sellersResult.error)}
        </p>
      ) : null}
    </AccountPage>
  );
}