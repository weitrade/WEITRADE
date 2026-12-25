import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { T, SearchInput } from "@/components/preferences";
import { ArrowUpRight, Heart, Search, ShoppingBag } from "lucide-react";
import Link from "next/link";

import { marketplaceCategories } from "@/config/categories";
import { publicNav } from "@/config/navigation";
import { getAuthContext } from "@/lib/auth/session";
import { getHomePathForRoles, getRoleLabel } from "@/lib/auth/roles";
import { cn, getInitials } from "@/lib/utils";
import { ButtonLink } from "@/components/ui/button";
import { Logo } from "@/components/ui/logo";
import { AccountMenu, type HeaderUser } from "@/components/layout/account-menu";
import { MobileNav } from "@/components/layout/mobile-nav";

const iconLinkClass =
  "inline-flex size-11 items-center justify-center rounded-xl text-brand-900 transition-colors hover:bg-brand-50";

export async function SiteHeader() {
  const localize = translator(await getLocale());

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
      homeLabel: auth.isAdmin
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
    <header className="sticky top-0 z-40 border-b border-line bg-surface shadow-header">
      <div className="container-page flex min-h-16 items-center gap-1 md:min-h-20 lg:gap-6">
        <Logo wordmarkClassName="max-[359px]:text-lg" />
        <form
          action="/search"
          role="search"
          aria-label={localize("Site search")}
          className="ml-4 hidden min-w-0 max-w-2xl flex-1 items-center rounded-xl border border-line bg-surface-muted px-3 focus-within:border-brand-700 md:flex"
        >
          <SearchInput
            name="q"
            type="search"
            aria-label={localize("Search products and shops")}
            hint={localize("Search products and shops")}
            className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
          />
          <button
            className={iconLinkClass}
            aria-label={localize("Submit search")}
          >
            <Search size={20} aria-hidden="true" />
          </button>
        </form>
        <div className="ml-auto flex shrink-0 items-center sm:gap-1">
          <Link
            href="/search"
            aria-label={localize("Search")}
            className={cn(iconLinkClass, "md:hidden")}
          >
            <Search size={20} aria-hidden="true" />
          </Link>
          <Link
            href="/customer/wishlist"
            aria-label={localize("Wishlist")}
            className={cn(iconLinkClass, "hidden sm:inline-flex")}
          >
            <Heart size={20} aria-hidden="true" />
          </Link>
          <Link
            href="/cart"
            aria-label={localize("Shopping cart")}
            className={iconLinkClass}
          >
            <ShoppingBag size={20} aria-hidden="true" />
          </Link>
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
                <T id="Log in" />
              </ButtonLink>
              <ButtonLink
                href="/seller/onboarding"
                size="sm"
                className="hidden lg:inline-flex"
              >
                <T id="Start selling" />{" "}
                <ArrowUpRight size={16} aria-hidden="true" />
              </ButtonLink>
            </>
          )}
          <MobileNav user={user} />
        </div>
      </div>
      <div className="hidden border-t border-line lg:block">
        <div className="container-page flex items-center gap-6">
          <nav
            aria-label={localize("Main navigation")}
            className="flex shrink-0 gap-5"
          >
            {publicNav.map((item) => (
              <Link key={item.href} href={item.href} className="market-link">
                <T id={item.label} />
              </Link>
            ))}
          </nav>
          <nav
            aria-label={localize("Departments")}
            className="hide-scrollbar flex min-w-0 gap-5 overflow-x-auto border-l border-line pl-6 text-sm text-muted"
          >
            {marketplaceCategories.map((category) => (
              <Link
                key={category.slug}
                href={`/search?category=${category.slug}`}
                className="inline-flex min-h-11 shrink-0 items-center hover:text-brand-700 hover:underline"
              >
                {localize(category.name)}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
