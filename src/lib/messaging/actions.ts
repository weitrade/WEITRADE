"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getAuthContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

const shopIdSchema = z.string().uuid();
const conversationIdSchema = z.string().uuid();
const bodySchema = z.string().trim().min(1).max(2000);
const subjectSchema = z.string().trim().max(160);

export async function startConversationAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }

  const shopId = shopIdSchema.safeParse(formData.get("shopId")).data;
  const productId = z.string().uuid().safeParse(formData.get("productId")).data;
  const subject = subjectSchema.safeParse(formData.get("subject") ?? "").data;
  const body = bodySchema.safeParse(formData.get("body")).data;

  if (!shopId || !body) return;

  const supabase = await createClient();
  const { data: shop } = await supabase
    .from("shops")
    .select("id, status, owner_id")
    .eq("id", shopId)
    .maybeSingle();

  if (!shop || !["approved", "active"].includes(String(shop.status))) return;
  if (shop.owner_id === auth.user.id) return;

  const { data: conv, error } = await supabase
    .from("conversations")
    .insert({
      customer_id: auth.user.id,
      shop_id: shopId,
      product_id: productId ?? null,
      subject: subject || null,
    })
    .select("id")
    .single();

  if (error || !conv) return;

  await supabase.from("conversation_messages").insert({
    conversation_id: (conv as { id: string }).id,
    sender_id: auth.user.id,
    body,
  });

  revalidatePath("/customer/messages");
  revalidatePath("/seller/messages");
  revalidatePath("/customer/notifications");
  revalidatePath("/seller/notifications");
  redirect(`/customer/messages/${(conv as { id: string }).id}`);
}

export async function sendMessageAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) return;

  const conversationId = conversationIdSchema.safeParse(
    formData.get("conversationId"),
  ).data;
  const body = bodySchema.safeParse(formData.get("body")).data;
  if (!conversationId || !body) return;

  const supabase = await createClient();
  await supabase.from("conversation_messages").insert({
    conversation_id: conversationId,
    sender_id: auth.user.id,
    body,
  });

  await supabase
    .from("conversations")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", conversationId);

  revalidatePath(`/customer/messages/${conversationId}`);
  revalidatePath(`/seller/messages/${conversationId}`);
  revalidatePath("/customer/messages");
  revalidatePath("/seller/messages");
  revalidatePath("/customer/notifications");
  revalidatePath("/seller/notifications");
}

export async function markConversationReadAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) return;
  const conversationId = conversationIdSchema.safeParse(
    formData.get("conversationId"),
  ).data;
  if (!conversationId) return;

  const supabase = await createClient();
  await supabase
    .from("conversation_messages")
    .update({ read_at: new Date().toISOString() })
    .eq("conversation_id", conversationId)
    .neq("sender_id", auth.user.id)
    .is("read_at", null);

  revalidatePath(`/customer/messages/${conversationId}`);
  revalidatePath(`/seller/messages/${conversationId}`);
  revalidatePath("/customer/messages");
  revalidatePath("/seller/messages");
  revalidatePath("/customer/notifications");
  revalidatePath("/seller/notifications");
}