import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PhaseNoticePage } from "@/components/shared/phase-notice-page";
import { customerPlannedSections } from "@/config/planned";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(customerPlannedSections).map((section) => ({ section }));
}

interface CustomerSectionPageProps {
  params: Promise<{ section: string }>;
}

export async function generateMetadata({
  params,
}: CustomerSectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const planned = customerPlannedSections[section];
  return { title: planned ? planned.title : "Not found" };
}

export default async function CustomerSectionPage({
  params,
}: CustomerSectionPageProps) {
  const { section } = await params;
  const planned = customerPlannedSections[section];

  if (!planned) notFound();

  return (
    <PhaseNoticePage
      section={planned}
      backHref="/customer/dashboard"
      backLabel="Back to customer dashboard"
      areaLabel="Customer workspace"
    />
  );
}
