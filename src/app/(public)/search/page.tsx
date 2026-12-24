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
    title: translated("Search"),
    description: translated(
      "Find products and approved shops by keyword, department or location.",
    ),
  };
}

export default async function SearchPage({ searchParams }: DiscoveryProps) {
  const params = await searchParams;
  // Strip empty country/currency params that browsers submit from the filter form
  // so URLs stay clean and match the discovery URL builder.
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
    redirect(`/search${qs ? `?${qs}` : ""}`);
  }
  return <Discovery mode="search" searchParams={searchParams} />;
}
