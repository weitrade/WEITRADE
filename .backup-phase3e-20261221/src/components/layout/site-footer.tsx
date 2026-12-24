import { MapPin, ShieldCheck } from "lucide-react";
import Link from "next/link";

import { companyInfo, siteConfig } from "@/config/site";
import { Logo } from "@/components/ui/logo";

const footerGroups = [
  {
    title: "Marketplace",
    links: [
      { label: "Browse the marketplace", href: "/search" },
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
    ],
  },
  {
    title: "Your account",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Create account", href: "/register" },
      { label: "My account", href: "/customer/dashboard" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="bg-brand-950 text-brand-100/75">
      <div className="container-page py-14 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[1.25fr_2fr] lg:gap-16">
          <div className="max-w-sm">
            <Logo tone="light" />
            <p className="mt-4 text-sm leading-relaxed text-brand-100/70">
              A digital shopping mall for independent Rwandan sellers and the
              customers who love to shop local.
            </p>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-brand-100/60">
              <span className="inline-flex items-center gap-1.5">
                <MapPin aria-hidden="true" className="size-3.5 text-accent-300" />
                {siteConfig.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck aria-hidden="true" className="size-3.5 text-accent-300" />
                Secure accounts, strict shop access
              </span>
            </div>
          </div>

          <div className="grid gap-8 sm:grid-cols-3">
            {footerGroups.map((group) => (
              <div key={group.title}>
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-50">
                  {group.title}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {group.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        href={link.href}
                        className="rounded text-sm text-brand-100/70 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-brand-100/55 sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {new Date().getFullYear()} {companyInfo.name}. All rights reserved.
          </p>
          <p>Built for {siteConfig.country} · {siteConfig.timezone}</p>
        </div>
      </div>
    </footer>
  );
}
