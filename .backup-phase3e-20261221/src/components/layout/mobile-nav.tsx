"use client";

import { ArrowUpRight, Menu, Search, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { publicNav } from "@/config/navigation";
import { signOutAction } from "@/lib/auth/actions";
import { getRoleLabel } from "@/lib/auth/roles";
import { InitialsAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import type { HeaderUser } from "@/components/layout/account-menu";

export type { HeaderUser };

export function MobileNav({ user }: { user: HeaderUser | null }) {
  const [open, setOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        aria-label="Open navigation menu"
        aria-expanded={open}
        aria-controls="mobile-navigation"
        onClick={() => setOpen(true)}
        className="inline-flex size-10 items-center justify-center rounded-full border border-line bg-surface text-ink shadow-[0_1px_2px_rgb(21_36_30_/_0.04)] transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 md:hidden"
      >
        <Menu aria-hidden="true" className="size-5" />
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="absolute inset-0 cursor-default bg-ink/55 backdrop-blur-[2px]"
          />

          <div
            id="mobile-navigation"
            role="dialog"
            aria-modal="true"
            aria-label="Site navigation"
            className="absolute inset-y-0 right-0 flex w-[min(22rem,calc(100vw-2rem))] animate-modal-in flex-col overflow-y-auto border-l border-line bg-surface p-5 shadow-lift"
          >
            <div className="flex items-center justify-between gap-4">
              <Logo />
              <button
                ref={closeButtonRef}
                type="button"
                aria-label="Close navigation menu"
                onClick={() => setOpen(false)}
                className="inline-flex size-10 items-center justify-center rounded-full border border-line text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              >
                <X aria-hidden="true" className="size-4.5" />
              </button>
            </div>

            <form
              action="/search"
              method="get"
              role="search"
              className="relative mt-6"
            >
              <label htmlFor="mobile-search" className="sr-only">
                Search the marketplace
              </label>
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
              />
              <input
                id="mobile-search"
                name="q"
                type="search"
                placeholder="Search shops by name or city"
                className="h-11 w-full rounded-full border border-line-strong bg-canvas pl-10 pr-4 text-sm text-ink placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
              />
            </form>

            <nav aria-label="Mobile navigation" className="mt-6 space-y-1">
              {publicNav.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="flex items-center justify-between rounded-xl px-3 py-3 text-[0.9375rem] font-semibold text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  {item.label}
                  <ArrowUpRight aria-hidden="true" className="size-4 text-muted" />
                </Link>
              ))}
            </nav>

            <div className="mt-6 border-t border-line pt-5">
              {user ? (
                <div className="space-y-3">
                  <Link
                    href={user.homeHref}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 rounded-2xl border border-line bg-canvas p-3 transition-colors hover:border-brand-300"
                  >
                    <InitialsAvatar name={user.name} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-ink">
                        {user.name}
                      </span>
                      <span className="block truncate text-xs text-muted">{user.email}</span>
                    </span>
                    <ArrowUpRight aria-hidden="true" className="size-4 text-muted" />
                  </Link>

                  <div className="flex flex-wrap gap-1.5 rounded-xl bg-surface-muted px-3 py-2.5">
                    {user.roles.length > 0 ? (
                      user.roles.map((role) => (
                        <Badge
                          key={role}
                          variant={role === "admin" ? "dark" : role === "seller" ? "accent" : "brand"}
                        >
                          {getRoleLabel(role)}
                        </Badge>
                      ))
                    ) : (
                      <Badge variant="brand">{user.roleLabel}</Badge>
                    )}
                  </div>

                  <div className="space-y-1">
                    <ButtonLink
                      href="/customer/dashboard"
                      variant="ghost"
                      onClick={() => setOpen(false)}
                      className="w-full justify-start"
                    >
                      My account
                    </ButtonLink>
                    {user.roles.includes("seller") ? (
                      <ButtonLink
                        href="/seller/dashboard"
                        variant="ghost"
                        onClick={() => setOpen(false)}
                        className="w-full justify-start"
                      >
                        Seller workspace
                      </ButtonLink>
                    ) : null}
                    {user.roles.includes("admin") ? (
                      <ButtonLink
                        href="/admin/dashboard"
                        variant="ghost"
                        onClick={() => setOpen(false)}
                        className="w-full justify-start"
                      >
                        Admin console
                      </ButtonLink>
                    ) : null}
                    <ButtonLink
                      href={user.roles.includes("admin") ? "/admin/security" : "/customer/security"}
                      variant="ghost"
                      onClick={() => setOpen(false)}
                      className="w-full justify-start"
                    >
                      Security settings
                    </ButtonLink>
                  </div>

                  <form action={signOutAction}>
                    <Button type="submit" variant="secondary" className="w-full">
                      Sign out
                    </Button>
                  </form>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <ButtonLink href="/login" variant="secondary" className="w-full">
                    Log in
                  </ButtonLink>
                  <ButtonLink href="/register" className="w-full">
                    Create account
                  </ButtonLink>
                  <ButtonLink
                    href="/seller/onboarding"
                    variant="ghost"
                    className="w-full text-accent-700"
                  >
                    Start selling
                    <ArrowUpRight aria-hidden="true" className="size-4" />
                  </ButtonLink>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
