"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAuthContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function startConversationAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) {
    redirect("/login");
  }

  const shopId = String(formData.get("shopId") ?? "");
  const productId = String(formData.get("productId") ?? "");
  const subject = String(formData.get("subject") ?? "").trim().slice(0, 160);
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);

  if (!shopId || body.length < 1) return;

  const supabase = await createClient();
  const { data: conv, error } = await supabase
    .from("conversations")
    .insert({
      customer_id: auth.user.id,
      shop_id: shopId,
      product_id: productId || null,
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
  redirect(`/customer/messages/${(conv as { id: string }).id}`);
}

export async function sendMessageAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) return;

  const conversationId = String(formData.get("conversationId") ?? "");
  const body = String(formData.get("body") ?? "").trim().slice(0, 2000);
  if (!conversationId || body.length < 1) return;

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
}

export async function markConversationReadAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) return;
  const conversationId = String(formData.get("conversationId") ?? "");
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
}