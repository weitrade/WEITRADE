"use server";

import { signInPath } from "@/lib/auth/routes";
import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const qtySchema = z.coerce.number().int().min(0).max(1000);

export async function addToCartAction(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const quantity = qtySchema.parse(formData.get("quantity") ?? 1);
  if (!productId || quantity < 1) return;

  const supabase = await createClient();
  const { userId } = await auth();
  if (!userId) {
    redirect(signInPath(`/products/${productId}`));
  }
  const { error } = await supabase.rpc("add_to_cart", {
    p_product_id: productId,
    p_quantity: quantity,
  });
  if (error) {
    redirect(`/products/${productId}?error=cart`);
  }
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

export async function updateCartItemAction(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const quantity = qtySchema.parse(formData.get("quantity") ?? 0);

  const supabase = await createClient();
  const { error } = await supabase.rpc("update_cart_item", {
    p_product_id: productId,
    p_quantity: quantity,
  });
  if (error) redirect("/cart?error=update");
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

export async function removeCartItemAction(formData: FormData) {
  const productId = String(formData.get("productId") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_cart_item", { p_product_id: productId });
  if (error) redirect("/cart?error=remove");
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

export async function clearCartAction() {
  const supabase = await createClient();
  const { error } = await supabase.rpc("clear_cart");
  if (error) redirect("/cart?error=clear");
  revalidatePath("/cart");
  revalidatePath("/checkout");
}
