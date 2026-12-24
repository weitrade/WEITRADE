import { createClient } from "@/lib/supabase/server";

export interface NotificationView {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export async function getNotifications(): Promise<{ data: NotificationView[]; error: string | null; unreadCount: number }> {
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("notifications")
      .select("id, type, title, body, link, read_at, created_at")
      .order("created_at", { ascending: false })
      .limit(100);

    if (error || !data) return { data: [], error: error?.message ?? "Could not load notifications.", unreadCount: 0 };

    const mapped = (data as Array<Record<string, unknown>>).map((n) => ({
      id: n.id as string,
      type: n.type as string,
      title: n.title as string,
      body: (n.body as string | null) ?? null,
      link: (n.link as string | null) ?? null,
      readAt: (n.read_at as string | null) ?? null,
      createdAt: n.created_at as string,
    }));

    const unreadCount = mapped.filter((n) => !n.readAt).length;
    return { data: mapped, error: null, unreadCount };
  } catch {
    return { data: [], error: "Could not load notifications.", unreadCount: 0 };
  }
}

export async function getUnreadNotificationCount(): Promise<number> {
  try {
    const supabase = await createClient();
    const { count } = await supabase
      .from("notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null);
    return count ?? 0;
  } catch {
    return 0;
  }
}