import {
  ArrowRight,
  CheckCircle2,
  MapPin,
  Search,
  ShieldCheck,
  Store,
} from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";

const popularCategories = [
  { label: "Electronics", slug: "electronics" },
  { label: "Fashion", slug: "fashion" },
  { label: "Home & Living", slug: "home" },
  { label: "Beauty", slug: "beauty" },
];

const trustPoints = [
  { icon: ShieldCheck, label: "Reviewed shops" },
  { icon: Store, label: "Independent local sellers" },
  { icon: MapPin, label: "Built for Rwanda" },
];

const mallHighlights = [
  {
    icon: Store,
    title: "Real businesses only",
    description: "Every shop is reviewed by our team before it goes public.",
    badge: "Live now",
  },
  {
    icon: ShieldCheck,
    title: "One account for everything",
    description: "Shop as a customer, apply to sell, and manage your storefronts under one login.",
    badge: "Live now",
  },
  {
    icon: CheckCircle2,
    title: "Product catalogues live",
    description: "Sellers can add photos, prices in RWF and stock levels, then publish real products.",
    badge: "Phase 3 live",
  },
];

export function Hero() {
  return (
    <section className="hero-wash relative overflow-hidden border-b border-line">
      <div className="container-page relative grid gap-14 py-14 sm:py-16 lg:grid-cols-[1.04fr_0.96fr] lg:items-center lg:gap-12 lg:py-20 xl:py-24">
        <div className="animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-surface/85 px-3 py-1.5 text-xs font-semibold text-brand-800 shadow-[0_1px_2px_rgb(21_36_30_/_0.04)] backdrop-blur">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-accent-500" />
            Rwanda&apos;s digital shopping mall
          </div>

          <h1 className="mt-6 font-display text-[2.65rem] font-extrabold leading-[1.02] tracking-[-0.05em] text-ink sm:text-[3.6rem] xl:text-[4.35rem]">
            Find shops around you.
            <br />
            <span className="font-editorial font-medium italic tracking-[-0.025em] text-brand-700">
              Buy from real businesses.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-relaxed text-ink-soft/85 sm:text-lg">
            Browse local businesses across Rwanda in one place. Every storefront on
            Weitrade is checked before it opens, with one account for shopping and
            selling.
          </p>

          <form
            action="/search"
            method="get"
            role="search"
            className="mt-8 flex flex-col gap-2 rounded-2xl border border-line bg-surface p-2 shadow-soft sm:flex-row sm:items-center sm:rounded-full sm:pl-5"
          >
            <label htmlFor="hero-search" className="sr-only">
              Search shops and categories
            </label>
            <div className="flex flex-1 items-center gap-2.5 px-3">
              <Search aria-hidden="true" className="size-4.5 shrink-0 text-muted" />
              <input
                id="hero-search"
                name="q"
                type="search"
                placeholder="Search shops by name or city"
                className="h-11 w-full bg-transparent text-[0.9375rem] text-ink outline-none placeholder:text-muted/75"
              />
            </div>
            <Button type="submit" className="h-11 px-6">
              Search shops
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </form>

          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span className="mr-1 font-medium">Browse:</span>
            {popularCategories.map((category) => (
              <Link
                key={category.slug}
                href={`/search?category=${category.slug}`}
                className="rounded-full border border-line bg-surface/70 px-3 py-1.5 font-medium text-ink-soft transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
              >
                {category.label}
              </Link>
            ))}
          </div>

          <ul className="mt-9 flex flex-wrap gap-x-7 gap-y-3 border-t border-line/80 pt-6">
            {trustPoints.map((point) => {
              const Icon = point.icon;
              return (
                <li
                  key={point.label}
                  className="flex items-center gap-2 text-[0.8125rem] font-medium text-ink-soft"
                >
                  <Icon aria-hidden="true" className="size-4 text-brand-600" />
                  {point.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="relative mx-auto w-full max-w-[30rem] animate-fade-up [animation-delay:120ms] lg:max-w-none">
          <div
            aria-hidden="true"
            className="dot-grid absolute -right-6 -top-7 size-36 rounded-3xl opacity-60"
          />

          <div className="noise-panel relative overflow-hidden rounded-panel p-6 text-white shadow-lift sm:p-8">
            <div
              aria-hidden="true"
              className="dot-grid pointer-events-none absolute inset-0 opacity-[0.12]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-16 size-56 rounded-full border border-white/10"
            />

            <div className="relative">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-200">
                  Open on Weitrade
                </p>
                <Badge variant="accent">Phase 2 live</Badge>
              </div>

              <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-[-0.03em] text-white sm:text-[1.85rem]">
                Your business, your shop,{" "}
                <span className="font-editorial font-medium italic text-accent-200">
                  your customers.
                </span>
              </h2>

              <ul className="mt-6 space-y-3">
                {mallHighlights.map((item) => {
                  const Icon = item.icon;
                  return (
                    <li
                      key={item.title}
                      className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur-sm"
                    >
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-accent-200">
                        <Icon aria-hidden="true" className="size-4.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-display text-sm font-bold text-white">
                            {item.title}
                          </p>
                          <span className="rounded-full bg-white/12 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-brand-50/85">
                            {item.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-brand-50/75">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="mt-6 flex flex-wrap gap-3">
                <ButtonLink href="/seller/onboarding" variant="accent">
                  Open your shop
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
                <ButtonLink href="/categories" variant="outline-light">
                  Browse categories
                </ButtonLink>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
