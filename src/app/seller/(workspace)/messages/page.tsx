import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import Link from "next/link";
import type { Metadata } from "next";
import { MessageSquare } from "lucide-react";

import { SellerHeader } from "@/components/seller/workspace";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { getSellerConversations } from "@/lib/data/messages";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Seller messages") };
}

export default async function SellerMessagesPage() {
  const localize = translator(await getLocale());

  await requireRole(["seller"], "/seller/messages");
  const { data, error } = await getSellerConversations();

  return (
    <div className="space-y-8">
      <SellerHeader
        eyebrow={localize("Seller workspace")}
        title={localize("Messages")}
        description={localize("Conversations from customers about your shops.")}
      />

      {error ? (
        <div className="rounded-card border border-danger-200 bg-danger-50 p-4 text-sm text-danger-700">
          {localize(error)}
        </div>
      ) : null}

      {data.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title={localize("No conversations yet")}
          description={localize("Customer messages will appear here.")}
        />
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white shadow-soft">
          {data.map((c) => (
            <li key={c.id}>
              <Link
                href={"/seller/messages/" + c.id}
                className="flex items-start gap-4 p-5 hover:bg-brand-50"
              >
                <span className="hidden size-11 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-800 sm:grid">
                  <MessageSquare size={18} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-lg font-bold">
                      {c.subject || localize("Conversation with customer")}
                    </h2>
                    <p className="text-xs text-muted">{c.shopName}</p>
                    <span className="text-xs text-muted">
                      {localize.date(c.lastMessageAt)}
                    </span>
                  </div>
                  {c.subject && <p className="font-semibold">{c.subject}</p>}
                  <p className="mt-1 line-clamp-2 text-sm text-muted">
                    {c.lastMessage ?? localize("No messages yet")}
                  </p>
                  {c.unreadCount > 0 && (
                    <span className="mt-2 inline-block rounded-full bg-gold-300 px-3 py-1 text-xs font-bold text-brand-950">
                      {c.unreadCount} {localize("unread")}
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
