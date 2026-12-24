import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { marketplaceCategories } from "@/config/categories";
import { companyInfo } from "@/config/site";
import { Logo } from "@/components/ui/logo";

const footerGroups = [
  {
    title: "Marketplace",
    links: [
      { label: "Browse the marketplace", href: "/search" },
      { label: "Products", href: "/products" },
      { label: "Categories", href: "/categories" },
      { label: "Featured shops", href: "/#featured-shops" },
    ],
  },
  {
    title: "For sellers",
    links: [
      { label: "Sell on Weitrade", href: "/seller/onboarding" },
      { label: "Seller workspace", href: "/seller/dashboard" },
      { label: "Plans & subscriptions", href: "/seller/subscriptions" },
      { label: "Promotions", href: "/seller/promotions" },
    ],
  },
  {
    title: "Your account",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Create account", href: "/register" },
      { label: "My account", href: "/customer/dashboard" },
      { label: "Wishlist", href: "/customer/wishlist" },
    ],
  },
];

export function SiteFooter() {
  const localize = translator(useLocale());

  return (
    <footer className="border-t-4 border-clay bg-brand-950 text-brand-50">
      <div className="container-page py-8 sm:py-12">
        <div className="grid gap-7 lg:grid-cols-[1fr_2fr]">
          <div>
            <Logo tone="light" />
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-brand-100">
              {localize(
                "One place to shop with independent businesses. prices in each shop’s currency.",
              )}
            </p>
            <Link
              href="/seller/onboarding"
              className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-gold-300 hover:underline"
            >
              {localize("Open a shop")}{" "}
              <ArrowUpRight size={15} aria-hidden="true" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
            {footerGroups.map((group) => (
              <nav
                key={group.title}
                aria-label={localize(group.title)}
                className="group last:col-span-2 sm:last:col-span-1"
              >
                <h2 className="market-label mb-2 text-gold-300">
                  {localize(group.title)}
                </h2>
                <ul className="grid group-last:grid-cols-2 sm:group-last:grid-cols-1">
                  {group.links.map((item) => (
                    <li key={item.href}>
                      <Link
                        className="inline-flex min-h-10 items-center py-1 text-sm underline-offset-4 hover:underline"
                        href={item.href}
                      >
                        {localize(item.label)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>
        <details className="mt-5 border-y border-white/20">
          <summary className="cursor-pointer py-4 text-sm font-semibold">
            {localize("Browse departments")}
          </summary>
          <div className="flex flex-wrap gap-x-5 pb-4">
            {marketplaceCategories.map((category) => (
              <Link
                key={category.slug}
                href={`/search?category=${category.slug}`}
                className="inline-flex min-h-10 items-center text-sm hover:underline"
              >
                {localize(category.name)}
              </Link>
            ))}
          </div>
        </details>
        <div className="mt-5 flex flex-wrap justify-between gap-2 text-xs text-brand-100">
          <p>
            © {new Date().getFullYear()} {companyInfo.name}
            {localize(". All rights reserved.")}
          </p>
          <p>{localize("Weitrade · Global marketplace")}</p>
        </div>
      </div>
    </footer>
  );
}
