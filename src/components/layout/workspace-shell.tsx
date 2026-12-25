"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { T } from "@/components/preferences";
import {
  ArrowLeftRight,
  ArrowUpRight,
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import {
  adminNav,
  customerNav,
  getEntitledAreas,
  sellerNav,
  type WorkspaceNavItem,
} from "@/config/navigation";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { getRoleLabel } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { InitialsAvatar } from "@/components/ui/avatar";
import { Badge, type BadgeVariant } from "@/components/ui/badge";

import { BrandMark, Logo } from "@/components/ui/logo";
import type { WorkspaceUser } from "@/types/domain";

export type WorkspaceVariant = "customer" | "seller" | "admin";

interface WorkspaceShellProps {
  variant: WorkspaceVariant;
  user: WorkspaceUser;
  unreadMessages?: number;
  unreadNotifications?: number;
  children: ReactNode;
}

const navByVariant: Record<WorkspaceVariant, WorkspaceNavItem[]> = {
  customer: customerNav,
  seller: sellerNav,
  admin: adminNav,
};

const variantMeta: Record<
  WorkspaceVariant,
  {
    label: string;
    blurb: string;
    badgeVariant: BadgeVariant;
    profileHref: string;
  }
> = {
  customer: {
    label: "Customer account",
    blurb: "Orders, wishlist, messages and profile",
    badgeVariant: "brand",
    profileHref: "/customer/profile",
  },
  seller: {
    label: "Seller workspace",
    blurb: "Shops, products, orders and growth tools",
    badgeVariant: "accent",
    profileHref: "/seller/settings",
  },
  admin: {
    label: "Admin console",
    blurb: "Marketplace oversight, moderation and security",
    badgeVariant: "dark",
    profileHref: "/admin/security",
  },
};

const iconButtonClass =
  "relative inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink-soft shadow-[0_1px_2px_rgb(8_38_28_/_0.04)] transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400";

function unreadLabel(count: number) {
  return count > 99 ? "99+" : String(count);
}

function SidebarContent({
  variant,
  user,
  unreadMessages = 0,
  unreadNotifications = 0,
  collapsed = false,
  onNavigate,
  onCloseMobile,
}: {
  variant: WorkspaceVariant;
  user: WorkspaceUser;
  unreadMessages?: number;
  unreadNotifications?: number;
  collapsed?: boolean;
  onNavigate?: () => void;
  onCloseMobile?: () => void;
}) {
  const localize = translator(useLocale());

  const pathname = usePathname();
  const meta = variantMeta[variant];
  const items = navByVariant[variant];
  const areas = getEntitledAreas(user.roles);
  const [areasOpen, setAreasOpen] = useState(false);
  const currentArea = areas.find((area) => area.key === variant);

  return (
    <div className="workspace-rail flex h-full min-h-0 flex-col">
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-4 pb-4 pt-5",
          collapsed && "justify-center px-2",
        )}
      >
        {collapsed ? <BrandMark tone="light" /> : <Logo tone="light" />}
        {onCloseMobile ? (
          <button
            type="button"
            aria-label={localize("Close workspace menu")}
            onClick={onCloseMobile}
            className="inline-flex size-9 items-center justify-center rounded-full border border-line bg-surface text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            <X aria-hidden="true" className="size-4.5" />
          </button>
        ) : null}
      </div>

      {!collapsed ? (
        <>
          <div className="mx-4 flex items-center gap-3 border-y border-white/15 py-4">
            <InitialsAvatar
              name={user.name}
              size="lg"
              className="size-12 shrink-0 bg-white text-blue-950"
            />
            <div className="min-w-0">
              <p className="truncate font-bold text-white">{user.name}</p>
              <p className="truncate text-xs text-blue-100">{user.email}</p>
              <span className="mt-1 inline-block rounded-md bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">
                {localize(getRoleLabel(variant))}
              </span>
            </div>
          </div>
          <div className="mx-3 mt-2 rounded-lg bg-white/5">
            <button
              type="button"
              onClick={() => setAreasOpen((current) => !current)}
              aria-expanded={areasOpen}
              aria-controls="workspace-switcher"
              className="flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold text-ink-soft transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              <span className="inline-flex items-center gap-2">
                <ArrowLeftRight
                  aria-hidden="true"
                  className="size-3.5 text-brand-600"
                />
                {localize("Switch workspace")}
              </span>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "size-3.5 text-muted transition-transform",
                  areasOpen ? "rotate-180" : "rotate-0",
                )}
              />
            </button>

            {areasOpen ? (
              <ul
                id="workspace-switcher"
                className="space-y-0.5 border-t border-line px-2 py-2"
              >
                {areas.map((area) => {
                  const active = area.key === variant;
                  return (
                    <li key={area.key}>
                      <Link
                        href={area.href}
                        onClick={onNavigate}
                        aria-current={active ? "true" : undefined}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400",
                          active
                            ? "bg-brand-50 text-brand-900"
                            : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate">
                            <T id={area.label} />
                          </span>
                          <span className="block truncate text-[0.625rem] font-normal text-muted">
                            {active
                              ? localize("Current workspace")
                              : localize(area.description)}
                          </span>
                        </span>
                        {active ? (
                          <span
                            aria-hidden="true"
                            className="size-1.5 shrink-0 rounded-full bg-accent-500"
                          />
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </div>
        </>
      ) : null}

      <nav
        aria-label={localize.format("{0} navigation", [meta.label])}
        className={cn(
          "mt-4 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4",
          collapsed && "mt-2 px-2",
        )}
      >
        {currentArea && !collapsed ? (
          <p className="px-3 pb-1.5 text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-muted">
            {localize(currentArea.label)} {localize("menu")}
          </p>
        ) : null}
        {items.map((item, index) => {
          const previous = index > 0 ? items[index - 1] : null;
          const showGroup = Boolean(
            item.group && item.group !== previous?.group,
          );
          const Icon = item.icon;

          const row = item.planned ? (
            <div
              key={item.href}
              aria-disabled="true"
              title={
                collapsed
                  ? localize.format("{0} (planned)", [item.label])
                  : undefined
              }
              className={cn(
                "flex cursor-default items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted/80",
                collapsed && "justify-center px-0",
              )}
            >
              <Icon
                aria-hidden="true"
                className="size-[1.125rem] shrink-0 text-muted/60"
              />
              {!collapsed ? (
                <>
                  <span className="flex-1 truncate">
                    <T id={item.label} />
                  </span>
                  <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[0.5625rem] font-semibold uppercase tracking-[0.08em] text-muted">
                    {localize("Planned")}
                  </span>
                </>
              ) : null}
            </div>
          ) : (
            (() => {
              const active =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  aria-label={collapsed ? localize(item.label) : undefined}
                  title={collapsed ? localize(item.label) : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400",
                    collapsed && "justify-center px-0",
                    active
                      ? "bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-sm"
                      : "text-ink-soft hover:bg-brand-50 hover:text-brand-900",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-[1.125rem] shrink-0",
                      active
                        ? "text-brand-50"
                        : "text-blue-100 group-hover:text-white",
                    )}
                  />
                  {!collapsed ? (
                    <>
                      <span className="flex-1 truncate">
                        <T id={item.label} />
                      </span>
                      {item.label === "Messages" && unreadMessages > 0 ? (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[0.625rem] font-bold",
                            "bg-red-600 text-white",
                          )}
                        >
                          {unreadLabel(unreadMessages)}
                        </span>
                      ) : null}
                      {item.label === "Notifications" &&
                      unreadNotifications > 0 ? (
                        <span
                          className={cn(
                            "rounded-full px-1.5 py-0.5 text-[0.625rem] font-bold",
                            "bg-red-600 text-white",
                          )}
                        >
                          {unreadLabel(unreadNotifications)}
                        </span>
                      ) : null}
                    </>
                  ) : item.label === "Messages" && unreadMessages > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-1 top-1 size-2 rounded-full bg-accent-400 ring-2 ring-white"
                    />
                  ) : item.label === "Notifications" &&
                    unreadNotifications > 0 ? (
                    <span
                      aria-hidden="true"
                      className="absolute right-1 top-1 size-2 rounded-full bg-accent-400 ring-2 ring-white"
                    />
                  ) : null}
                </Link>
              );
            })()
          );

          return (
            <div key={item.href}>
              {showGroup && !collapsed ? (
                <p
                  className={cn(
                    "px-3 pb-1 pt-3 text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-muted",
                    index === 0 && "pt-0",
                  )}
                >
                  {item.group}
                </p>
              ) : null}
              {showGroup && collapsed && index > 0 ? (
                <div
                  aria-hidden="true"
                  className="mx-2 my-2 border-t border-line"
                />
              ) : null}
              {row}
            </div>
          );
        })}
      </nav>

      <div className={cn("border-t border-line p-4", collapsed && "p-2")}>
        {!collapsed ? (
          <Link
            href="/"
            onClick={onNavigate}
            className="mb-3 flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            {localize("Back to the marketplace")}
            <ArrowUpRight aria-hidden="true" className="size-3.5" />
          </Link>
        ) : null}

        <div
          className={cn(
            "rounded-lg",
            collapsed &&
              "flex flex-col items-center gap-2 border-0 bg-transparent p-0",
          )}
        >
          {!collapsed ? (
            <>
              <div className="flex flex-wrap gap-1.5">
                {user.roles.length === 0 ? (
                  <Badge
                    variant="outline"
                    className="px-2 py-0.5 text-[0.5625rem]"
                  >
                    {localize("Customer")}
                  </Badge>
                ) : (
                  user.roles.map((role) => (
                    <Badge
                      key={role}
                      variant="outline"
                      className="px-2 py-0.5 text-[0.5625rem]"
                    >
                      {localize(getRoleLabel(role))}
                    </Badge>
                  ))
                )}
              </div>

              <SignOutButton
                redirectUrl="/"
                className="mt-2 w-full justify-start gap-2 rounded-md px-3 py-2 text-left text-white hover:bg-white/20"
              >
                <LogOut aria-hidden="true" className="size-4" />
                {localize("Sign out")}
              </SignOutButton>
            </>
          ) : (
            <SignOutButton
              redirectUrl="/"
              aria-label={localize("Sign out")}
              title={localize("Sign out")}
              className="inline-flex size-9 items-center justify-center rounded-xl text-muted transition-colors hover:bg-danger-50 hover:text-danger-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              <LogOut aria-hidden="true" className="size-4" />
            </SignOutButton>
          )}
        </div>
      </div>
    </div>
  );
}

