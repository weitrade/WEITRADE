import { signInPath } from "@/lib/auth/routes";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import {
  ArrowRight,
  MapPin,
  Rocket,
  ShieldCheck,
  Store,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";

import {
  SellerOnboardingForm,
  type SellerOnboardingDefaults,
} from "@/components/forms/seller-onboarding-form";
import { MarketPoster } from "@/components/auth/auth-aside";
import { SellerStatusBadge } from "@/components/shared/status-badge";
import { Alert, type AlertVariant } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { getCategoryDefinition } from "@/config/marketplace";
import { getAuthContext } from "@/lib/auth/session";
import { getMySellerApplication } from "@/lib/data/seller";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { SellerApplication, SellerStatus } from "@/types/domain";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Sell on Weitrade"),
    description: translated(
      "Apply to sell on Weitrade, an international marketplace. Submit your business details for review, then create and customise your own storefront.",
    ),
  };
}

const journeySteps = [
  {
    title: "Create your account",
    description:
      "Register with your email and set up your profile. One account works for both shopping and selling.",
  },
  {
    title: "Apply to sell",
    description:
      "Complete five short steps and submit your business details for review. An administrator reviews your application before you can open a shop.",
  },
  {
    title: "Build your storefront",
    description:
      "After approval, claim a unique /shop/ address, add your logo, cover image, brand colour, location and contact details, then submit it for review.",
  },
  {
    title: "List products and sell",
    description:
      "Add your catalogue with prices in each shop’s currency, publish products, receive orders and message customers from your seller workspace.",
  },
] as const;

const toolkit = [
  {
    icon: Store,
    title: "A storefront with your name",
    description:
      "Your own /shop/ address, logo, cover image, brand palette, opening hours and story in one place.",
  },
  {
    icon: MapPin,
    title: "Local discovery",
    description:
      "Share your district, city and pickup details so customers can find and contact your shop. Map-based nearby search is on the roadmap.",
  },
  {
    icon: Rocket,
    title: "Tools to grow",
    description:
      "Seller plans, promotions and commission records are available in your seller workspace to help you grow.",
  },
] as const;

const applicationMessages: Record<
  SellerStatus,
  { variant: AlertVariant; title: string; body: string }
> = {
  draft: {
    variant: "info",
    title: "Your application is saved as a draft",
    body: "It has not been sent for review yet. Continue where you left off and submit when every section is complete. Shop creation unlocks after approval.",
  },
  pending: {
    variant: "info",
    title: "Your application is under review",
    body: "A marketplace administrator will check your business details. You cannot approve your own application. You can follow progress on this page.",
  },
  changes_requested: {
    variant: "warning",
    title: "A reviewer asked for changes",
    body: "Read the reviewer's note, update the highlighted details below and resubmit. Your application returns to the review queue once you resubmit.",
  },
  approved: {
    variant: "success",
    title: "Your seller account is approved",
    body: "Your seller role is active. Head to your seller workspace to create a shop, customise its storefront and submit it for review.",
  },
  rejected: {
    variant: "warning",
    title: "Your application was not approved",
    body: "Read the reviewer's note, correct your details below and resubmit when ready. Your customer account still works normally.",
  },
  suspended: {
    variant: "warning",
    title: "Your seller account is suspended",
    body: "Seller access is paused while a marketplace administrator reviews your account. Business details cannot be edited while it is suspended.",
  },
};

interface SellerOnboardingPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function applicationDefaults(
  application: SellerApplication,
  accountEmail: string,
  accountId: string,
): SellerOnboardingDefaults {
  return {
    accountId,
    ownerFullName: application.ownerFullName ?? "",
    profileImageUrl: application.profileImageUrl ?? "",
    businessName: application.businessName,
    businessCategory: application.businessCategory ?? "",
    businessDescription: application.businessDescription ?? "",
    businessEmail: application.businessEmail || accountEmail,
    businessPhone: application.businessPhone ?? "",
    businessType: application.businessType ?? "",
    websiteUrl: application.websiteUrl ?? "",
    registrationInfo: application.registrationInfo ?? "",
    operatingStatus: application.operatingStatus ?? "",
    businessAddress: application.businessAddress ?? "",
    addressDescription: application.addressDescription ?? "",
    province: application.province ?? "",
    district: application.district ?? "",
    sector: application.sector ?? "",
    city: application.city ?? "",
    country: application.country,
    preferredCurrency: application.preferredCurrency ?? "RWF",
    latitude: application.latitude === null ? "" : String(application.latitude),
    longitude:
      application.longitude === null ? "" : String(application.longitude),
    shopName: application.shopName ?? "",
    shopSlug: application.shopSlug ?? "",
    shopDescription: application.shopDescription ?? "",
    shopLogoUrl: application.shopLogoUrl ?? "",
    shopCoverUrl: application.shopCoverUrl ?? "",
    shopBrandColor: application.shopBrandColor ?? "forest",
    shopContactEmail: application.shopContactEmail ?? "",
    shopContactPhone: application.shopContactPhone ?? "",
    shopOpeningHours: application.shopOpeningHours ?? "",
    termsAccepted: application.termsAcceptedAt ? "on" : "",
  };
}

