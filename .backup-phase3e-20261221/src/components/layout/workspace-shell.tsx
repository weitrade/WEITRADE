"use client";

import {
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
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
import { signOutAction } from "@/lib/auth/actions";
import { getRoleLabel } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";
import { InitialsAvatar } from "@/components/ui/avatar";
import { Badge, type BadgeVariant } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import type { WorkspaceUser } from "@/types/domain";

export type WorkspaceVariant = "customer" | "seller" | "admin";

interface WorkspaceShellProps {
  variant: WorkspaceVariant;
  user: WorkspaceUser;
  children: ReactNode;
}

const navByVariant: Record<WorkspaceVariant, WorkspaceNavItem[]> = {
  customer: customerNav,
  seller: sellerNav,
  admin: adminNav,
};

const variantMeta: Record<
  WorkspaceVariant,
  { label: string; blurb: string; badgeVariant: BadgeVariant }
> = {
  customer: {
    label: "Customer account",
    blurb: "Profile, security and shopping preferences",
    badgeVariant: "brand",
  },
  seller: {
    label: "Seller workspace",
    blurb: "Your application, shops and storefront tools",
    badgeVariant: "accent",
  },
  admin: {
    label: "Admin console",
    blurb: "Marketplace oversight, moderation and security",
    badgeVariant: "dark",
  },
};

function SidebarContent({
  variant,
  user,
  onNavigate,
}: {
  variant: WorkspaceVariant;
  user: WorkspaceUser;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const meta = variantMeta[variant];
  const items = navByVariant[variant];
  const areas = getEntitledAreas(user.roles);
  const [areasOpen, setAreasOpen] = useState(true);
  const currentArea = areas.find((area) => area.key === variant);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-3 px-5 pb-4 pt-5">
        <Logo href="/" />
      </div>

      <div className="mx-5 rounded-2xl border border-line bg-canvas px-4 py-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.13em] text-muted">
            {meta.label}
          </p>
          <Badge variant={meta.badgeVariant}>{getRoleLabel(variant)}</Badge>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-muted">{meta.blurb}</p>
      </div>

      <div className="mx-5 mt-3 rounded-2xl border border-line bg-surface">
        <button
          type="button"
          onClick={() => setAreasOpen((current) => !current)}
          aria-expanded={areasOpen}
          aria-controls="workspace-switcher"
          className="flex w-full items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5 text-left text-xs font-semibold text-ink-soft transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        >
          <span className="inline-flex items-center gap-2">
            <ArrowLeftRight aria-hidden="true" className="size-3.5 text-accent-600" />
            Switch workspace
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
          <ul id="workspace-switcher" className="space-y-0.5 border-t border-line px-2 py-2">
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
                      <span className="block truncate">{area.label}</span>
                      <span className="block truncate text-[0.625rem] font-normal text-muted">
                        {active ? "Current workspace" : area.description}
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
            <li className="mt-1 border-t border-line pt-1">
              <Link
                href={variant === "admin" ? "/admin/security" : "/customer/security"}
                onClick={onNavigate}
                className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              >
                <ShieldCheck aria-hidden="true" className="size-3.5 text-muted" />
                Security &amp; MFA
              </Link>
            </li>
          </ul>
        ) : null}
      </div>

      <nav
        aria-label={`${meta.label} navigation`}
        className="mt-4 flex-1 space-y-0.5 overflow-y-auto px-3 pb-4"
      >
        {currentArea ? (
          <p className="px-3 pb-1.5 text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-muted">
            {currentArea.label} menu
          </p>
        ) : null}
        {items.map((item, index) => {
          const previous = index > 0 ? items[index - 1] : null;
          const showGroup = Boolean(item.group && item.group !== previous?.group);
          const Icon = item.icon;

          const row = item.planned ? (
            <div
              key={item.href}
              aria-disabled="true"
              className="flex cursor-default items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-muted/80"
            >
              <Icon aria-hidden="true" className="size-[1.125rem] shrink-0 text-muted/60" />
              <span className="flex-1 truncate">{item.label}</span>
              <span className="rounded-full bg-surface-muted px-1.5 py-0.5 text-[0.5625rem] font-semibold uppercase tracking-[0.08em] text-muted">
                Planned
              </span>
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
                  className={cn(
                    "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400",
                    active
                      ? "bg-brand-800 text-white shadow-[0_10px_20px_-14px_rgb(16_51_42_/_0.9)]"
                      : "text-ink-soft hover:bg-surface-muted hover:text-ink",
                  )}
                >
                  <Icon
                    aria-hidden="true"
                    className={cn(
                      "size-[1.125rem] shrink-0",
                      active ? "text-brand-100" : "text-muted group-hover:text-ink-soft",
                    )}
                  />
                  <span className="flex-1 truncate">{item.label}</span>
                </Link>
              );
            })()
          );

          return (
            <div key={item.href}>
              {showGroup ? (
                <p
                  className={cn(
                    "px-3 pb-1 pt-3 text-[0.625rem] font-semibold uppercase tracking-[0.14em] text-muted",
                    index === 0 && "pt-0",
                  )}
                >
                  {item.group}
                </p>
              ) : null}
              {row}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-line p-4">
        <Link
          href="/"
          onClick={onNavigate}
          className="mb-3 flex items-center justify-between rounded-xl px-2.5 py-2 text-xs font-medium text-muted transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
        >
          Back to the marketplace
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>

        <div className="rounded-2xl border border-line bg-canvas p-3">
          <div className="flex items-center gap-3">
            <InitialsAvatar name={user.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {user.roles.length === 0 ? (
              <Badge variant="outline" className="px-2 py-0.5 text-[0.5625rem]">
                Customer
              </Badge>
            ) : (
              user.roles.map((role) => (
                <Badge key={role} variant="outline" className="px-2 py-0.5 text-[0.5625rem]">
                  {getRoleLabel(role)}
                </Badge>
              ))
            )}
          </div>

          <form action={signOutAction} className="mt-3">
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2 px-2.5 text-muted hover:text-ink"
            >
              <LogOut aria-hidden="true" className="size-4" />
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function WorkspaceShell({ variant, user, children }: WorkspaceShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-[17.5rem_minmax(0,1fr)]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <aside className="sticky top-0 hidden h-screen border-r border-line bg-surface lg:flex lg:flex-col">
        <SidebarContent variant={variant} user={user} />
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur-md sm:px-6 lg:hidden">
          <Logo />
          <button
            type="button"
            aria-label="Open workspace menu"
            aria-expanded={mobileOpen}
            aria-controls="workspace-mobile-nav"
            onClick={() => setMobileOpen(true)}
            className="inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
        </header>

        {mobileOpen ? (
          <div id="workspace-mobile-nav" className="fixed inset-0 z-50 lg:hidden">
            <button
              type="button"
              aria-label="Close workspace menu"
              tabIndex={-1}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 cursor-default bg-ink/55 backdrop-blur-[2px]"
            />
            <aside className="absolute inset-y-0 left-0 flex w-[min(19rem,88vw)] animate-modal-in flex-col border-r border-line bg-surface shadow-lift">
              <button
                type="button"
                aria-label="Close workspace menu"
                onClick={() => setMobileOpen(false)}
                className="absolute right-3 top-4 z-10 inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              >
                <X aria-hidden="true" className="size-4.5" />
              </button>
              <SidebarContent
                variant={variant}
                user={user}
                onNavigate={() => setMobileOpen(false)}
              />
            </aside>
          </div>
        ) : null}

        <main id="main-content" className="flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-10">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
