import type { Metadata } from "next";
import { ArrowLeft, Store } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/shared/page-header";
import { ShopForm, type ShopFormValues } from "@/components/seller/shop-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const metadata: Metadata = {
  title: "New shop",
};

const INITIAL_SHOP_VALUES: ShopFormValues = {
  name: "",
  slug: "",
  description: "",
  category: "",
  brandColor: "forest",
  openingHours: "",
  addressLine: "",
  city: "",
  country: "RW",
  district: "",
  latitude: "",
  longitude: "",
  contactEmail: "",
  contactPhone: "",
  contactWhatsapp: "",
  websiteUrl: "",
  logoUrl: "",
  coverImageUrl: "",
};

export default async function NewShopPage() {
  const auth = await requireRole(["seller"], "/seller/shops/new");
  const configured = isSupabaseConfigured();

  return (
    <div className="space-y-7">
      <div>
        <ButtonLink href="/seller/shops" variant="ghost" size="sm" className="-ml-2">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to my shops
        </ButtonLink>
      </div>

      <PageHeader
        eyebrow="Storefront builder"
        title="Create a new shop"
        description="Choose your shop name and unique /shop/ address, pick a brand colour from the approved palette, and add your story, location and contact details. Save a private draft at any time or submit it for administrator review when it is ready."
      />

      {!auth.isSeller ? (
        <Alert variant="warning" title="Approved seller access required">
          Only approved sellers can create shops. Your account does not have an active
          seller role right now.{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            View your seller application
          </Link>
          .
        </Alert>
      ) : (
        <>
          <div className="flex items-start gap-3 rounded-card border border-line bg-surface-muted/50 p-4 text-sm leading-relaxed text-ink-soft">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Store aria-hidden="true" className="size-4" />
            </span>
            <p>
              New shops start as <span className="font-semibold text-ink">drafts</span>{" "}
              and stay private to you, your team and administrators. You can edit every
              detail and preview the storefront before submitting it for review. Only an
              administrator can approve or activate a shop for customers.
            </p>
          </div>

          <ShopForm
            mode="create"
            defaults={INITIAL_SHOP_VALUES}
            configured={configured}
          />
        </>
      )}
    </div>
  );
}
