import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { getMySellerApplication } from "@/lib/data/seller";
import { getEntitlements } from "@/lib/data/entitlements";
import type { Metadata } from "next";
import { ArrowLeft, Store } from "lucide-react";
import Link from "next/link";

import { SellerHeader } from "@/components/seller/workspace";
import { ShopForm, type ShopFormValues } from "@/components/seller/shop-form";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { requireRole } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("New shop"),
  };
}

const INITIAL_SHOP_VALUES: ShopFormValues = {
  name: "",
  slug: "",
  description: "",
  category: "",
  brandColor: "forest",
  fontFamily: "manrope",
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
  const localize = translator(await getLocale());

  const auth = await requireRole(["seller"], "/seller/shops/new");
  const { data: profile } = await getMySellerApplication(auth.user.id);
  const configured = isSupabaseConfigured();

  return (
    <div className="space-y-7">
      <div>
        <ButtonLink
          href="/seller/shops"
          variant="ghost"
          size="sm"
          className="-ml-2"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          {localize("Back to my shops")}
        </ButtonLink>
      </div>

      <SellerHeader
        eyebrow={localize("Storefront builder")}
        title={localize("Create a new shop")}
        description={localize(
          "Set up your storefront, then save a draft or submit it for review.",
        )}
      />

      {!auth.isSeller ? (
        <Alert
          variant="warning"
          title={localize("Approved seller access required")}
        >
          {localize(
            "Only approved sellers can create shops. Your account does not have an active seller role right now.",
          )}{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            {localize("View your seller application")}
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
              {localize("New shops start as")}{" "}
              <span className="font-semibold text-ink">
                {localize("drafts")}
              </span>{" "}
              {localize(
                "and stay private to you, your team and administrators. You can edit every detail and preview the storefront before submitting it for review. Only an administrator can approve or activate a shop for customers.",
              )}
            </p>
          </div>

          <ShopForm
            premium={
              configured && Boolean((await getEntitlements(null))?.premium)
            }
            mode="create"
            currency={profile?.preferredCurrency}
            defaults={{
              ...INITIAL_SHOP_VALUES,
              country: profile?.country ?? "RW",
            }}
            configured={configured}
          />
        </>
      )}
    </div>
  );
}
