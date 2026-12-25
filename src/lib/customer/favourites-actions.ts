"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";

import { getAuthContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function toggleFavouriteAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) return;

  const productId = z.uuid().safeParse(formData.get("productId")).data;
  if (!productId) return;

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("product_favourites")
    .select("id")
    .eq("user_id", auth.user.id)
    .eq("product_id", productId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("product_favourites")
      .delete()
      .eq("user_id", auth.user.id)
      .eq("product_id", productId);
  } else {
    await supabase
      .from("product_favourites")
      .insert({ user_id: auth.user.id, product_id: productId });
  }

  revalidatePath("/customer/wishlist");
  revalidatePath(`/products/${productId}`);
}

export async function removeFavouriteAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) return;
  const productId = z.uuid().safeParse(formData.get("productId")).data;
  if (!productId) return;
  const supabase = await createClient();
  await supabase
    .from("product_favourites")
    .delete()
    .eq("user_id", auth.user.id)
    .eq("product_id", productId);
  revalidatePath("/customer/wishlist");
}
