import { getSignedProductImages } from "@/lib/products/signed-urls";
import { createClient } from "@/lib/supabase/server";

export interface FavouriteProductView {
  productId: string;
  name: string;
  currency: string;
  priceRwf: number;
  shopName: string;
  shopSlug: string;
  imageUrl: string | null;
  createdAt: string;
}

export async function getCustomerFavourites(): Promise<{
  data: FavouriteProductView[];
  error: string | null;
}> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("product_favourites")
      .select(
        "product_id, created_at, products(id, name, currency, price_rwf, status, shops(name, slug, status))",
      )
      .order("created_at", { ascending: false });

    if (error || !data)
      return {
        data: [],
        error: error?.message ?? "Could not load favourites.",
      };

    const mapped: FavouriteProductView[] = [];
    for (const row of data as Array<Record<string, unknown>>) {
      const product = row.products as Record<string, unknown> | null;
      if (!product || product.status !== "published") continue;
      const shop = product.shops as Record<string, unknown> | null;
      if (!shop || (shop.status !== "approved" && shop.status !== "active"))
        continue;
      mapped.push({
        productId: product.id as string,
        name: product.name as string,
        currency: product.currency as string,
        priceRwf: product.price_rwf as number,
        shopName: (shop.name as string) ?? "Shop",
        shopSlug: (shop.slug as string) ?? "",
        imageUrl: null,
        createdAt: row.created_at as string,
      });
    }
    const images = await getSignedProductImages(
      mapped.map((item) => item.productId),
    );
    for (const item of mapped)
      item.imageUrl = images[item.productId]?.[0]?.signedUrl ?? null;
    return { data: mapped, error: null };
  } catch {
    return { data: [], error: "Could not load favourites." };
  }
}

export async function isProductFavourited(productId: string): Promise<boolean> {
  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("product_favourites")
      .select("id")
      .eq("product_id", productId)
      .maybeSingle();
    return Boolean(data);
  } catch {
    return false;
  }
}
