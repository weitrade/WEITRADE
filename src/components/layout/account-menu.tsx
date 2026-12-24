"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCog,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { getRoleLabel } from "@/lib/auth/roles";
import type { AppRole } from "@/types/domain";
import { InitialsAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface HeaderUser {
  name: string;
  email: string;
  homeHref: string;
  homeLabel: string;
  roleLabel: string;
  roles: AppRole[];
  initials: string;
}

export function AccountMenu({ user }: { user: HeaderUser }) {
  const localize = translator(useLocale());

  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const isSeller = user.roles.includes("seller");
  const isAdmin = user.roles.includes("admin");
  const securityHref = isAdmin ? "/admin/security" : "/customer/security";

  const items = [
    { label: "My account", href: "/customer/dashboard", icon: UserRound },
    { label: "Shopping", href: "/search", icon: ShoppingBag },
    ...(isSeller
      ? [{ label: "Seller workspace", href: "/seller/dashboard", icon: Store }]
      : []),
    ...(isAdmin
      ? [
          {
            label: "Admin console",
            href: "/admin/dashboard",
            icon: LayoutDashboard,
          },
        ]
      : []),
    { label: "Account settings", href: "/customer/profile", icon: UserCog },
    { label: "Security settings", href: securityHref, icon: ShieldCheck },
  ];

  return (
    <div ref={containerRef} className="relative hidden sm:block">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 pr-3 text-sm font-semibold text-ink shadow-[0_1px_2px_rgb(21_36_30_/_0.04)] transition-colors hover:border-brand-300 hover:bg-brand-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
      >
        <InitialsAvatar
          name={user.name}
          size="sm"
          className="size-7 text-[0.6rem]"
        />
        <span className="max-w-28 truncate">
          {user.name.split(/\s+/)[0] || localize("Account")}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 text-muted transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div
          role="menu"
          aria-label={localize("Account and workspace menu")}
          className="absolute right-0 mt-2 w-72 animate-modal-in overflow-hidden rounded-2xl border border-line bg-surface p-2 shadow-lift"
        >
          <div className="rounded-xl bg-canvas px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-ink">
              {user.name}
            </p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            <div className="mt-2 flex flex-wrap gap-1">
              {user.roles.length > 0 ? (
                user.roles.map((role) => (
                  <Badge
                    key={role}
                    variant={
                      role === "admin"
                        ? "dark"
                        : role === "seller"
                          ? "accent"
                          : "brand"
                    }
                    className="px-2 py-0.5 text-[0.5625rem]"
                  >
                    {localize(getRoleLabel(role))}
                  </Badge>
                ))
              ) : (
                <Badge
                  variant="outline"
                  className="px-2 py-0.5 text-[0.5625rem]"
                >
                  {localize("Customer")}
                </Badge>
              )}
            </div>
          </div>

          <ul className="mt-1.5 space-y-0.5">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.href} role="none">
                  <Link
                    role="menuitem"
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted"
                    />
                    <span className="flex-1">{localize(item.label)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-1.5 border-t border-line pt-1.5">
            <SignOutButton
              redirectUrl="/"
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-muted transition-colors hover:bg-danger-50 hover:text-danger-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            >
              <LogOut aria-hidden="true" className="size-4 shrink-0" />
              {localize("Sign out")}
            </SignOutButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}
