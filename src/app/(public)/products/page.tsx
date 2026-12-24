import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

import {
  Discovery,
  type DiscoveryProps,
} from "@/components/storefront/discovery";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Products"),
    description: translated(
      "Browse products from approved shops. Compare prices in each shop's currency and filter by availability.",
    ),
  };
}

export default async function ProductsPage({ searchParams }: DiscoveryProps) {
  const params = await searchParams;
  const hasEmptyCountry =
    typeof params.country === "string" && params.country.trim() === "";
  const hasEmptyCurrency =
    typeof params.currency === "string" && params.currency.trim() === "";
  if (hasEmptyCountry || hasEmptyCurrency) {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (Array.isArray(value)) {
        for (const v of value) if (v && v.trim() !== "") next.append(key, v);
      } else if (value && value.trim() !== "") {
        next.set(key, value);
      }
    }
    const qs = next.toString();
    redirect(`/products${qs ? `?${qs}` : ""}`);
  }
  return <Discovery mode="products" searchParams={searchParams} />;
}
