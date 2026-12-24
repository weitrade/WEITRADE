import { ArrowRight, Compass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { marketplaceCategories } from "@/config/categories";
import { CategoryTile } from "@/components/shared/category-tile";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Categories",
  description:
    "Explore the Weitrade marketplace departments, from electronics and fashion to food, beauty and home.",
};

export default function CategoriesPage() {
  return (
    <>
      <section className="hero-wash border-b border-line">
        <div className="container-page py-12 sm:py-16">
          <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-700">
            <span aria-hidden="true" className="h-px w-5 bg-accent-400" />
            Marketplace departments
          </p>
          <h1 className="mt-3 max-w-2xl font-display text-[2.25rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-ink sm:text-5xl">
            Everything you need,{" "}
            <span className="font-editorial font-medium italic text-brand-700">
              neatly arranged.
            </span>
          </h1>
          <p className="mt-4 max-w-2xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
            These are the departments every Weitrade shop can sell in. Pick one to
            see how category search will work when product catalogues go live.
          </p>
        </div>
      </section>

      <section className="container-page py-12 sm:py-16">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {marketplaceCategories.map((category) => (
            <CategoryTile
              key={category.slug}
              category={category}
              size="large"
              className="h-full"
            />
          ))}
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-5 rounded-card border border-line bg-surface p-6 shadow-soft sm:flex-row sm:items-center sm:p-7">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Compass aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Category catalogues open in Phase 3
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
                We do not show placeholder products as if they were real stock. Once
                sellers can add products, each category will fill with real listings
                from approved shops.
              </p>
            </div>
          </div>
          <ButtonLink href="/search" variant="secondary" className="shrink-0">
            Open search
            <ArrowRight aria-hidden="true" className="size-4" />
          </ButtonLink>
        </div>

        <Alert variant="info" className="mt-5" title="Building a shop?">
          <p>
            Shop categories are live in the storefront builder — pick one when you
            create or edit your shop. Product-level category browsing arrives with
            catalogues in Phase 3.{" "}
            <Link
              href="/seller/onboarding"
              className="font-semibold underline underline-offset-4"
            >
              See seller onboarding
            </Link>
            .
          </p>
        </Alert>
      </section>
    </>
  );
}
