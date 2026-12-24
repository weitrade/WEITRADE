import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { T, SearchInput } from "@/components/preferences";
import { Search, Globe2, ArrowRight } from "lucide-react";
import Link from "next/link";
import { HeroWebGLStage } from "./hero-webgl-loader";
import { HeroStageFallback } from "./hero-stage-fallback";

export function Hero() {
  const localize = translator(useLocale());

  return (
    <section aria-labelledby="market-title" className="market-hero">
      <div className="container-page grid items-center md:grid-cols-[1.1fr_1fr]">
        <div className="relative z-10 py-8 sm:py-12 lg:py-16">
          <p className="market-label flex items-center gap-2 text-gold-300">
            <Globe2 size={15} aria-hidden="true" />{" "}
            <T id="Global marketplace" />
          </p>
          <h1
            id="market-title"
            className="mt-4 font-display text-[clamp(2rem,5vw,4.75rem)] font-extrabold leading-[1.06] tracking-[-0.05em]"
          >
            <T id="Discover shops." />
            <br />
            <em className="font-editorial font-medium tracking-[-0.035em] text-gold-300">
              <T id="Shop your way." />
            </em>
          </h1>
          <p className="mt-4 max-w-md text-base leading-relaxed text-blue-50 md:text-lg">
            <T id="Explore independent shops, compare prices in each shop’s currency and order directly from reviewed sellers." />
          </p>
          <form
            action="/search"
            role="search"
            aria-label={localize("Marketplace")}
            className="mt-6 flex max-w-xl items-center gap-2 rounded-2xl bg-white p-1.5 pl-4 text-ink shadow-lift focus-within:ring-2 focus-within:ring-gold-300"
          >
            <Search
              aria-hidden="true"
              className="size-5 shrink-0 text-brand-700"
            />
            <SearchInput
              type="search"
              name="q"
              aria-label={localize("Search products and shops")}
              hint={localize("Products or shops")}
              className="h-11 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted"
            />
            <button
              className="flex h-11 items-center gap-2 rounded-xl bg-clay px-3 font-semibold text-white hover:bg-clay-dark sm:px-5"
              aria-label={localize("Search")}
            >
              <span className="hidden sm:inline">
                <T id="Search" />
              </span>
              <ArrowRight size={19} aria-hidden="true" />
            </button>
          </form>
          <div className="mt-3 flex flex-wrap items-center gap-x-6 text-sm font-semibold">
            <Link
              href="/products"
              className="inline-flex min-h-11 items-center gap-2 hover:underline"
            >
              <T id="Browse products" />{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              href="#featured-shops"
              className="inline-flex min-h-11 items-center text-gold-300 hover:underline"
            >
              <T id="Explore shops" />
            </Link>
          </div>
        </div>
        <div className="market-stage relative mx-auto w-full max-w-xl">
          <HeroWebGLStage fallback={<HeroStageFallback />} />
        </div>
      </div>
    </section>
  );
}
