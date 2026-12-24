import { ArrowUpRight, MapPin, Search } from "lucide-react";
import Link from "next/link";

import { publicNav } from "@/config/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { getHomePathForRoles, getRoleLabel } from "@/lib/auth/roles";
import { getInitials } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { AccountMenu, type HeaderUser } from "@/components/layout/account-menu";
import { MobileNav } from "@/components/layout/mobile-nav";

export async function SiteHeader() {
  const auth = await getAuthContext();

  let user: HeaderUser | null = null;

  if (auth) {
    const fallbackName = auth.user.email?.split("@")[0] ?? "Weitrade user";
    const name = auth.profile?.fullName || fallbackName;
    const roleLabel = getRoleLabel(auth.primaryRole);

    user = {
      name,
      email: auth.user.email ?? auth.profile?.email ?? "",
      homeHref: getHomePathForRoles(auth.roles),
      homeLabel:
        auth.isAdmin
          ? "Admin console"
          : auth.isSeller
            ? "Seller workspace"
            : "My account",
      roleLabel,
      roles: auth.roles,
      initials: getInitials(name),
    };
  }

  return (
    <header className="sticky top-0 z-40">
      <div className="bg-brand-900 text-brand-50">
        <div className="container-page flex h-8 items-center justify-between gap-4 text-[0.6875rem] font-medium tracking-[0.02em]">
          <p className="truncate">Rwanda&apos;s digital shopping mall · Real local businesses</p>
          <p className="hidden items-center gap-1.5 sm:flex">
            <MapPin aria-hidden="true" className="size-3.5 text-accent-300" />
            Built in Kigali for every district
          </p>
        </div>
      </div>

      <div className="border-b border-line bg-canvas/92 backdrop-blur-md supports-[backdrop-filter]:bg-canvas/80">
        <div className="container-page flex h-[4.5rem] items-center gap-4 lg:gap-6">
          <Logo />

          <nav aria-label="Main navigation" className="hidden items-center gap-0.5 md:flex">
            {publicNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-full px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <form
            action="/search"
            method="get"
            role="search"
            className="relative ml-auto hidden w-full max-w-xs flex-1 lg:block"
          >
            <label htmlFor="header-search" className="sr-only">
              Search the marketplace
            </label>
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              id="header-search"
              name="q"
              type="search"
              placeholder="Search shops by name or city"
              className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-ink shadow-[0_1px_2px_rgb(21_36_30_/_0.03)] placeholder:text-muted/75 focus:border-brand-500 focus:outline-none focus:ring-4 focus:ring-brand-500/10"
            />
          </form>

          <div className="ml-auto flex items-center gap-2 lg:ml-0">
            {user ? (
              <AccountMenu user={user} />
            ) : (
              <>
                <ButtonLink
                  href="/login"
                  variant="ghost"
                  size="sm"
                  className="hidden sm:inline-flex"
                >
                  Log in
                </ButtonLink>
                <ButtonLink
                  href="/seller/onboarding"
                  size="sm"
                  className="hidden sm:inline-flex"
                >
                  Start selling
                  <ArrowUpRight aria-hidden="true" className="size-3.5" />
                </ButtonLink>
              </>
            )}

            <MobileNav user={user} />
          </div>
        </div>
      </div>
    </header>
  );
}
