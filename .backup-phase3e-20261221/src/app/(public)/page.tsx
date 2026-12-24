import { ArrowRight, ShieldCheck, Store, Wallet } from "lucide-react";
import type { Metadata } from "next";

import { marketplaceCategories } from "@/config/categories";
import { getFeaturedShops } from "@/lib/data/shops";
import { FeaturedShops } from "@/components/home/featured-shops";
import { Hero } from "@/components/home/hero";
import { NearbyShops } from "@/components/home/nearby-shops";
import { PopularProducts } from "@/components/home/popular-products";
import { SellerRoadmapDialog } from "@/components/home/seller-roadmap-dialog";
import { CategoryTile } from "@/components/shared/category-tile";
import { SectionHeading } from "@/components/shared/section-heading";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: {
    absolute: "Weitrade — Rwanda's multi-vendor marketplace",
  },
};

const sellerBenefits = [
  {
    icon: Store,
    title: "A storefront of your own",
    phase: "Live now",
    description:
      "A unique /shop/ address, your logo, cover image, approved brand colour, location and contact details.",
  },
  {
    icon: Wallet,
    title: "Room to grow",
    phase: "Phase 5",
    description:
      "Seller plans, premium themes and sponsored placements to help your shop stand out.",
  },
  {
    icon: ShieldCheck,
    title: "Secure from the start",
    phase: "Live now",
    description:
      "Clear account roles, reviewed shop status and strict access controls protect every shop.",
  },
] as const;

export default async function HomePage() {
  const featuredShops = await getFeaturedShops(3);

  return (
    <>
      <Hero />

      <section className="container-page py-16 sm:py-20">
        <SectionHeading
          eyebrow="Categories"
          title="Shop by category"
          description="Eight clear departments make it easy to find what you need across every Weitrade shop."
          action={
            <ButtonLink href="/categories" variant="secondary" size="sm">
              All categories
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          }
        />

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          {marketplaceCategories.map((category) => (
            <CategoryTile key={category.slug} category={category} />
          ))}
        </div>
      </section>

      <FeaturedShops shops={featuredShops} />

      <PopularProducts />

      <NearbyShops />

      <section className="container-page pb-16 sm:pb-24">
        <div className="noise-panel relative overflow-hidden rounded-panel px-6 py-10 text-white shadow-lift sm:px-10 sm:py-14 lg:px-16 lg:py-16">
          <div
            aria-hidden="true"
            className="dot-grid pointer-events-none absolute inset-0 opacity-[0.12] [mask-image:linear-gradient(to_bottom_right,black,transparent_72%)]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-28 size-80 rounded-full border border-white/10"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-10 -top-14 size-52 rounded-full border border-accent-300/25"
          />

          <div className="relative grid gap-10 lg:grid-cols-[1.12fr_0.88fr] lg:items-center lg:gap-14">
            <div>
              <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-200">
                <span aria-hidden="true" className="h-px w-5 bg-accent-300" />
                For Rwandan sellers
              </p>
              <h2 className="mt-4 font-display text-[2.1rem] font-extrabold leading-[1.06] tracking-[-0.04em] text-white sm:text-5xl">
                Your shop deserves a{" "}
                <span className="font-editorial font-medium italic tracking-[-0.02em] text-accent-200">
                  bigger street.
                </span>
              </h2>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-brand-50/75 sm:text-base">
                Weitrade is building a digital shopping mall for independent
                Rwandan sellers. Apply to sell today, get reviewed by an
                administrator and build your own storefront.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <ButtonLink href="/seller/onboarding" variant="accent" size="lg">
                  Start selling
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
                <SellerRoadmapDialog />
              </div>

              <p className="mt-4 text-xs text-brand-50/55">
                Creating an account is free. Product catalogues are live; orders and
                payments arrive in later phases.
              </p>
            </div>

            <div>
              <div className="mb-3 flex items-center justify-between gap-3">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-50/60">
                  What sellers get
                </p>
                <Badge variant="outline" className="border-white/20 text-brand-50/80">
                  Roadmap
                </Badge>
              </div>
              <ul className="space-y-3">
                {sellerBenefits.map((benefit) => {
                  const Icon = benefit.icon;
                  return (
                    <li
                      key={benefit.title}
                      className="flex items-start gap-3.5 rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm"
                    >
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-accent-200">
                        <Icon aria-hidden="true" className="size-4.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                          <h3 className="font-display text-sm font-bold tracking-[-0.015em] text-white">
                            {benefit.title}
                          </h3>
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-brand-50/70">
                            {benefit.phase}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-brand-50/65">
                          {benefit.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
