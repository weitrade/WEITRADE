import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PhaseNoticePage } from "@/components/shared/phase-notice-page";
import { sellerPlannedSections } from "@/config/planned";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(sellerPlannedSections).map((section) => ({ section }));
}

interface SellerSectionPageProps {
  params: Promise<{ section: string }>;
}

export async function generateMetadata({
  params,
}: SellerSectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const planned = sellerPlannedSections[section];
  return { title: planned ? planned.title : "Not found" };
}

export default async function SellerSectionPage({
  params,
}: SellerSectionPageProps) {
  const { section } = await params;
  const planned = sellerPlannedSections[section];

  if (!planned) notFound();

  return (
    <PhaseNoticePage
      section={planned}
      backHref="/seller/dashboard"
      backLabel="Back to seller dashboard"
      areaLabel="Seller workspace"
    />
  );
}
