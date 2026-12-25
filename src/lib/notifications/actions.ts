"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getAuthContext } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function markNotificationReadAction(formData: FormData) {
  const auth = await getAuthContext();
  if (!auth) return;

  const id = z.string().uuid().safeParse(formData.get("id")).data;
  if (!id) return;

  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("id", id);

  revalidatePath("/customer/notifications");
  revalidatePath("/seller/notifications");
}

export async function markAllNotificationsReadAction() {
  const auth = await getAuthContext();
  if (!auth) return;

  const supabase = await createClient();
  await supabase
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .is("read_at", null);

  revalidatePath("/customer/notifications");
  revalidatePath("/seller/notifications");
}