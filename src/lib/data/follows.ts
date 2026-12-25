import { auth } from "@clerk/nextjs/server";
import "server-only";

import { unstable_rethrow } from "next/navigation";

import { createClient } from "@/lib/supabase/server";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import type { PublicShopCard } from "@/types/domain";
import { PUBLIC_SHOP_STATUSES } from "@/types/domain";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ShopFollowSummary {
  shopId: string;
  followerCount: number;
  followedByMe: boolean;
  seller: { id: string; name: string } | null;
  sellerFollowerCount: number;
  sellerFollowedByMe: boolean;
}

export interface FollowedShop {
  shopId: string;
  name: string;
  slug: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  category: string | null;
  city: string | null;
  district: string | null;
  country: string;
  currency: string;
  followedAt: string;
  newProductCount: number;
}

export interface FollowedSeller {
  sellerId: string;
  businessName: string;
  followedAt: string;
  shops: PublicShopCard[];
}

export async function getShopFollowSummary(
  shopId: string,
): Promise<ShopFollowSummary> {
  const empty: ShopFollowSummary = {
    shopId,
    followerCount: 0,
    followedByMe: false,
    seller: null,
    sellerFollowerCount: 0,
    sellerFollowedByMe: false,
  };
  if (!getPublicSupabaseConfig() || !UUID_PATTERN.test(shopId)) return empty;

  try {
    const supabase = await createClient();
    const { userId } = await auth();

    const [{ data: countData }, { data: sellerData }] = await Promise.all([
      supabase.rpc("public_shop_follow_count", { p_shop_id: shopId }),
      supabase.rpc("public_shop_seller", { p_shop_id: shopId }),
    ]);

    const sellerRow = Array.isArray(sellerData) ? sellerData[0] : null;
    const seller = sellerRow
      ? { id: sellerRow.seller_id as string, name: sellerRow.business_name as string }
      : null;

    let followedByMe = false;
    let sellerFollowedByMe = false;
    if (userId) {
      const { data: ownFollow } = await supabase
        .from("shop_follows")
        .select("id")
        .eq("shop_id", shopId)
        .maybeSingle();
      followedByMe = Boolean(ownFollow);

      if (seller) {
        const { data: ownSellerFollow } = await supabase
          .from("seller_follows")
          .select("id")
          .eq("seller_id", seller.id)
          .maybeSingle();
        sellerFollowedByMe = Boolean(ownSellerFollow);
      }
    }

    let sellerFollowerCount = 0;
    if (seller) {
      const { data: sellerCount } = await supabase.rpc(
        "public_seller_follow_count",
        { p_seller_id: seller.id },
      );
      sellerFollowerCount = Number(sellerCount ?? 0);
    }

    return {
      shopId,
      followerCount: Number(countData ?? 0),
      followedByMe,
      seller,
      sellerFollowerCount,
      sellerFollowedByMe,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load shop follow summary.", error);
    return empty;
  }
}

export async function getFollowedShops(): Promise<{
  data: FollowedShop[];
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) return { data: [], error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    const { userId } = await auth();
    if (!userId) return { data: [], error: null };

    const { data: follows, error } = await supabase
      .from("shop_follows")
      .select("shop_id, created_at")
      .order("created_at", { ascending: false });

    if (error || !follows) {
      return { data: [], error: error?.message ?? "Could not load followed shops." };
    }

    const shopIds = follows.map((row) => row.shop_id as string);
    if (shopIds.length === 0) return { data: [], error: null };

    const { data: shops } = await supabase
      .from("shops")
      .select("id, name, slug, description, logo_url, cover_image_url, category, city, district, country, currency, status")
      .in("id", shopIds)
      .in("status", [...PUBLIC_SHOP_STATUSES]);

    const shopById = new Map(
      (shops ?? []).map((row) => [row.id as string, row]),
    );

    const { data: products } = await supabase
      .from("products")
      .select("shop_id, published_at")
      .in("shop_id", shopIds)
      .eq("status", "published");

    const followedAtById = new Map(
      follows.map((row) => [row.shop_id as string, row.created_at as string]),
    );

    const newCounts = new Map<string, number>();
    for (const product of products ?? []) {
      const shopId = product.shop_id as string;
      const followedAt = followedAtById.get(shopId);
      if (followedAt && product.published_at && product.published_at > followedAt) {
        newCounts.set(shopId, (newCounts.get(shopId) ?? 0) + 1);
      }
    }

    const mapped: FollowedShop[] = [];
    for (const follow of follows) {
      const shopId = follow.shop_id as string;
      const row = shopById.get(shopId);
      if (!row) continue;
      mapped.push({
        shopId,
        name: row.name as string,
        slug: row.slug as string,
        description: (row.description as string | null) ?? null,
        logoUrl: (row.logo_url as string | null) ?? null,
        coverImageUrl: (row.cover_image_url as string | null) ?? null,
        category: (row.category as string | null) ?? null,
        city: (row.city as string | null) ?? null,
        district: (row.district as string | null) ?? null,
        country: row.country as string,
        currency: row.currency as string,
        followedAt: follow.created_at as string,
        newProductCount: newCounts.get(shopId) ?? 0,
      });
    }

    return { data: mapped, error: null };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load followed shops.", error);
    return { data: [], error: "Could not load followed shops." };
  }
}

