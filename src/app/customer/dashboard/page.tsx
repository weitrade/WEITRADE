import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { money } from "@/lib/markets";
import { DashboardTitle, DashboardTiles } from "@/components/shared/dashboard";
import type { Metadata } from "next";
import {
  ArrowRight,
  Bell,
  CircleCheck,
  Heart,
  MessageSquare,
  Package,
  ShieldCheck,
  ShoppingBag,
  Store,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireUser } from "@/lib/auth/guards";
import { getRoleLabel } from "@/lib/auth/roles";
import { getCustomerOrders } from "@/lib/data/orders";
import { Panel, AccountState } from "@/components/shared/customer-ui";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Customer dashboard"),
  };
}

export default async function CustomerDashboardPage() {
  const localize = translator(await getLocale());

  const auth = await requireUser("/customer/dashboard");
  const profile = auth.profile;
  const { data: orders, error } = await getCustomerOrders();
  const recentOrders = orders.slice(0, 3);

  const fullName =
    profile?.fullName || auth.user.email?.split("@")[0] || "there";
  const firstName = fullName.split(/\s+/)[0] || "there";
  const email = auth.user.email ?? profile?.email ?? "";

  const checklist = [
    { label: "Full name added", done: Boolean(profile?.fullName) },
    {
      label: "Email confirmed and linked",
      done: Boolean(auth.user.email_confirmed_at),
    },
    { label: "Phone number added", done: Boolean(profile?.phone) },
    { label: "Short bio written", done: Boolean(profile?.bio) },
  ];
  const completedCount = checklist.filter((item) => item.done).length;
  const completion = Math.round((completedCount / checklist.length) * 100);

  const quickLinks = [
    { label: "My orders", href: "/customer/orders", icon: Package },
    { label: "Wishlist", href: "/customer/wishlist", icon: Heart },
    { label: "Messages", href: "/customer/messages", icon: MessageSquare },
    { label: "Notifications", href: "/customer/notifications", icon: Bell },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-4 [overflow-wrap:anywhere]">
      <DashboardTitle
        title={"Welcome back, " + firstName + "!"}
        description={
          "Member since " +
          localize.date(profile?.createdAt ?? auth.user.created_at)
        }
      >
        <ButtonLink href="/products">
          <ShoppingBag size={17} />
          {localize("Browse products")}
        </ButtonLink>
      </DashboardTitle>
      <nav aria-label={localize("Shopping shortcuts")}>
        <DashboardTiles
          items={quickLinks.map((item, i) => ({
            ...item,
            hint: [
              "Track purchases",
              "Saved products",
              "Contact shops",
              "Account updates",
            ][i],
          }))}
        />
      </nav>
      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel
          title={localize("Recent orders")}
          action={
            <Link className="market-link" href="/customer/orders">
              <Translation id="All orders" /> <ArrowRight size={16} />
            </Link>
          }
        >
          <AccountState
            error={localize(error)}
            empty={
              !orders.length
                ? localize("Your first order will appear here")
                : undefined
            }
          >
            {recentOrders.map((order) => (
              <Link
                key={order.id}
                href={"/customer/orders/" + order.id}
                className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-5 hover:text-brand-700"
              >
                <div>
                  <strong>{order.shopName}</strong>
                  <p className="text-sm text-muted">
                    {order.orderNumber} · {localize.date(order.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Badge>{order.status}</Badge>
                  <strong>{money(order.totalRwf, order.currency)}</strong>
                  <ArrowRight size={16} />
                </div>
              </Link>
            ))}
          </AccountState>
        </Panel>
        <div className="space-y-5">
          <Panel
            title={localize("Your profile")}
            action={
              <Link className="market-link" href="/customer/profile">
                <Translation id="Edit profile" />
              </Link>
            }
          >
            <p className="text-sm">{email}</p>
            <p className="mb-5 text-sm text-muted">
              {localize("Active ·")}{" "}
              {auth.roles.map((role) => getRoleLabel(role)).join(" · ")}
            </p>
            <span className="text-sm font-bold">
              {completion}
              {localize("% complete")}
            </span>
            <div className="my-3 h-2 overflow-hidden rounded-full bg-brand-50">
              <div
                className="h-full bg-brand-600"
                style={{ width: completion + "%" }}
              />
            </div>
            {checklist.map((item) => (
              <p
                key={item.label}
                className="my-2 flex items-center gap-2 text-sm"
              >
                <CircleCheck
                  aria-label={
                    item.done ? localize("Complete") : localize("Incomplete")
                  }
                  className={
                    item.done ? "fill-brand-700 text-white" : "text-muted"
                  }
                  size={18}
                />
                {localize(item.label)}
              </p>
            ))}
            <Link href="/customer/security" className="market-link mt-2">
              <ShieldCheck size={17} /> {localize("Security & sign-in")}
            </Link>
          </Panel>
          <Link
            className="flex items-center gap-3 rounded-card bg-brand-50 p-5 font-bold text-brand-900"
            href="/seller/onboarding"
          >
            <Store size={19} /> {localize("Sell on Weitrade")}{" "}
            <ArrowRight size={16} className="ml-auto" />
          </Link>
        </div>
      </div>
    </div>
  );
}
