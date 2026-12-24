import type { Metadata } from "next";
import {
  ArrowRight,
  CircleCheck,
  Clock,
  MessageSquareText,
  Package,
  Plus,
  ShieldCheck,
  Store,
} from "lucide-react";
import Link from "next/link";

import { ManagedShopCard, isShopPublic } from "@/components/seller/managed-shop-card";
import { PageHeader } from "@/components/shared/page-header";
import { ShopStatusBadge } from "@/components/shared/status-badge";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import {
  getSellerProductContext,
  getSellerProductCounts,
} from "@/lib/data/products";
import { getMySellerApplication } from "@/lib/data/seller";
import { getManagedShopActivity, getManagedShops } from "@/lib/data/shops";
import { formatDate } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Seller dashboard",
};

const applicationAlert = {
  draft: {
    variant: "info" as const,
    title: "Seller application draft",
    body: "Your application is saved as a draft and has not been submitted for review yet. Continue where you left off whenever you are ready. Shop creation unlocks after approval.",
  },
  pending: {
    variant: "info" as const,
    title: "Seller application under review",
    body: "A marketplace administrator will review your business details. You cannot approve your own application, and shop creation unlocks once it is approved.",
  },
  changes_requested: {
    variant: "warning" as const,
    title: "Changes requested on your seller application",
    body: "A marketplace administrator asked for updates. Read the reviewer's note in your application, make the changes and resubmit for review.",
  },
  approved: {
    variant: "success" as const,
    title: "Seller account approved",
    body: "Your seller role is active. Create a shop, customise its storefront and submit it for review whenever you are ready.",
  },
  rejected: {
    variant: "warning" as const,
    title: "Seller application not approved",
    body: "Read the reviewer's note, correct your details and resubmit your application for another review. Your account still works normally for shopping.",
  },
  suspended: {
    variant: "warning" as const,
    title: "Seller account suspended",
    body: "Seller access is paused while a marketplace administrator reviews your account. Shops you manage are hidden from customers until it is reinstated.",
  },
};

