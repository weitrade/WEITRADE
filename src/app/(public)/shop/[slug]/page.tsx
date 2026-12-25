import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";

import { StorefrontView } from "@/components/storefront/storefront-view";
import { getPublicShopBySlug } from "@/lib/data/shops";
import {
  getPublicProducts,
  getShopBestSellers,
  getShopCategoryCounts,
} from "@/lib/data/public-products";
import { normalizePublicProductQuery } from "@/lib/products/public-query";
import { MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { startConversationAction } from "@/lib/messaging/actions";
import { getShopFollowSummary } from "@/lib/data/follows";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";

export const dynamic = "force-dynamic";

const getShop = cache(getPublicShopBySlug);

interface ShopPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export async function generateMetadata({
  params,
}: ShopPageProps): Promise<Metadata> {
  const { slug } = await params;
  const shop = await getShop(slug);

  if (!shop) {
    return {
      title: "Shop not found",
      robots: { index: false, follow: false },
    };
  }

  const description =
    shop.description?.slice(0, 160) ||
    `Visit ${shop.name} on Weitrade, an international marketplace.`;

  return {
    title: shop.name,
    description,
    openGraph: {
      title: shop.name,
      description,
    },
  };
}

export default async function ShopPage({
  params,
  searchParams,
}: ShopPageProps) {
  const localize = translator(await getLocale());

  const { slug } = await params;
  const paramsResolved = await searchParams;
  const shop = await getShop(slug);

  if (!shop) notFound();

  const normalized = normalizePublicProductQuery({
    query: typeof paramsResolved.q === "string" ? paramsResolved.q : undefined,
    category:
      typeof paramsResolved.category === "string"
        ? paramsResolved.category
        : undefined,
    sort:
      typeof paramsResolved.sort === "string" ? paramsResolved.sort : undefined,
    page:
      typeof paramsResolved.page === "string" ? paramsResolved.page : undefined,
  });

  const [result, categories] = await Promise.all([
    getPublicProducts({
      shopId: shop.id,
      query: normalized.query,
      category: normalized.category,
      sort: normalized.sort,
      page: normalized.page,
      pageSize: normalized.pageSize,
    }),
    getShopCategoryCounts(shop.id),
  ]);

  const totalPages = Math.max(1, Math.ceil(result.total / result.pageSize));
  const isDefaultView =
    !normalized.query &&
    !normalized.category &&
    normalized.sort === "newest" &&
    normalized.page === 1;
  const bestSellers = isDefaultView
    ? await getShopBestSellers(shop.id, 3)
    : [];
  const newArrivals =
    isDefaultView && result.total > 3 ? result.data.slice(0, 3) : [];

  const followSummary = await getShopFollowSummary(shop.id);

  // Record a real shop visit (server-side, best-effort; never blocks render).
  try {
    const supabase = await createClient();
    await supabase.rpc("record_shop_visit", { p_shop_id: shop.id });
  } catch (error) {
    console.error("Unable to record shop visit.", error);
  }

  const { userId } = await auth();

  return (
    <div className="space-y-8">
      <StorefrontView
        shop={shop}
        mode="public"
        products={result.data}
        productQuery={normalized.query}
        productCategory={normalized.category}
        productSort={normalized.sort}
        productPage={Math.min(normalized.page, totalPages)}
        productPageSize={result.pageSize}
        productTotalPages={totalPages}
        signedIn={Boolean(userId)}
        totalProducts={result.total}
        categories={categories}
        newArrivals={newArrivals}
        bestSellers={bestSellers}
        shopFollowers={followSummary.followerCount}
        followingShop={followSummary.followedByMe}
        sellerFollow={
          followSummary.seller
            ? {
                id: followSummary.seller.id,
                name: followSummary.seller.name,
                followers: followSummary.sellerFollowerCount,
                following: followSummary.sellerFollowedByMe,
              }
            : null
        }
      />

      {userId ? (
        <section className="container-page pb-4">
          <div className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-7">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                <MessageSquare aria-hidden="true" className="size-[1.125rem]" />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  {localize("Contact this seller")}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {localize(
                    "Ask about a product, delivery or pickup before you order.",
                  )}
                </p>
              </div>
            </div>
            <form action={startConversationAction} className="mt-4 space-y-3">
              <input type="hidden" name="shopId" value={shop.id} />
              <label htmlFor="contact-subject" className="sr-only">
                {localize("Subject")}
              </label>
              <Input
                id="contact-subject"
                name="subject"
                type="text"
                placeholder={localize("Subject (optional)")}
                maxLength={160}
              />
              <label htmlFor="contact-body" className="sr-only">
                {localize("Message")}
              </label>
              <Textarea
                id="contact-body"
                name="body"
                required
                maxLength={2000}
                placeholder={localize("Write your message…")}
                rows={4}
              />
              <Button type="submit">{localize("Send message")}</Button>
            </form>
          </div>
        </section>
      ) : null}
    </div>
  );
}
