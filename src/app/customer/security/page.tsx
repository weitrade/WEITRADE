import { T as Translation } from "@/components/preferences";
import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { UserProfile } from "@clerk/nextjs";
import type { Metadata } from "next";
import { KeyRound, ShieldCheck } from "lucide-react";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth/guards";
import { getAccountSecurity } from "@/lib/auth/mfa-server";
import { summarizeSecurity } from "@/lib/auth/security-status";
import { Panel, AccountPage } from "@/components/shared/customer-ui";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("Security & sign-in"),
  };
}

export default async function CustomerSecurityPage() {
  const localize = translator(await getLocale());

  const auth = await requireUser("/customer/security");
  const security = await getAccountSecurity();
  const summary = summarizeSecurity(security.security);
  const identities = auth.user.identities ?? [];
  const emailVerified = Boolean(auth.user.email_confirmed_at);

  return (
    <AccountPage
      title={localize("Security & sign-in")}
      description={auth.user.email}
    >
      <div className="grid gap-4 md:grid-cols-2">
        <Panel
          title={localize(summary.label)}
          action={<ShieldCheck className="text-brand-700" />}
        >
          <p className="text-sm text-muted">{localize(summary.description)}</p>
        </Panel>
        <Panel
          title={localize("Sign-in methods")}
          action={<KeyRound className="text-brand-700" />}
        >
          <div className="flex flex-wrap gap-2">
            <Badge variant={emailVerified ? "success" : "warning"}>
              {emailVerified
                ? localize("Email verified")
                : localize("Email unverified")}
            </Badge>
            {identities.map((identity) => (
              <Badge key={identity.id}>{identity.provider}</Badge>
            ))}
          </div>
        </Panel>
      </div>
      <section
        className="min-w-0"
        aria-label={localize("Manage account security")}
      >
        <div className="mb-3">
          <h2 className="font-display text-xl font-bold tracking-tight text-brand-950">
            {localize("Account settings")}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {localize(
              "Change your password, add a phone number or set up multi-factor authentication.",
            )}
          </p>
        </div>
        <div className="min-w-0 overflow-x-auto">
          <Suspense
            fallback={
              <p>
                <Translation id="Loading settings…" />
              </p>
            }
          >
            <UserProfile
              routing="hash"
              appearance={{
                variables: {
                  colorPrimary: "#0751bf",
                  colorForeground: "#0b1934",
                  colorMutedForeground: "#526582",
                  colorBackground: "#ffffff",
                  borderRadius: "0.8rem",
                  fontFamily: "var(--font-dm-sans), ui-sans-serif, system-ui, sans-serif",
                },
                elements: {
                  rootBox: "w-full max-w-full",
                  cardBox:
                    "w-full max-w-full overflow-hidden rounded-panel border border-line shadow-soft",
                  card: "w-full max-w-full border-0 shadow-none",
                  headerTitle:
                    "font-display tracking-tight text-brand-950",
                  headerSubtitle: "text-muted",
                  navbar: "bg-surface-muted/60",
                  pageScrollBox: "p-0 sm:p-2",
                  formButtonPrimary: "min-h-10 rounded-xl font-semibold",
                  formFieldInput: "min-h-10",
                },
              }}
            />
          </Suspense>
        </div>
      </section>
    </AccountPage>
  );
}
