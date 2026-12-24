import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PhaseNoticePage } from "@/components/shared/phase-notice-page";
import { adminPlannedSections } from "@/config/planned";
import { requireAdminMfa } from "@/lib/auth/guards";

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(adminPlannedSections).map((section) => ({ section }));
}

interface AdminSectionPageProps {
  params: Promise<{ section: string }>;
}

export async function generateMetadata({
  params,
}: AdminSectionPageProps): Promise<Metadata> {
  const { section } = await params;
  const planned = adminPlannedSections[section];
  return { title: planned ? planned.title : "Not found" };
}

export default async function AdminSectionPage({
  params,
}: AdminSectionPageProps) {
  const { section } = await params;
  const planned = adminPlannedSections[section];

  if (!planned) notFound();

  await requireAdminMfa(`/admin/${section}`);

  return (
    <PhaseNoticePage
      section={planned}
      backHref="/admin/dashboard"
      backLabel="Back to admin dashboard"
      areaLabel="Admin workspace"
    />
  );
}
