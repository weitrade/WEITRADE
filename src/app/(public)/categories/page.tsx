import { getLocale } from "next-intl/server";
import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ArrowRight, Compass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { marketplaceCategories } from "@/config/categories";
import { CategoryTile } from "@/components/shared/category-tile";
import { PublicPageHero } from "@/components/shared/public-page-hero";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Categories"),
    description: translated(
      "Explore the Weitrade marketplace departments, from electronics and fashion to food, beauty and home.",
    ),
  };
}

export default function CategoriesPage() {
  const localize = translator(useLocale());

  return (
    <>
      <PublicPageHero
        eyebrow={localize("Marketplace departments")}
        title={
          <>
            {localize("Everything you need,")}{" "}
            <span className="font-editorial font-medium italic text-gold-300">
              {localize("neatly arranged.")}
            </span>
          </>
        }
        description={localize(
          "These are the departments every Weitrade shop can sell in. Pick one to browse published products and approved shops in that category.",
        )}
      />

      <section className="container-page py-10 sm:py-14">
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
                {localize("Browse products by category")}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
                {localize(
                  "Published products from approved shops appear by category. We never show placeholder stock.",
                )}
              </p>
            </div>
          </div>
          <ButtonLink href="/search" variant="secondary" className="shrink-0">
            {localize("Open search")}
            <ArrowRight aria-hidden="true" className="size-4" />
          </ButtonLink>
        </div>

        <Alert
          variant="info"
          className="mt-5"
          title={localize("Building a shop?")}
        >
          <p>
            {localize(
              "Shop categories are live in the storefront builder — pick one when you create or edit your shop. Product-level category browsing is live now.",
            )}{" "}
            <Link
              href="/seller/onboarding"
              className="font-semibold underline underline-offset-4"
            >
              {localize("See seller onboarding")}
            </Link>
            .
          </p>
        </Alert>
      </section>
    </>
  );
}