export default async function SellerDashboardPage() {
  const auth = await requireRole(["seller"], "/seller/dashboard");
  const [shopsResult, applicationResult, productContextResult] = await Promise.all([
    getManagedShops(),
    getMySellerApplication(auth.user.id),
    getSellerProductContext(),
  ]);

  const shops = shopsResult.data;
  const application = applicationResult.data;
  const productCounts = productContextResult.data
    ? await getSellerProductCounts(productContextResult.data)
    : null;
  const activity =
    shops.length > 0 && !shopsResult.error
      ? await getManagedShopActivity(shops, 6)
      : [];

  const liveCount = shops.filter((shop) => isShopPublic(shop)).length;
  const reviewCount = shops.filter((shop) => shop.status === "pending_review").length;
  const privateCount = shops.length - liveCount;

  const stats = [
    {
      label: "Shops you manage",
      value: shops.length,
      hint: "Owned by you or shared with your team",
      icon: Store,
    },
    {
      label: "Live storefronts",
      value: liveCount,
      hint: "Approved or active and visible to the public",
      icon: CircleCheck,
    },
    {
      label: "Awaiting review",
      value: reviewCount,
      hint: "Submitted to administrators for approval",
      icon: Clock,
    },
    {
      label: "Private shops",
      value: privateCount,
      hint: "Draft, revised, suspended or not yet live",
      icon: ShieldCheck,
    },
  ];

  const showApplicationAlert = !auth.isAdmin || Boolean(application);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Seller workspace"
        title="Your shops, at a glance"
        description="See every storefront you own or help manage and the real product counts for your catalogue. Build your shop, add products and submit shops for administrator review. Drafts and pending shops stay private until they are approved."
        actions={
          auth.isSeller ? (
            <>
              <ButtonLink href="/seller/onboarding" variant="secondary">
                Seller application
              </ButtonLink>
              <ButtonLink href="/seller/shops/new">
                <Plus aria-hidden="true" className="size-4" />
                New shop
              </ButtonLink>
            </>
          ) : (
            <ButtonLink href="/seller/onboarding">
              Seller application
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          )
        }
      />

      {shopsResult.error ? <Alert variant="error">{shopsResult.error}</Alert> : null}

      {showApplicationAlert ? (
        applicationResult.error ? (
          <Alert variant="error">{applicationResult.error}</Alert>
        ) : application ? (
          <Alert
            variant={applicationAlert[application.status].variant}
            title={applicationAlert[application.status].title}
          >
            {applicationAlert[application.status].body}{" "}
            {application.status === "pending" ? (
              <>
                Business:{" "}
                <span className="font-semibold">{application.businessName}</span>.{" "}
              </>
            ) : null}
            <Link
              href="/seller/onboarding"
              className="font-semibold underline underline-offset-4"
            >
              {application.status === "rejected"
                ? "Read the note and resubmit"
                : "View seller application"}
            </Link>
            .
          </Alert>
        ) : (
          <Alert variant="info" title="No seller application on file yet">
            {auth.isAdmin
              ? "Administrator accounts can review shops and sellers. A seller application is only needed for selling."
              : "Complete your seller application so a marketplace administrator can review your business. Approval grants seller access and unlocks shop creation."}{" "}
            <Link
              href="/seller/onboarding"
              className="font-semibold underline underline-offset-4"
            >
              {auth.isAdmin ? "Open seller onboarding" : "Start seller application"}
            </Link>
            .
          </Alert>
        )
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label} className="p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  {stat.label}
                </p>
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <Icon aria-hidden="true" className="size-4" />
                </span>
              </div>
              <p className="mt-3 font-display text-3xl font-extrabold tracking-[-0.04em] text-ink">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-muted">{stat.hint}</p>
            </Card>
          );
        })}
      </div>

      {productCounts ? (
        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                Catalogue
              </p>
              <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-ink">
                Product summary
              </h2>
            </div>
            <ButtonLink href="/seller/products" variant="ghost" size="sm">
              <Package aria-hidden="true" className="size-4" />
              Manage products
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {[
              { label: "Total products", value: productCounts.total },
              { label: "Published", value: productCounts.counts.published },
              { label: "Drafts", value: productCounts.counts.draft },
              { label: "Archived", value: productCounts.counts.archived },
              { label: "Suspended", value: productCounts.counts.suspended },
            ].map((item) => (
              <Card key={item.label} className="p-4">
                <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
                  {item.label}
                </p>
                <p className="mt-2 font-display text-2xl font-extrabold tracking-[-0.04em] text-ink">
                  {item.value}
                </p>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
              Storefronts
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.03em] text-ink">
              Your shops
            </h2>
          </div>
          {shops.length > 4 ? (
            <ButtonLink href="/seller/shops" variant="ghost" size="sm">
              View all {shops.length}
              <ArrowRight aria-hidden="true" className="size-4" />
            </ButtonLink>
          ) : null}
        </div>

        {!shopsResult.error && shops.length === 0 ? (
          <EmptyState
            icon={Store}
            eyebrow="Storefront builder"
            title="Your first shop starts here"
            description={
              auth.isSeller
                ? "Create a storefront by choosing a unique /shop/ address, adding your logo, cover image, brand colour, story and contact details. Save drafts as often as you like, then submit it for administrator review."
                : "Once your seller application is approved, you can create a storefront, customise its brand and submit it for review."
            }
            action={
              auth.isSeller ? (
                <ButtonLink href="/seller/shops/new">
                  <Plus aria-hidden="true" className="size-4" />
                  Create a shop
                </ButtonLink>
              ) : (
                <ButtonLink href="/seller/onboarding">
                  View seller application
                  <ArrowRight aria-hidden="true" className="size-4" />
                </ButtonLink>
              )
            }
            secondaryAction={
              auth.isSeller ? (
                <ButtonLink href="/seller/onboarding" variant="secondary">
                  Seller application
                </ButtonLink>
              ) : undefined
            }
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {shops.slice(0, 4).map((shop) => (
              <ManagedShopCard key={shop.id} shop={shop} />
            ))}
          </div>
        )}
      </section>

      {shops.length > 0 && !shopsResult.error ? (
        <Card>
          <CardBody>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
                  <MessageSquareText aria-hidden="true" className="size-4" />
                </span>
                <div>
                  <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                    Activity
                  </p>
                  <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                    Recent review activity
                  </h2>
                </div>
              </div>
              <Badge variant="outline">Latest {activity.length}</Badge>
            </div>

            {activity.length === 0 ? (
              <p className="mt-4 text-sm leading-relaxed text-muted">
                No review decisions have been recorded for your shops yet. When an
                administrator approves, rejects, requests changes or suspends a shop,
                the decision and note appear here.
              </p>
            ) : (
              <ul className="mt-5 space-y-3">
                {activity.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-muted/40 px-4 py-3.5 sm:flex-row sm:items-start sm:justify-between sm:gap-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          href={`/seller/shops/${item.shopId}/edit`}
                          className="text-sm font-semibold text-ink underline-offset-4 hover:text-brand-700 hover:underline"
                        >
                          {item.shopName}
                        </Link>
                        <ShopStatusBadge status={item.status} />
                      </div>
                      <p className="mt-1.5 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                        {item.note || "No written note was left for this decision."}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-muted">
                      {formatDate(item.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      ) : null}

      <Card className="bg-surface-muted/50">
        <CardBody>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                What comes next
              </p>
              <h2 className="mt-1.5 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                Your seller roadmap
              </h2>
            </div>
            <Badge variant="brand">Catalogue tools live</Badge>
          </div>

          <ul className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {[
              {
                phase: "Live now",
                title: "Storefronts & review",
                text: "Create shops, choose an approved brand colour, upload media and follow administrator decisions.",
              },
              {
                phase: "Live now",
                title: "Seller product catalogue",
                text: "Create draft products, upload photos to private storage, set prices in RWF and stock, then publish or archive. Public catalogue pages come next.",
              },
              {
                phase: "Phase 4",
                title: "Receive orders",
                text: "Confirm orders, set delivery or pickup options and keep customers updated.",
              },
              {
                phase: "Phase 5",
                title: "Plans & growth tools",
                text: "Seller plans, premium storefront themes, sponsored placements and analytics.",
              },
            ].map((item) => (
              <li key={item.phase} className="rounded-2xl border border-line bg-surface p-4">
                <Badge variant={item.phase === "Live now" ? "brand" : "neutral"}>
                  {item.phase}
                </Badge>
                <p className="mt-2.5 font-display text-sm font-bold tracking-[-0.015em] text-ink">
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{item.text}</p>
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
