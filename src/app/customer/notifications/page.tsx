import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { ArrowRight, Bell, BellDot, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { getNotifications } from "@/lib/data/notifications";
import {
  markAllNotificationsReadAction,
  markNotificationReadAction,
} from "@/lib/notifications/actions";
import { safeNextPath } from "@/lib/utils";
import { AccountPage, AccountState } from "@/components/shared/customer-ui";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return { title: translated("Notifications") };
}

export default async function CustomerNotificationsPage({
  searchParams,
}: {
  searchParams?: Promise<{ filter?: string }>;
}) {
  const localize = translator(await getLocale());

  await requireUser("/customer/notifications");
  const { data, error, unreadCount } = await getNotifications();
  const resolved = await searchParams;
  const showUnread = resolved?.filter === "unread";
  const visible = showUnread ? data.filter((item) => !item.readAt) : data;

  return (
    <AccountPage
      title={localize("Notifications")}
      description={!error && localize.format("{0} unread", [unreadCount])}
      action={
        unreadCount > 0 && (
          <form action={markAllNotificationsReadAction}>
            <Button type="submit" variant="secondary">
              <Check size={16} /> <Translation id="Mark all as read" />
            </Button>
          </form>
        )
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href="/customer/notifications"
          className={
            showUnread
              ? "rounded-lg bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-800"
              : "rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
          }
        >
          {localize("All")}
        </Link>
        <Link
          href="/customer/notifications?filter=unread"
          className={
            showUnread
              ? "rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white"
              : "rounded-lg bg-brand-50 px-4 py-2 text-sm font-semibold text-brand-800"
          }
        >
          {localize("Unread")} ({unreadCount})
        </Link>
      </div>
      <AccountState
        error={localize(error)}
        empty={!data.length ? localize("No notifications yet") : undefined}
      >
        <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white">
          {visible.map((n) => {
            const href = safeNextPath(n.link, "");
            return (
              <li
                key={n.id}
                className={
                  "flex gap-3 p-5 sm:p-6 " + (!n.readAt ? "bg-brand-50/60" : "")
                }
              >
                {n.readAt ? (
                  <Bell className="shrink-0 text-muted" size={19} />
                ) : (
                  <BellDot className="shrink-0 text-brand-700" size={19} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap justify-between gap-2">
                    <h2 className="font-bold">{localize(n.title)}</h2>
                    <p className="text-xs text-muted">
                      {localize.date(n.createdAt)}
                    </p>
                  </div>
                  {n.body && (
                    <p className="mt-2 text-sm text-muted">
                      {localize.notification(n.type, n.body)}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-x-5">
                    {href && (
                      <Link href={href} className="market-link">
                        {localize("View details")} <ArrowRight size={16} />
                      </Link>
                    )}
                    {!n.readAt && (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="id" value={n.id} />
                        <button className="market-link" type="submit">
                          <Check size={16} />
                          {localize("Mark as read")}
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </AccountState>
    </AccountPage>
  );
}
