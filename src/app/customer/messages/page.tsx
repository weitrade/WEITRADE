import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ChevronRight, Store } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth/guards";
import { getCustomerConversations } from "@/lib/data/messages";
import { AccountPage, AccountState } from "@/components/shared/customer-ui";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Messages") };
}

export default async function CustomerMessagesPage() {
  const localize = translator(await getLocale());

  await requireUser("/customer/messages");
  const { data, error } = await getCustomerConversations();

  return (
    <AccountPage
      title={localize("Messages")}
      description={localize("Your conversations with shops")}
    >
      <AccountState
        error={localize(error)}
        empty={
          !data.length
            ? localize(
                "Contact a shop from a product page to start a conversation",
              )
            : undefined
        }
      >
        <div className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white">
          {data.map((c) => (
            <Link
              key={c.id}
              href={"/customer/messages/" + c.id}
              className="flex items-center gap-3 p-4 hover:bg-brand-50 sm:p-6"
            >
              <span className="hidden size-12 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 sm:grid">
                <Store size={20} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold">
                    {c.shopName}
                  </h2>
                  <span className="text-xs text-muted">
                    {localize.date(c.lastMessageAt)}
                  </span>
                </div>
                {c.subject && <p className="font-semibold">{c.subject}</p>}
                <p className="truncate text-sm text-muted">
                  {localize(c.lastMessage)}
                </p>
              </div>
              {c.unreadCount > 0 && (
                <Badge variant="brand">
                  {c.unreadCount} {localize("unread")}
                </Badge>
              )}
              <ChevronRight size={17} className="shrink-0" />
            </Link>
          ))}
        </div>
      </AccountState>
    </AccountPage>
  );
}
