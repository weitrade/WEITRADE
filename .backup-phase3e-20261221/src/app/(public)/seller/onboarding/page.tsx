import {
  ArrowRight,
  CircleCheck,
  Clock,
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
import { SectionHeading } from "@/components/shared/section-heading";
import { SellerStatusBadge } from "@/components/shared/status-badge";
import { Alert, type AlertVariant } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { getCategoryDefinition } from "@/config/marketplace";
import { getAuthContext } from "@/lib/auth/session";
import { getMySellerApplication } from "@/lib/data/seller";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { formatDate } from "@/lib/utils";
import type { SellerApplication, SellerStatus } from "@/types/domain";

export const metadata: Metadata = {
  title: "Sell on Weitrade",
  description:
    "Apply to sell on Weitrade, Rwanda's multi-vendor marketplace. Submit your business details for review, then create and customise your own storefront.",
};

const journeySteps = [
  {
    title: "Create your account",
    phase: "Live now",
    description:
      "Register with your email and set up your profile. One account works for both shopping and selling.",
  },
  {
    title: "Apply to sell",
    phase: "Live now",
    description:
      "Complete five short steps and submit your business details for review. A marketplace administrator checks every application; you cannot approve yourself.",
  },
  {
    title: "Build your storefront",
    phase: "Live now",
    description:
      "After approval, claim a unique /shop/ address, add your logo, cover image, brand colour, location and contact details, then submit it for review.",
  },
  {
    title: "List products and sell",
    phase: "Phases 3–5",
    description:
      "Add your catalogue, receive orders, manage delivery and choose the seller plan that fits your growth.",
  },
] as const;

const toolkit = [
  {
    icon: Store,
    title: "A storefront with your name",
    phase: "Live now",
    description:
      "Your own /shop/ address, logo, cover image, brand palette, opening hours and story on a marketplace customers already trust.",
  },
  {
    icon: MapPin,
    title: "Local discovery",
    phase: "Phase 3",
    description:
      "Help nearby customers find you by district, with pickup and delivery details on your shop page.",
  },
  {
    icon: Rocket,
    title: "Tools to grow",
    phase: "Phase 5",
    description:
      "Seller plans, premium themes, listing packages and sponsored placements when you are ready for more reach.",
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
    country: "RW",
    latitude: application.latitude === null ? "" : String(application.latitude),
    longitude: application.longitude === null ? "" : String(application.longitude),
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
    <>
      <section className="noise-panel relative overflow-hidden text-white">
        <div
          aria-hidden="true"
          className="dot-grid pointer-events-none absolute inset-0 opacity-[0.12] [mask-image:linear-gradient(to_bottom_left,black,transparent_72%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-32 size-[26rem] rounded-full border border-white/10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-16 size-64 rounded-full border border-accent-300/25"
        />

        <div className="container-page relative grid gap-12 py-14 sm:py-18 lg:grid-cols-[1.06fr_0.94fr] lg:items-center lg:gap-14 lg:py-20">
          <div>
            <p className="flex items-center gap-2 text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-accent-200">
              <span aria-hidden="true" className="h-px w-5 bg-accent-300" />
              Sell on Weitrade
            </p>
            <h1 className="mt-4 font-display text-[2.35rem] font-extrabold leading-[1.04] tracking-[-0.045em] text-white sm:text-[3.2rem] xl:text-[3.65rem]">
              Open your shop{" "}
              <span className="font-editorial font-medium italic tracking-[-0.025em] text-accent-200">
                on Weitrade.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-[0.9375rem] leading-relaxed text-brand-50/75 sm:text-base">
              Weitrade is a digital shopping mall built for independent Rwandan
              sellers. Bring your own brand, claim your own shop address and meet
              customers who are already browsing the marketplace.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              {isSeller ? (
                <ButtonLink href="/seller/dashboard" variant="accent" size="lg">
                  Open seller workspace
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
              ) : auth ? (
                <>
                  <ButtonLink href="#application" variant="accent" size="lg">
                    {application ? "View my application" : "Start my application"}
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </ButtonLink>
                  <ButtonLink
                    href="/customer/dashboard"
                    variant="outline-light"
                    size="lg"
                  >
                    Go to my account
                  </ButtonLink>
                </>
              ) : (
                <>
                  <ButtonLink
                    href="/register?intent=seller"
                    variant="accent"
                    size="lg"
                  >
                    Create seller account
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </ButtonLink>
                  <ButtonLink
                    href="/login?next=%2Fseller%2Fonboarding"
                    variant="outline-light"
                    size="lg"
                  >
                    I already have an account
                  </ButtonLink>
                </>
              )}
            </div>

            <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-brand-50/60">
              <Clock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              Seller applications, admin review and storefront creation are live
              today. Product catalogues arrive in Phase 3. No payment is needed to
              apply.
            </p>
          </div>

          <div className="rounded-panel border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-200">
                How selling works
              </p>
              <Badge variant="outline" className="border-white/20 text-brand-50/80">
                Phase 2 live
              </Badge>
            </div>

            <ol className="mt-4 divide-y divide-white/10">
              {journeySteps.map((step, index) => (
                <li
                  key={step.title}
                  className="flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-0"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-white/10 font-display text-xs font-extrabold text-white">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <p className="font-display text-sm font-bold tracking-[-0.015em] text-white">
                        {step.title}
                      </p>
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[0.6rem] font-semibold uppercase tracking-[0.08em] text-brand-50/70">
                        {step.phase}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-brand-50/65">
                      {step.description}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {auth ? (
        <section
          id="application"
          className="container-page scroll-mt-24 space-y-6 pt-10 sm:pt-12"
        >
          {notice === "submitted" ? (
            <Alert variant="success" title="Application submitted">
              Your seller application has been sent to a marketplace administrator
              for review. You can follow its status on this page.
            </Alert>
          ) : null}
          {notice === "resubmitted" ? (
            <Alert variant="success" title="Application resubmitted">
              Your updated application is back in the review queue. You can follow
              its status on this page.
            </Alert>
          ) : null}
          {intent === "seller" && !application && notice !== "submitted" ? (
            <Alert variant="success" title="Your account is ready">
              Welcome to Weitrade! You are signed in as{" "}
              {accountEmail || "your account"}. Complete the seller application
              below to request seller access.
            </Alert>
          ) : null}

          {applicationResult.error ? (
            <Alert variant="error">{applicationResult.error}</Alert>
          ) : application ? (
            <>
              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-surface-muted/60 px-6 py-4">
                  <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                    Your seller application
                  </h2>
                  <SellerStatusBadge status={application.status} />
                </div>

                <CardBody className="space-y-6">
                  <Alert
                    variant={applicationMessages[application.status].variant}
                    title={applicationMessages[application.status].title}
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
                          ? "Reviewer requested changes"
                          : "Reviewer note"
                      }
                    >
                      {latestNote.note ? (
                        <>
                          &ldquo;{latestNote.note}&rdquo;
                          {latestNote.createdAt ? (
                            <span className="mt-1 block text-xs opacity-80">
                              Shared {formatDate(latestNote.createdAt)}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        "No written note was left. Update your details below and resubmit for another review."
                      )}
                    </Alert>
                  ) : null}

                  {canEdit ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <ButtonLink href="#application-form">
                        {application.status === "draft"
                          ? "Continue application"
                          : "Edit & resubmit application"}
                        <ArrowRight aria-hidden="true" className="size-4" />
                      </ButtonLink>
                      <span className="text-xs text-muted">
                        {application.status === "draft"
                          ? "Saved drafts are private and never enter the review queue until submitted."
                          : "Only rejected or changes-requested applications can be resubmitted."}
                      </span>
                    </div>
                  ) : null}

                  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[
                      { label: "Business name", value: application.businessName },
                      {
                        label: "Category",
                        value:
                          getCategoryDefinition(application.businessCategory)?.name ??
                          readableValue(application.businessCategory),
                      },
                      {
                        label: "Your name",
                        value: readableValue(application.ownerFullName),
                      },
                      { label: "Business email", value: application.businessEmail },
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
                          [application.shopContactEmail, application.shopContactPhone]
                            .filter(Boolean)
                            .join(" · ") || "Not provided",
                      },
                      {
                        label: "Terms accepted",
                        value: application.termsAcceptedAt
                          ? formatDate(application.termsAcceptedAt)
                          : "Not yet accepted",
                      },
                      {
                        label: "Submitted",
                        value: application.submittedAt
                          ? formatDate(application.submittedAt)
                          : "Not submitted yet",
                      },
                      {
                        label: "Last updated",
                        value: formatDate(application.updatedAt),
                      },
                    ].map((item) => (
                      <div key={item.label} className="min-w-0">
                        <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          {item.label}
                        </dt>
                        <dd className="mt-1 break-words text-sm text-ink-soft">
                          {item.value}
                        </dd>
                      </div>
                    ))}
                    <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                      <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                        Business description
                      </dt>
                      <dd className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                        {readableValue(application.businessDescription)}
                      </dd>
                    </div>
                    {application.shopDescription ? (
                      <div className="min-w-0 sm:col-span-2 lg:col-span-3">
                        <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                          Shop description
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
                        Review history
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
                                {formatDate(note.createdAt, {
                                  day: "numeric",
                                  month: "short",
                                  year: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </span>
                            </div>
                            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-soft">
                              {note.note || "No written note was added."}
                            </p>
                            <p className="mt-1.5 text-xs text-muted">
                              {note.createdByName ?? "Weitrade review team"}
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
                            Open seller workspace
                            <ArrowRight aria-hidden="true" className="size-4" />
                          </ButtonLink>
                          <ButtonLink href="/seller/shops/new" variant="secondary">
                            Create a shop
                          </ButtonLink>
                        </>
                      ) : (
                        <p className="text-sm text-muted">
                          Seller access is being synced to your account. Refresh this
                          page in a moment to open your workspace.
                        </p>
                      )}
                    </div>
                  ) : null}
                </CardBody>
              </Card>

              {canEdit ? (
                <Card id="application-form" className="scroll-mt-24">
                  <CardBody>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                          {application.status === "draft"
                            ? "Resume your application"
                            : "Update & resubmit"}
                        </p>
                        <h2 className="mt-1.5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                          {application.status === "draft"
                            ? "Continue your seller application"
                            : "Update your seller application"}
                        </h2>
                        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
                          {application.status === "draft"
                            ? "Your progress is saved. Continue through the five steps and submit when you are ready for review."
                            : "Correct anything the reviewer flagged, save a draft if you need more time, then resubmit for another review."}
                        </p>
                      </div>
                      <Badge variant="warning">Action needed</Badge>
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
            <Card id="application-form" className="scroll-mt-24">
              <CardBody>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                      Seller application
                    </p>
                    <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.03em] text-ink">
                      Apply to sell on Weitrade
                    </h2>
                    <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                      Tell us about you, your business, your location in Rwanda and
                      the shop you want to open. Save a draft at any step. A
                      marketplace administrator reviews every submitted application
                      before seller access is granted.
                    </p>
                  </div>
                  <Badge variant="brand">Customer account</Badge>
                </div>
                <div className="mt-6">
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
      ) : (
        <section id="application" className="container-page scroll-mt-24 pt-10 sm:pt-12">
          <Card>
            <CardBody>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                    Ready to apply?
                  </p>
                  <h2 className="mt-1.5 font-display text-2xl font-bold tracking-[-0.03em] text-ink">
                    Sign in to start your seller application
                  </h2>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">
                    Applications are linked to your Weitrade account so you can save
                    drafts, track review, read reviewer notes and resubmit if changes
                    are requested.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-3">
                  <ButtonLink href="/register?intent=seller" size="lg">
                    Create account
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </ButtonLink>
                  <ButtonLink
                    href="/login?next=%2Fseller%2Fonboarding"
                    variant="secondary"
                    size="lg"
                  >
                    Sign in
                  </ButtonLink>
                </div>
              </div>
            </CardBody>
          </Card>
        </section>
      )}

      <section
        id="how-it-works"
        className="container-page scroll-mt-28 py-14 sm:py-18 lg:py-20"
      >
        <SectionHeading
          eyebrow="How it works"
          title="From first account to first sale"
          description="A clear path with no shortcuts around review. Every application and shop is checked before customers can find it."
        />

        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {journeySteps.map((step, index) => (
            <li
              key={step.title}
              className="flex flex-col rounded-card border border-line bg-surface p-5 shadow-soft"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="flex size-9 items-center justify-center rounded-full bg-brand-100 font-display text-sm font-extrabold text-brand-800">
                  0{index + 1}
                </span>
                <Badge variant={step.phase === "Live now" ? "brand" : "outline"}>
                  {step.phase}
                </Badge>
              </div>
              <h3 className="mt-4 font-display text-lg font-bold tracking-[-0.02em] text-ink">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{step.description}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-[#f2eee6]/70 py-14 sm:py-18 lg:py-20">
        <div className="container-page">
          <SectionHeading
            eyebrow="Built for your shop"
            title="More than a listing page"
            description="Weitrade is designed as a real marketplace, not a classifieds board. Here is what is ready for sellers today and what is still ahead."
            action={<Badge variant="accent">Seller tools</Badge>}
          />

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {toolkit.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="flex flex-col rounded-card border border-line bg-surface p-6 shadow-soft"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-brand-100 text-brand-800">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <Badge variant={item.phase === "Live now" ? "brand" : "outline"}>
                      {item.phase}
                    </Badge>
                  </div>
                  <h3 className="mt-5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
                </article>
              );
            })}
          </div>

          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-ink-soft/80">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck aria-hidden="true" className="size-4 text-brand-600" />
              Admin-reviewed applications and shops
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CircleCheck aria-hidden="true" className="size-4 text-brand-600" />
              No self-assigned seller or admin roles
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Wallet aria-hidden="true" className="size-4 text-brand-600" />
              Prices and plans in RWF
            </span>
          </div>
        </div>
      </section>

      <section className="container-page py-14 sm:py-18 lg:py-20">
        <div className="rounded-panel border border-line bg-surface px-6 py-10 text-center shadow-soft sm:px-10 sm:py-12">
          <Badge variant="accent">Phase 2 is live</Badge>
          <h2 className="mx-auto mt-4 max-w-2xl font-display text-3xl font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-4xl">
            Your storefront starts with an application.
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-[0.9375rem] leading-relaxed text-muted">
            {isSeller
              ? "Your seller workspace is ready. Build your shop, pick your brand colour and submit it for review."
              : auth
                ? application
                  ? "Track your application above. Once approved, you can create and customise your shop."
                  : "Complete your seller application above. Once approved, you can create and customise your shop."
                : "Create one account now. After approval you can claim your /shop/ address, add your brand and submit it for review."}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            {isSeller ? (
              <ButtonLink href="/seller/dashboard" size="lg">
                Open seller workspace
                <ArrowRight aria-hidden="true" className="size-4" />
              </ButtonLink>
            ) : auth ? (
              <>
                <ButtonLink href="#application" size="lg">
                  Go to my application
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
                <ButtonLink href="/" variant="secondary" size="lg">
                  Browse the marketplace
                </ButtonLink>
              </>
            ) : (
              <>
                <ButtonLink href="/register?intent=seller" size="lg">
                  Create seller account
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
                <ButtonLink href="/login" variant="secondary" size="lg">
                  Log in
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
