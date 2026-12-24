import type { ShippingShop } from "@/lib/shipping";
import { getSignedProductImages } from "@/lib/products/signed-urls";
import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";

export interface CartItemView {
  id: string;
  productId: string;
  name: string;
  currency: string;
  priceRwf: number;
  quantity: number;
  stockQuantity: number;
  lineTotalRwf: number;
  imageUrl: string | null;
  shipping: Pick<
    ShippingShop,
    "domestic_fee" | "international_fee" | "country" | "international_enabled"
  >;
  shopId: string;
  shopName: string;
}

export interface CartView {
  items: CartItemView[];
  subtotalRwf: number;
  itemCount: number;
}

export async function getCart(): Promise<{
  data: CartView;
  error: string | null;
}> {
  const supabase = await createClient();
  const { userId } = await auth();
  if (!userId) {
    return { data: { items: [], subtotalRwf: 0, itemCount: 0 }, error: null };
  }

  const { data: cart, error: lookupError } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();

  if (lookupError)
    return {
      data: { items: [], subtotalRwf: 0, itemCount: 0 },
      error: "Cart unavailable",
    };
  if (!cart) {
    return { data: { items: [], subtotalRwf: 0, itemCount: 0 }, error: null };
  }

  const { data: rows, error } = await supabase
    .from("cart_items")
    .select(
      "id, product_id, quantity, product:products(id, name, currency, price_rwf, stock_quantity, shop_id, shop:shops(id, name,country,domestic_fee,international_fee,international_enabled))",
    )
    .eq("cart_id", cart.id);

  if (error) {
    return {
      data: { items: [], subtotalRwf: 0, itemCount: 0 },
      error: error.message,
    };
  }

  const images = rows?.length
    ? await getSignedProductImages(rows.map((row) => row.product_id))
    : {};
  const items: CartItemView[] = (rows ?? []).map((row) => {
    const r = row as Record<string, unknown>;
    const product = r.product as Record<string, unknown> | null;
    const shop = (product?.shop as Record<string, unknown> | null) ?? null;
    const productId = r.product_id as string;
    const price = (product?.price_rwf as number | null) ?? 0;
    const qty = (r.quantity as number | null) ?? 0;
    return {
      id: r.id as string,
      productId,
      name: (product?.name as string | null) ?? "Unavailable item",
      currency: (product?.currency as string) ?? "RWF",
      priceRwf: price,
      quantity: qty,
      stockQuantity: (product?.stock_quantity as number | null) ?? 0,
      lineTotalRwf: price * qty,
      imageUrl: images[productId]?.[0]?.signedUrl ?? null,
      shipping: {
        country: shop?.country as string,
        domestic_fee: (shop?.domestic_fee as number) ?? null,
        international_fee: (shop?.international_fee as number) ?? null,
        international_enabled: shop?.international_enabled !== false,
      },
      shopId:
        (product?.shop_id as string | null) ??
        (shop?.id as string | null) ??
        "",
      shopName: (shop?.name as string | null) ?? "Shop",
    };
  });

  const subtotalRwf = items.reduce(
    (sum, i) => sum + (i.currency === "RWF" ? i.lineTotalRwf : 0),
    0,
  );
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  return { data: { items, subtotalRwf, itemCount }, error: null };
}
