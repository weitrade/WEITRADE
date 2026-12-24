import { auth } from "@clerk/nextjs/server";
import { createClient } from "@/lib/supabase/server";

export interface AdminOrderListItem {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  status: string;
  paymentStatus: string;
  contactName: string;
  contactEmail: string;
  currency: string;
  totalRwf: number;
  createdAt: string;
}

export async function getAdminOrders(
  options: {
    status?: string | null;
    query?: string | null;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<{
  data: AdminOrderListItem[];
  total: number;
  page: number;
  pageSize: number;
  error: string | null;
}> {
  const pageSize = Math.min(48, Math.max(1, options.pageSize ?? 20));
  const page = Math.max(1, options.page ?? 1);
  const empty = { data: [], total: 0, page, pageSize, error: null };

  try {
    const supabase = await createClient();
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    let request = supabase
      .from("orders")
      .select(
        "id, order_number, shop_id, status, payment_status, contact_name, contact_email, currency, total_rwf, created_at, shops(name)",
        { count: "exact" },
      )
      .order("created_at", { ascending: false })
      .range(from, to);

    if (options.status) {
      request = request.eq("status", options.status);
    }

    const term = (options.query ?? "").trim().slice(0, 80);
    if (term) {
      request = request.or(
        `order_number.ilike.%${term}%,contact_name.ilike.%${term}%,contact_email.ilike.%${term}%`,
      );
    }

    const { data, count, error } = await request.returns<
      Array<{
        id: string;
        order_number: string;
        shop_id: string;
        status: string;
        payment_status: string;
        contact_name: string;
        contact_email: string;
        currency: string;
        total_rwf: number;
        created_at: string;
        shops: { name: string | null } | null;
      }>
    >();

    if (error || !data) {
      return { ...empty, error: error?.message ?? "Could not load orders." };
    }

    return {
      data: data.map((row) => ({
        id: row.id,
        orderNumber: row.order_number,
        shopId: row.shop_id,
        shopName: row.shops?.name ?? "Shop",
        status: row.status,
        paymentStatus: row.payment_status,
        contactName: row.contact_name,
        contactEmail: row.contact_email,
        currency: row.currency as string,
        totalRwf: row.total_rwf,
        createdAt: row.created_at,
      })),
      total: count ?? data.length,
      page,
      pageSize,
      error: null,
    };
  } catch {
    return { ...empty, error: "Could not load orders." };
  }
}

export async function getAdminOrder(
  id: string,
): Promise<{ data: OrderView | null; error: string | null }> {
  // Reuse seller order loader; RLS allows admin read-all.
  return getSellerOrder(id);
}

export interface OrderItemView {
  id: string;
  productName: string;
  unitPriceRwf: number;
  quantity: number;
  lineTotalRwf: number;
  productId: string | null;
}

export interface OrderView {
  shippingFee: number | null;
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  status: string;
  paymentStatus: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string | null;
  deliveryAddress: string;
  deliveryNotes: string | null;
  subtotalRwf: number;
  currency: string;
  totalRwf: number;
  cancellationReason: string | null;
  createdAt: string;
  items: OrderItemView[];
}

function mapOrder(
  row: Record<string, unknown>,
  items: Array<Record<string, unknown>>,
): OrderView {
  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    shippingFee: (row.shipping_fee as number) ?? null,
    shopId: row.shop_id as string,
    shopName:
      ((row.shops as Record<string, unknown> | null)?.name as string | null) ??
      "Shop",
    status: row.status as string,
    paymentStatus: row.payment_status as string,
    contactName: row.contact_name as string,
    contactEmail: row.contact_email as string,
    contactPhone: (row.contact_phone as string | null) ?? null,
    deliveryAddress: row.delivery_address as string,
    deliveryNotes: (row.delivery_notes as string | null) ?? null,
    subtotalRwf: row.subtotal_rwf as number,
    currency: row.currency as string,
    totalRwf: row.total_rwf as number,
    cancellationReason: (row.cancellation_reason as string | null) ?? null,
    createdAt: row.created_at as string,
    items: items.map((it) => ({
      id: it.id as string,
      productName: it.product_name as string,
      unitPriceRwf: it.unit_price_rwf as number,
      quantity: it.quantity as number,
      lineTotalRwf: it.line_total_rwf as number,
      productId: (it.product_id as string | null) ?? null,
    })),
  };
}

export async function getCustomerOrders(checkoutKey?: string): Promise<{
  data: OrderView[];
  error: string | null;
}> {
  const supabase = await createClient();
  const { userId } = await auth();
  if (!userId) return { data: [], error: null };

  let request = supabase
    .from("orders")
    .select("*, shops(name), order_items(*)")
    .eq("customer_id", userId);
  if (checkoutKey) request = request.eq("idempotency_key", checkoutKey);
  const { data: orders, error } = await request.order("created_at", {
    ascending: false,
  });

  if (error) return { data: [], error: error.message };
  return {
    data: (orders ?? []).map((o) =>
      mapOrder(
        o as Record<string, unknown>,
        ((o as Record<string, unknown>).order_items as Array<
          Record<string, unknown>
        >) ?? [],
      ),
    ),
    error: null,
  };
}

export async function getCustomerOrder(
  id: string,
): Promise<{ data: OrderView | null; error: string | null }> {
  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("*, shops(name), order_items(*)")
    .eq("id", id)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!order) return { data: null, error: null };
  return {
    data: mapOrder(
      order as Record<string, unknown>,
      ((order as Record<string, unknown>).order_items as Array<
        Record<string, unknown>
      >) ?? [],
    ),
    error: null,
  };
}

export async function getSellerOrders(): Promise<{
  data: OrderView[];
  error: string | null;
}> {
  const supabase = await createClient();
  // RLS limits to shops the user manages
  const { data: orders, error } = await supabase
    .from("orders")
    .select("*, shops(name), order_items(*)")
    .order("created_at", { ascending: false });

  if (error) return { data: [], error: error.message };
  return {
    data: (orders ?? []).map((o) =>
      mapOrder(
        o as Record<string, unknown>,
        ((o as Record<string, unknown>).order_items as Array<
          Record<string, unknown>
        >) ?? [],
      ),
    ),
    error: null,
  };
}

export async function getSellerOrder(
  id: string,
): Promise<{ data: OrderView | null; error: string | null }> {
  const supabase = await createClient();
  const { data: order, error } = await supabase
    .from("orders")
    .select("*, shops(name), order_items(*)")
    .eq("id", id)
    .maybeSingle();

  if (error) return { data: null, error: error.message };
  if (!order) return { data: null, error: null };
  return {
    data: mapOrder(
      order as Record<string, unknown>,
      ((order as Record<string, unknown>).order_items as Array<
        Record<string, unknown>
      >) ?? [],
    ),
    error: null,
  };
}
