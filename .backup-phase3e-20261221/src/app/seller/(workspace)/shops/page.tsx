import type { Metadata } from "next";
import { ArrowRight, Plus, Store } from "lucide-react";
import Link from "next/link";

import { ManagedShopCard } from "@/components/seller/managed-shop-card";
import { PageHeader } from "@/components/shared/page-header";
import { Alert } from "@/components/ui/alert";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { requireRole } from "@/lib/auth/guards";
import { getMySellerApplication } from "@/lib/data/seller";
import { getManagedShops } from "@/lib/data/shops";

export const metadata: Metadata = {
  title: "My shops",
};

export default async function SellerShopsPage() {
  const auth = await requireRole(["seller"], "/seller/shops");
  const [shopsResult, applicationResult] = await Promise.all([
    getManagedShops(),
    getMySellerApplication(auth.user.id),
  ]);

  const shops = shopsResult.data;
  const application = applicationResult.data;
  const canCreateShop = auth.isSeller;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Seller workspace"
        title="My shops"
        description="Every storefront you own or help manage. Each shop has its own public address at /shop/your-slug. Draft, submitted and suspended shops stay private until an administrator approves them."
        actions={
          canCreateShop ? (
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

      {!canCreateShop ? (
        <Alert variant="info" title="Seller access needed to create shops">
          {auth.isAdmin
            ? "Your account is an administrator without the seller role, so you can review shops here but cannot create one. Sign in with an approved seller account to open a shop."
            : "Shop creation unlocks once your seller application is approved by a marketplace administrator."}{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            View seller onboarding
          </Link>
          .
        </Alert>
      ) : application && application.status !== "approved" ? (
        <Alert
          variant={application.status === "suspended" ? "warning" : "info"}
          title={
            application.status === "suspended"
              ? "Your seller account is suspended"
              : "Shop creation unlocks after approval"
          }
        >
          {application.status === "suspended"
            ? "While your seller account is suspended, shops you manage are not shown publicly. Contact the marketplace team if you need help."
            : "Once a marketplace administrator approves your seller application, you can create draft shops and submit them for review. Track your application on the seller onboarding page."}{" "}
          <Link
            href="/seller/onboarding"
            className="font-semibold underline underline-offset-4"
          >
            Track application
          </Link>
          .
        </Alert>
      ) : null}

      {!shopsResult.error && shops.length === 0 ? (
        <EmptyState
          icon={Store}
          eyebrow="Storefront builder"
          title="No shops yet"
          description="Create your first shop by choosing a unique /shop/ address, adding your logo, cover image, brand colour, location and contact details. Save a draft as often as you like, then submit it for review when it is ready."
          action={
            canCreateShop ? (
              <ButtonLink href="/seller/shops/new">
                <Plus aria-hidden="true" className="size-4" />
                Create a shop
              </ButtonLink>
            ) : (
              <ButtonLink href="/seller/onboarding" variant="secondary">
                Seller onboarding
              </ButtonLink>
            )
          }
          secondaryAction={
            canCreateShop ? (
              <ButtonLink href="/seller/dashboard" variant="ghost">
                Back to dashboard
              </ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {shops.map((shop) => (
              <ManagedShopCard key={shop.id} shop={shop} />
            ))}
          </div>
          <Alert variant="info" title="Only approved, active shops are public">
            A shop is visible to customers only when its status is approved or active.
            Preview any shop privately from its card. Administrators review every
            submission and can request changes, reject or suspend a shop with a written
            reason.
          </Alert>
        </>
      )}
    </div>
  );
}
