"use server";

import { countries } from "../markets.ts";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

const checkoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  contactName: z.string().trim().min(2).max(120),
  contactEmail: z.string().trim().email().max(254),
  contactPhone: z.string().trim().max(40).optional().or(z.literal("")),
  deliveryCountry: z.string().refine((c) => countries.includes(c)),
  deliveryAddress: z.string().trim().min(5).max(500),
  deliveryNotes: z.string().trim().max(1000).optional().or(z.literal("")),
});

export async function checkoutAction(formData: FormData) {
  const parsed = checkoutSchema.safeParse({
    idempotencyKey: formData.get("idempotencyKey"),
    contactName: formData.get("contactName"),
    contactEmail: formData.get("contactEmail"),
    contactPhone: formData.get("contactPhone") ?? "",
    deliveryCountry: formData.get("deliveryCountry") ?? "RW",
    deliveryAddress: formData.get("deliveryAddress"),
    deliveryNotes: formData.get("deliveryNotes") ?? "",
  });

  if (
    !parsed.success ||
    (formData.has("deliveryCountry") &&
      parsed.data.deliveryAddress.length > 495)
  ) {
    return "Check your name, email and delivery address, then try again.";
  }

  let quotes;
  if (formData.has("quotes")) {
    try {
      quotes = z
        .record(
          z.string().uuid(),
          z.tuple([
            z.number().int().nonnegative(),
            z.number().int().nonnegative().nullable(),
          ]),
        )
        .parse(JSON.parse(String(formData.get("quotes"))));
    } catch {
      return "Refresh checkout to update shipping rates.";
    }
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc(
    quotes ? "checkout_quoted" : "checkout",
    {
      ...(quotes ? { p_quotes: quotes } : {}),
      p_idempotency_key: parsed.data.idempotencyKey,
      p_contact_name: parsed.data.contactName,
      p_contact_email: parsed.data.contactEmail,
      p_contact_phone: parsed.data.contactPhone || null,
      p_delivery_address: !formData.has("deliveryCountry")
        ? parsed.data.deliveryAddress
        : `[${parsed.data.deliveryCountry}] ${parsed.data.deliveryAddress}`,
      p_delivery_notes: parsed.data.deliveryNotes || null,
    },
  );

  if (
    error?.message === "Delivery quote changed" ||
    error?.message === "Destination unavailable"
  )
    return "Delivery options or prices changed. Refresh checkout to review the new totals.";
  if (error) {
    return "We couldn’t confirm your order. Check your orders and cart before trying again.";
  }

  const first = Array.isArray(data) ? data[0] : data;
  revalidatePath("/cart");
  revalidatePath("/checkout");
  revalidatePath("/customer/orders");
  if (quotes && first?.id)
    redirect("/customer/orders/confirmation/" + parsed.data.idempotencyKey);
  if (first?.id) {
    redirect(`/customer/orders/${first.id}`);
  }
  redirect("/customer/orders");
}

export async function cancelOrderAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_order", {
    p_order_id: orderId,
    p_reason: reason || null,
  });
  if (error) {
    redirect(
      `/customer/orders/${orderId}?error=${encodeURIComponent(error.message)}`,
    );
  }
  revalidatePath("/customer/orders");
  revalidatePath(`/customer/orders/${orderId}`);
  revalidatePath("/seller/orders");
}

export async function sellerUpdateOrderStatusAction(formData: FormData) {
  const orderId = String(formData.get("orderId") ?? "");
  const status = String(formData.get("status") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.rpc("seller_update_order_status", {
    p_order_id: orderId,
    p_status: status,
  });
  if (error) {
    redirect(
      `/seller/orders/${orderId}?error=${encodeURIComponent(error.message)}`,
    );
  }
  revalidatePath("/seller/orders");
  revalidatePath(`/seller/orders/${orderId}`);
  revalidatePath("/customer/orders");
  if (status === "delivered") {
    revalidatePath("/seller/commissions");
    revalidatePath("/admin/commissions");
    revalidatePath("/admin/reports");
  }
}
