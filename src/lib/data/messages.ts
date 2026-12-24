import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";

export async function getUnreadMessageCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { userId } = await auth();
    if (!userId) return 0;
    const { count } = await supabase
      .from("conversation_messages")
      .select("id", { count: "exact", head: true })
      .is("read_at", null)
      .neq("sender_id", userId);
    return count ?? 0;
  } catch {
    return 0;
  }
}

export interface ConversationSummary {
  id: string;
  shopId: string;
  shopName: string;
  subject: string | null;
  lastMessage: string | null;
  lastMessageAt: string;
  unreadCount: number;
}

export interface ConversationMessageView {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  isMine: boolean;
}

export interface ConversationDetail {
  id: string;
  customerId: string;
  shopId: string;
  shopName: string;
  subject: string | null;
  messages: ConversationMessageView[];
}

export async function getCustomerConversations(): Promise<{ data: ConversationSummary[]; error: string | null }> {
  try {
    const supabase = await createClient();
    const { userId } = await auth();
    if (!userId) return { data: [], error: null };

    const { data: convs, error } = await supabase
      .from("conversations")
      .select("id, shop_id, subject, updated_at, shops(name)")
      .eq("customer_id", userId)
      .order("updated_at", { ascending: false });

    if (error || !convs) return { data: [], error: error?.message ?? "Could not load conversations." };

    const summaries: ConversationSummary[] = [];
    for (const c of convs as Array<Record<string, unknown>>) {
      const shop = c.shops as { name: string | null } | null;
      const { data: msgs } = await supabase
        .from("conversation_messages")
        .select("body, created_at")
        .eq("conversation_id", c.id)
        .order("created_at", { ascending: false })
        .limit(1);
      const last = (msgs ?? [])[0] as { body: string; created_at: string } | undefined;
      const { count } = await supabase
        .from("conversation_messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", c.id)
        .is("read_at", null)
        .neq("sender_id", userId);
      summaries.push({
        id: c.id as string,
        shopId: c.shop_id as string,
        shopName: shop?.name ?? "Shop",
        subject: (c.subject as string | null) ?? null,
        lastMessage: last?.body ?? null,
        lastMessageAt: (last?.created_at as string) ?? (c.updated_at as string),
        unreadCount: count ?? 0,
      });
    }
    return { data: summaries, error: null };
  } catch {
    return { data: [], error: "Could not load conversations." };
  }
}

export async function getSellerConversations(): Promise<{ data: ConversationSummary[]; error: string | null }> {
  try {
    const supabase = await createClient();
    const { userId } = await auth();
    if (!userId) return { data: [], error: null };

    // shops managed by user
    const { data: shops } = await supabase.from("shops").select("id, name").returns<Array<{ id: string; name: string }>>();
    // RLS filters to managed shops
    const shopIds = (shops ?? []).map((s) => s.id);
    if (shopIds.length === 0) return { data: [], error: null };

    const { data: convs, error } = await supabase
      .from("conversations")
      .select("id, customer_id, shop_id, subject, updated_at, shops(name)")
      .in("shop_id", shopIds)
      .order("updated_at", { ascending: false });

    if (error || !convs) return { data: [], error: error?.message ?? "Could not load conversations." };

    const summaries: ConversationSummary[] = [];
    for (const c of convs as Array<Record<string, unknown>>) {
      const shop = c.shops as { name: string | null } | null;
      const { data: msgs } = await supabase
        .from("conversation_messages")
        .select("body, created_at")
        .eq("conversation_id", c.id)
        .order("created_at", { ascending: false })
        .limit(1);
      const last = (msgs ?? [])[0] as { body: string; created_at: string } | undefined;
      const { count } = await supabase
        .from("conversation_messages")
        .select("id", { count: "exact", head: true })
        .eq("conversation_id", c.id)
        .is("read_at", null)
        .neq("sender_id", userId);
      summaries.push({
        id: c.id as string,
        shopId: c.shop_id as string,
        shopName: shop?.name ?? "Shop",
        subject: (c.subject as string | null) ?? null,
        lastMessage: last?.body ?? null,
        lastMessageAt: (last?.created_at as string) ?? (c.updated_at as string),
        unreadCount: count ?? 0,
      });
    }
    return { data: summaries, error: null };
  } catch {
    return { data: [], error: "Could not load conversations." };
  }
}

export async function getConversationDetail(id: string): Promise<{ data: ConversationDetail | null; error: string | null }> {
  try {
    const supabase = await createClient();
    const { userId } = await auth();
    if (!userId) return { data: null, error: null };

    const { data: conv, error } = await supabase
      .from("conversations")
      .select("id, customer_id, shop_id, subject, shops(name)")
      .eq("id", id)
      .maybeSingle();

    if (error || !conv) return { data: null, error: error?.message ?? "Conversation not found." };

    const c = conv as Record<string, unknown>;
    const shop = c.shops as { name: string | null } | null;

    const { data: msgs, error: msgError } = await supabase
      .from("conversation_messages")
      .select("id, sender_id, body, created_at, read_at")
      .eq("conversation_id", id)
      .order("created_at", { ascending: true });

    if (msgError) return { data: null, error: msgError.message };

    const messages: ConversationMessageView[] = (msgs ?? []).map((m: Record<string, unknown>) => ({
      id: m.id as string,
      senderId: m.sender_id as string,
      body: m.body as string,
      createdAt: m.created_at as string,
      readAt: (m.read_at as string | null) ?? null,
      isMine: m.sender_id === userId,
    }));

    return {
      data: {
        id: c.id as string,
        customerId: c.customer_id as string,
        shopId: c.shop_id as string,
        shopName: shop?.name ?? "Shop",
        subject: (c.subject as string | null) ?? null,
        messages,
      },
      error: null,
    };
  } catch {
    return { data: null, error: "Could not load conversation." };
  }
}