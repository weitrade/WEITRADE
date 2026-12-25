import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { UsersRound } from "lucide-react";
import Link from "next/link";

import { SellerHeader } from "@/components/seller/workspace";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { getManagedShops } from "@/lib/data/shops";
import { getShopFollowerCounts, getSellerFollowCount } from "@/lib/data/follows";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Followers") };
}

export default async function SellerFollowersPage() {
  const localize = translator(await getLocale());

  const auth = await requireRole(["seller"], "/seller/followers");
  const shopsResult = await getManagedShops();
  const shops = shopsResult.data;
  const shopIds = shops.map((shop) => shop.id);
  const counts = await getShopFollowerCounts(shopIds);
  const sellerFollowers = await getSellerFollowCount(auth.user.id);

  const supabase = await createClient();
  const { data: latestRows } = await supabase
    .from("shop_follows")
    .select("shop_id, created_at")
    .in("shop_id", shopIds)
    .order("created_at", { ascending: false });
  const latestByShop = new Map<string, string>();
  for (const row of latestRows ?? []) {
    const id = row.shop_id as string;
    if (!latestByShop.has(id)) latestByShop.set(id, row.created_at as string);
  }

  const totalShopFollowers = shopIds.reduce(
    (sum, id) => sum + (counts.get(id) ?? 0),
    0,
  );

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Seller workspace")}
        title={localize("Followers")}
        description={localize(
          "Customers who follow your shops and your seller profile.",
        )}
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-card border border-line bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            {localize("Shop followers")}
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold">
            {totalShopFollowers}
          </p>
        </div>
        <div className="rounded-card border border-line bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            {localize("Seller followers")}
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold">
            {sellerFollowers}
          </p>
        </div>
        <div className="rounded-card border border-line bg-white p-5 shadow-soft">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            {localize("Total")}
          </p>
          <p className="mt-2 font-display text-3xl font-extrabold">
            {totalShopFollowers + sellerFollowers}
          </p>
        </div>
      </div>

      {shops.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title={localize("No shops yet")}
          description={localize("Create a shop to start building a following.")}
        />
      ) : (
        <div className="overflow-hidden rounded-panel border border-line bg-white shadow-soft">
          <ul className="divide-y divide-line">
            {shops.map((shop) => {
              const count = counts.get(shop.id) ?? 0;
              const latest = latestByShop.get(shop.id);
              return (
                <li
                  key={shop.id}
                  className="flex flex-wrap items-center justify-between gap-3 p-5"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/seller/shops/${shop.id}/edit`}
                      className="font-display text-lg font-bold hover:underline"
                    >
                      {shop.name}
                    </Link>
                    <p className="mt-1 text-sm text-muted">
                      {count === 1
                        ? localize("1 follower")
                        : localize.format("{0} followers", [count])}
                      {latest
                        ? " · " + localize.date(latest)
                        : ""}
                    </p>
                  </div>
                  <Link
                    href={`/shop/${shop.slug}`}
                    className="market-link"
                  >
                    {localize("View storefront")}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}