function readableValue(value: string | null | undefined) {
  return value && value.trim() !== "" ? value : "Not provided";
}

export default async function SellerOnboardingPage({
  searchParams,
}: SellerOnboardingPageProps) {
  const localize = translator(await getLocale());

  const params = await searchParams;
  const intent = params.intent === "seller" ? "seller" : null;
  const notice = typeof params.notice === "string" ? params.notice : null;
  const configured = isSupabaseConfigured();
  const mapEnabled = process.env.NEXT_PUBLIC_MAPS_EMBED_ENABLED === "true";

  const auth = await getAuthContext();
  const applicationResult = auth
    ? await getMySellerApplication(auth.user.id)
    : { data: null, error: null };
  const application = applicationResult.data;
  const isSeller = Boolean(auth?.isSeller);

  const metadataName =
    typeof auth?.user.user_metadata?.full_name === "string"
      ? auth.user.user_metadata.full_name
      : "";
  const accountEmail = auth?.user.email ?? auth?.profile?.email ?? "";
  const applyDefaults: SellerOnboardingDefaults = {
    ownerFullName: auth?.profile?.fullName || metadataName,
    businessEmail: accountEmail,
    businessPhone: auth?.profile?.phone ?? "",
    accountId: auth?.user.id ?? "",
  };

  const latestNote = application?.reviewNotes[0] ?? null;
  const canEdit =
    application !== null &&
    (application.status === "draft" ||
      application.status === "rejected" ||
      application.status === "changes_requested");

  const defaultOnboardingStep =
    application && application.currentStep >= 1
      ? Math.min(4, application.currentStep - 1)
      : 0;

  return (
    <div className="container-page py-6 [overflow-wrap:anywhere] sm:py-10">
      {!auth ? (
        <section
          id="application"
          className="grid scroll-mt-24 items-center gap-8 lg:grid-cols-2 lg:gap-14"
        >
          <MarketPoster
            title={localize("Open your shop on")}
            accent="Weitrade."
          >
            <p>
              {localize(
                "Introduce your business to new customers. Applying is free.",
              )}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ButtonLink href="/register?intent=seller" variant="accent">
                {localize("Create an account")} <ArrowRight size={17} />
              </ButtonLink>
              <ButtonLink
                href={signInPath("/seller/onboarding")}
                variant="outline-light"
              >
                {localize("Sign in to apply")}
              </ButtonLink>
            </div>
          </MarketPoster>
          <div>
            <p className="market-label">{localize("Seller guide")}</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-brand-950">
              {localize("How selling works")}
            </h2>
            <ol className="mt-5 divide-y divide-line">
              {journeySteps.map((item, index) => (
                <li key={item.title} className="flex gap-4 py-4">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand-50 font-display font-bold text-brand-800">
                    0{index + 1}
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-bold text-brand-950">
                      {localize(item.title)}
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-muted">
                      {localize(item.description)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-3 flex items-start gap-2 text-sm text-muted">
              <Wallet size={18} className="shrink-0" />
              {localize(
                "Arrange payments directly with customers. Choose your shop currency. Subscription plans are priced in RWF.",
              )}
            </p>
          </div>
        </section>
      ) : (
        <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 rounded-panel bg-brand-950 p-6 text-white sm:p-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.16em] text-gold-300">
              {localize("Sell on Weitrade")}
            </p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight sm:text-4xl">
              {localize("Your seller")}{" "}
              <em className="font-editorial font-normal text-gold-300">
                {localize("application.")}
              </em>
            </h1>
          </div>
          <div className="flex flex-wrap gap-3">
            {isSeller ? (
              <ButtonLink href="/seller/dashboard" variant="accent">
                {localize("Seller workspace")} <ArrowRight size={16} />
              </ButtonLink>
            ) : (
              <ButtonLink href="/customer/dashboard" variant="outline-light">
                {localize("My account")}
              </ButtonLink>
            )}
            {canEdit && (
              <ButtonLink href="#application-form" variant="accent">
                {application?.status === "draft"
                  ? localize("Resume draft")
                  : localize("Update application")}
              </ButtonLink>
            )}
          </div>
        </header>
      )}
      {auth ? (
        <section
          id="application"
          className="mx-auto max-w-5xl scroll-mt-24 space-y-6 pt-6"
        >
          {notice === "submitted" ? (
            <Alert variant="success" title={localize("Application submitted")}>
              {localize(
                "Your seller application has been sent to a marketplace administrator for review. You can follow its status on this page.",
              )}
            </Alert>
          ) : null}
          {notice === "resubmitted" ? (
            <Alert
              variant="success"
              title={localize("Application resubmitted")}
            >
              {localize(
                "Your updated application is back in the review queue. You can follow its status on this page.",
              )}
            </Alert>
          ) : null}
          {intent === "seller" && !application && notice !== "submitted" ? (
            <Alert variant="success" title={localize("Your account is ready")}>
              {localize("Welcome to Weitrade! You are signed in as")}{" "}
              {accountEmail || localize("your account")}
              {localize(
                ". Complete the seller application below to request seller access.",
              )}
            </Alert>
          ) : null}

          {applicationResult.error ? (
            <Alert variant="error">{localize(applicationResult.error)}</Alert>
          ) : application ? (
            <>
              <Card className="overflow-hidden rounded-panel">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-muted/60 px-6 py-4">
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    {localize("Your seller application")}
                  </h2>
                  <SellerStatusBadge status={application.status} />
                </div>

                <CardBody className="space-y-6">
                  <Alert
                    variant={applicationMessages[application.status].variant}
                    title={localize(
                      applicationMessages[application.status].title,
                    )}
                  >
                    {applicationMessages[application.status].body}
                  </Alert>

                  {latestNote &&
                  (application.status === "rejected" ||
                    application.status === "changes_requested") ? (
                    <Alert
                      variant="warning"
                      title={
                        application.status === "changes_requested"
                          ? localize("Reviewer requested changes")
                          : localize("Reviewer note")
                      }
                    >
                      {latestNote.note ? (
                        <>
                          &ldquo;{latestNote.note}&rdquo;
                          {latestNote.createdAt ? (
                            <span className="mt-1 block text-xs opacity-80">
                              {localize("Shared")}{" "}
                              {localize.date(latestNote.createdAt)}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        localize(
                          "No written note was left. Update your details below and resubmit for another review.",
                        )
                      )}
                    </Alert>
                  ) : null}

                  {canEdit ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <ButtonLink href="#application-form">
                        {application.status === "draft"
                          ? localize("Continue application")
                          : localize("Edit & resubmit application")}
                        <ArrowRight aria-hidden="true" className="size-4" />
                      </ButtonLink>
                      <span className="text-xs text-muted">
                        {application.status === "draft"
                          ? localize(
                              "Saved drafts are private and never enter the review queue until submitted.",
                            )
                          : localize(
                              "Only rejected or changes-requested applications can be resubmitted.",
                            )}
                      </span>
                    </div>
                  ) : null}

                  <dl className="grid gap-5 rounded-card bg-surface-muted/60 p-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      {
                        label: "Business name",
                        value: application.businessName,
                      },
                      {
                        label: "Category",
                        value:
                          getCategoryDefinition(application.businessCategory)
                            ?.name ??
                          readableValue(application.businessCategory),
                      },
                      {
                        label: "Your name",
                        value: readableValue(application.ownerFullName),
                      },
                      {
                        label: "Business email",
                        value: application.businessEmail,
                      },
                      {
                        label: "Business phone",
                        value: readableValue(application.businessPhone),
                      },
                      {
                        label: "Website",
                        value: readableValue(application.websiteUrl),
                      },
                      {
                        label: "Province & district",
                        value:
                          [application.province, application.district]
                            .filter(Boolean)
                            .join(", ") || "Not provided",
                      },
                      {
                        label: "Sector & city",
                        value:
                          [application.sector, application.city]
                            .filter(Boolean)
                            .join(", ") || "Not provided",
                      },
                      {
                        label: "Address",
                        value:
                          [application.businessAddress, application.country]
                            .filter(Boolean)
                            .join(", ") || "Not provided",
                      },
                      {
                        label: "Proposed shop name",
                        value: readableValue(application.shopName),
                      },
                      {
                        label: "Shop address",
                        value: application.shopSlug
                          ? `/shop/${application.shopSlug}`
                          : "Not provided",
                      },
                      {
                        label: "Shop contact",
                        value:
                          [
                            application.shopContactEmail,
                            application.shopContactPhone,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "Not provided",
                      },
                      {
                        label: "Terms accepted",
                        value: application.termsAcceptedAt
                          ? localize.date(application.termsAcceptedAt)
                          : "Not yet accepted",
                      },
                      {
                        label: "Submitted",
                        value: application.submittedAt
                          ? localize.date(application.submittedAt)
                          : "Not submitted yet",
                      },
                      {
                        label: "Last updated",
                        value: localize.date(application.updatedAt),
                      },
                    ].map((item) => (
                      <div key={item.label} className="min-w-0">
                        <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          {localize(item.label)}
                        </dt>
                        <dd className="mt-1 break-words text-sm text-ink-soft">
                          {item.value}
                        </dd>
                      </div>
                    ))}
                    <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                      <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                        {localize("Business description")}
                      </dt>
                      <dd className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                        {readableValue(application.businessDescription)}
                      </dd>
                    </div>
                    {application.shopDescription ? (
                      <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                        <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          {localize("Shop description")}
                        </dt>
                        <dd className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                          {application.shopDescription}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  {application.reviewNotes.length > 0 ? (
                    <div className="border-t border-line pt-5">
                      <h3 className="font-display text-base font-bold tracking-[-0.015em] text-ink">
                        {localize("Review history")}
                      </h3>
                      <ol className="mt-3 space-y-3">
                        {application.reviewNotes.map((note) => (
                          <li
                            key={note.id}
                            className="rounded-2xl border border-line bg-surface-muted/40 px-4 py-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <SellerStatusBadge status={note.status} />
                              <span className="text-xs text-muted">
                                {localize.date(note.createdAt, {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                              {note.note ||
                                localize("No written note was added.")}
                            </p>
                            <p className="mt-1.5 text-xs text-muted">
                              {note.createdByName ??
                                localize("Weitrade review team")}
                            </p>
                          </li>
                        ))}
                      </ol>
                    </div>
                  ) : null}

                  {application.status === "approved" ? (
                    <div className="flex flex-wrap items-center gap-3 border-t border-line pt-5">
                      {isSeller ? (
                        <>
                          <ButtonLink href="/seller/dashboard">
                            {localize("Open seller workspace")}
                            <ArrowRight aria-hidden="true" className="size-4" />
                          </ButtonLink>
                          <ButtonLink
                            href="/seller/shops/new"
                            variant="secondary"
                          >
                            {localize("Create a shop")}
                          </ButtonLink>
                        </>
                      ) : (
                        <p className="text-sm text-muted">
                          {localize(
                            "Seller access is being synced to your account. Refresh this page in a moment to open your workspace.",
                          )}
                        </p>
                      )}
                    </div>
                  ) : null}
                </CardBody>
              </Card>

              {canEdit ? (
                <Card
                  id="application-form"
                  className="scroll-mt-24 rounded-panel"
                >
                  <CardBody className="p-4 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="mt-1.5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                          {application.status === "draft"
                            ? localize("Continue your seller application")
                            : localize("Update your seller application")}
                        </h2>
                        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                          {application.status === "draft"
                            ? localize(
                                "Your progress is saved. Continue through the five steps and submit when you are ready for review.",
                              )
                            : localize(
                                "Correct anything the reviewer flagged, save a draft if you need more time, then resubmit for another review.",
                              )}
                        </p>
                      </div>
                      <Badge variant="warning">
                        {application.status === "draft"
                          ? localize("Draft")
                          : localize("Action needed")}
                      </Badge>
                    </div>
                    <div className="mt-6">
                      <SellerOnboardingForm
                        configured={configured}
                        mode="edit"
                        defaults={applicationDefaults(
                          application,
                          accountEmail,
                          auth.user.id,
                        )}
                        initialStep={defaultOnboardingStep}
                        reservedSlug={application.shopSlug}
                        mapEnabled={mapEnabled}
                      />
                    </div>
                  </CardBody>
                </Card>
              ) : null}
            </>
          ) : (
            <Card id="application-form" className="scroll-mt-24 rounded-panel">
              <CardBody className="p-4 sm:p-7">
                <p className="text-sm leading-relaxed text-muted">
                  {localize(
                    "Complete five steps and submit for review. You can save a draft at any step.",
                  )}
                </p>
                <div className="mt-4">
                  <SellerOnboardingForm
                    configured={configured}
                    mode="apply"
                    defaults={applyDefaults}
                    mapEnabled={mapEnabled}
                  />
                </div>
              </CardBody>
            </Card>
          )}
        </section>
      ) : null}
      <section className="mt-10 border-t border-line pt-8">
        <h2 className="font-display text-2xl font-bold tracking-tight text-brand-950">
          {localize("Your seller tools")}
        </h2>
        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {toolkit.map(({ title, icon: Icon, description }) => (
            <article
              key={title}
              className="rounded-panel border border-line bg-white p-6 shadow-soft"
            >
              <Icon size={22} className="text-brand-700" />
              <h3 className="mt-4 font-display text-lg font-bold">
                {localize(title)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {localize(description)}
              </p>
            </article>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="flex items-center gap-2 text-sm text-muted">
            <ShieldCheck className="shrink-0 text-brand-700" size={18} />
            {localize(
              "Administrators review seller applications and storefronts.",
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink href="/" variant="secondary">
              {localize("Marketplace")}
            </ButtonLink>
            <ButtonLink
              href={auth ? "#application" : "/register?intent=seller"}
            >
              {auth ? localize("View application") : localize("Get started")}{" "}
              <ArrowRight size={16} />
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