export async function getFollowedSellers(): Promise<{
  data: FollowedSeller[];
  error: string | null;
}> {
  if (!getPublicSupabaseConfig()) return { data: [], error: "Marketplace services are not connected yet." };

  try {
    const supabase = await createClient();
    const { userId } = await auth();
    if (!userId) return { data: [], error: null };

    const { data: follows, error } = await supabase
      .from("seller_follows")
      .select("seller_id, created_at")
      .order("created_at", { ascending: false });

    if (error || !follows) {
      return { data: [], error: error?.message ?? "Could not load followed sellers." };
    }

    const sellerIds = follows.map((row) => row.seller_id as string);
    if (sellerIds.length === 0) return { data: [], error: null };

    const summaries = await Promise.all(
      follows.map(async (follow) => {
        const sellerId = follow.seller_id as string;
        const { data: sellerData } = await supabase.rpc("public_seller_summary", {
          p_seller_id: sellerId,
        });
        const sellerRow = Array.isArray(sellerData) ? sellerData[0] : null;
        const businessName = sellerRow ? (sellerRow.business_name as string) : "Seller";

        const { data: shops } = await supabase
          .from("shops")
          .select("id, name, slug, description, logo_url, cover_image_url, category, brand_color, city, district, country, currency, status, updated_at")
          .eq("owner_id", sellerId)
          .in("status", [...PUBLIC_SHOP_STATUSES]);

        const publicShops: PublicShopCard[] = (shops ?? []).map((row) => ({
          id: row.id as string,
          name: row.name as string,
          slug: row.slug as string,
          description: (row.description as string | null) ?? null,
          logoUrl: (row.logo_url as string | null) ?? null,
          coverImageUrl: (row.cover_image_url as string | null) ?? null,
          category: (row.category as string | null) ?? null,
          brandColor: row.brand_color as PublicShopCard["brandColor"],
          city: (row.city as string | null) ?? null,
          district: (row.district as string | null) ?? null,
          country: row.country as string,
          currency: row.currency as string,
          status: row.status as PublicShopCard["status"],
          updatedAt: row.updated_at as string,
        }));

        return {
          sellerId,
          businessName,
          followedAt: follow.created_at as string,
          shops: publicShops,
        };
      }),
    );

    return { data: summaries, error: null };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load followed sellers.", error);
    return { data: [], error: "Could not load followed sellers." };
  }
}

export async function getShopFollowerCounts(
  shopIds: string[],
): Promise<Map<string, number>> {
  const counts = new Map<string, number>();
  if (!getPublicSupabaseConfig() || shopIds.length === 0) return counts;

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("shop_follows")
      .select("shop_id")
      .in("shop_id", shopIds);

    for (const row of data ?? []) {
      const id = row.shop_id as string;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return counts;
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to load shop follower counts.", error);
    return counts;
  }
}

export async function getSellerFollowCount(sellerId: string): Promise<number> {
  if (!getPublicSupabaseConfig()) return 0;
  try {
    const supabase = await createClient();
    const { data } = await supabase.rpc("public_seller_follow_count", {
      p_seller_id: sellerId,
    });
    return Number(data ?? 0);
  } catch {
    return 0;
  }
}