export function WorkspaceShell({
  variant,
  user,
  unreadMessages = 0,
  unreadNotifications = 0,
  children,
}: WorkspaceShellProps) {
  const localize = translator(useLocale());

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const meta = variantMeta[variant];

  useEffect(() => {
    if (!mobileOpen) return;

    const nav = document.getElementById("workspace-mobile-nav");
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusable = () =>
      Array.from(
        nav?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      ).filter((element) => !element.hasAttribute("disabled"));

    focusable()[0]?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setMobileOpen(false);
        return;
      }
      if (event.key !== "Tab" || !nav) return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-surface-muted">
      <a href="#main-content" className="skip-link">
        {localize("Skip to main content")}
      </a>

      <div
        className={cn(
          "min-h-screen lg:grid",
          collapsed
            ? "lg:grid-cols-[4.75rem_minmax(0,1fr)]"
            : "lg:grid-cols-[15rem_minmax(0,1fr)]",
        )}
      >
        <aside className="sticky top-0 hidden h-screen flex-col overflow-hidden border-r border-line bg-surface lg:flex">
          <SidebarContent
            variant={variant}
            user={user}
            unreadMessages={unreadMessages}
            unreadNotifications={unreadNotifications}
            collapsed={collapsed}
          />
        </aside>

        <div className="flex min-h-screen min-w-0 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/90 px-4 shadow-header backdrop-blur-md sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <div className="lg:hidden">
                <Logo />
              </div>
              <button
                type="button"
                onClick={() => setCollapsed((current) => !current)}
                aria-label={
                  collapsed
                    ? localize("Expand sidebar")
                    : localize("Collapse sidebar")
                }
                aria-pressed={collapsed}
                title={
                  collapsed
                    ? localize("Expand sidebar")
                    : localize("Collapse sidebar")
                }
                className={cn(iconButtonClass, "hidden lg:inline-flex")}
              >
                {collapsed ? (
                  <PanelLeftOpen
                    aria-hidden="true"
                    className="size-[1.125rem]"
                  />
                ) : (
                  <PanelLeftClose
                    aria-hidden="true"
                    className="size-[1.125rem]"
                  />
                )}
              </button>
              <div className="hidden min-w-0 lg:block">
                <p className="text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-brand-700">
                  <T id={meta.label} />
                </p>
                <p className="truncate text-sm font-semibold text-ink">
                  {localize(meta.blurb)}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href={
                  variant === "admin"
                    ? "/admin/security"
                    : variant === "seller"
                      ? "/seller/notifications"
                      : "/customer/notifications"
                }
                aria-label={
                  unreadNotifications > 0
                    ? localize.format("Notifications, {0} unread", [
                        unreadNotifications,
                      ])
                    : localize("Notifications")
                }
                title={localize("Notifications")}
                className={iconButtonClass}
              >
                <Bell aria-hidden="true" className="size-[1.125rem]" />
                {unreadNotifications > 0 ? (
                  <span className="absolute -right-1 -top-1 inline-flex min-w-4.5 items-center justify-center rounded-full bg-accent-500 px-1 text-[0.5625rem] font-bold leading-4.5 text-brand-950 ring-2 ring-surface">
                    {unreadLabel(unreadNotifications)}
                  </span>
                ) : null}
              </Link>

              {variant !== "admin" ? (
                <Link
                  href={
                    variant === "seller"
                      ? "/seller/messages"
                      : "/customer/messages"
                  }
                  aria-label={
                    unreadMessages > 0
                      ? localize.format("Messages, {0} unread", [
                          unreadMessages,
                        ])
                      : localize("Messages")
                  }
                  title={localize("Messages")}
                  className={cn(iconButtonClass, "hidden sm:inline-flex")}
                >
                  <MessageSquare
                    aria-hidden="true"
                    className="size-[1.125rem]"
                  />
                  {unreadMessages > 0 ? (
                    <span className="absolute -right-1 -top-1 inline-flex min-w-4.5 items-center justify-center rounded-full bg-accent-500 px-1 text-[0.5625rem] font-bold leading-4.5 text-brand-950 ring-2 ring-surface">
                      {unreadLabel(unreadMessages)}
                    </span>
                  ) : null}
                </Link>
              ) : null}

              <Link
                href={meta.profileHref}
                className="hidden items-center gap-2 rounded-full border border-line bg-surface py-1 pl-1 pr-3 text-sm font-semibold text-ink transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 sm:inline-flex"
              >
                <InitialsAvatar
                  name={user.name}
                  size="sm"
                  className="size-8 text-[0.65rem]"
                />
                <span className="max-w-28 truncate">
                  {user.name.split(/\s+/)[0] || localize("Account")}
                </span>
              </Link>

              <button
                type="button"
                aria-label={localize("Open workspace menu")}
                aria-expanded={mobileOpen}
                aria-controls="workspace-mobile-nav"
                onClick={() => setMobileOpen(true)}
                className={cn(iconButtonClass, "lg:hidden")}
              >
                <Menu aria-hidden="true" className="size-5" />
              </button>
            </div>
          </header>

          {mobileOpen ? (
            <div
              id="workspace-mobile-nav"
              role="dialog"
              aria-modal="true"
              aria-label={localize("Workspace navigation")}
              className="fixed inset-0 z-50 lg:hidden"
            >
              <button
                type="button"
                aria-label={localize("Close workspace menu")}
                tabIndex={-1}
                onClick={() => setMobileOpen(false)}
                className="absolute inset-0 cursor-default bg-ink/55 backdrop-blur-[2px]"
              />
              <aside className="absolute inset-y-0 left-0 flex w-[min(19rem,88vw)] animate-modal-in flex-col border-r border-line bg-surface shadow-lift">
                <SidebarContent
                  variant={variant}
                  user={user}
                  unreadMessages={unreadMessages}
                  unreadNotifications={unreadNotifications}
                  onNavigate={() => setMobileOpen(false)}
                  onCloseMobile={() => setMobileOpen(false)}
                />
              </aside>
            </div>
          ) : null}

          <main id="main-content" className="relative flex-1 p-3 sm:p-4 lg:p-5">
            <div className="mx-auto w-full max-w-[84rem]">{children}</div>
          </main>
        </div>
      </div>
    </div>
  );
}
