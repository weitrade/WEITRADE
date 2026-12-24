import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ShoppingBag } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { SellerOrderList } from "@/components/seller/workspace";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { getSellerOrders } from "@/lib/data/orders";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Seller orders") };
}

export default async function SellerOrdersPage() {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/orders");
  const { data: orders, error } = await getSellerOrders();

  return (
    <div className="space-y-6">
      <SellerHeader
        eyebrow={localize("Fulfilment")}
        title={localize("Orders")}
        description={localize(
          "Review and fulfil orders placed by customers. Payments are arranged outside the platform.",
        )}
      />

      {error ? (
        <div className="rounded-card border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
          {localize(error)}
        </div>
      ) : null}

      {!error && orders.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {["pending", "processing", "shipped"].map((status) => (
            <div key={status} className="rounded-card bg-brand-50 p-4">
              <p className="text-sm font-semibold capitalize text-brand-800">
                {status}
              </p>
              <strong className="font-display text-2xl">
                {orders.filter((o) => o.status === status).length}
              </strong>
            </div>
          ))}
        </div>
      )}
      {error ? null : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title={localize("No orders yet")}
          description={localize(
            "Orders appear here when customers check out products from your shops.",
          )}
        />
      ) : (
        <SellerOrderList orders={orders} />
      )}
    </div>
  );
}
