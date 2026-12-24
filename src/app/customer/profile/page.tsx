import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { ProfileForm } from "@/components/forms/profile-form";
import { InitialsAvatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { requireUser } from "@/lib/auth/guards";
import { getRoleLabel } from "@/lib/auth/roles";
import { Panel, AccountPage } from "@/components/shared/customer-ui";
import Link from "next/link";

export async function generateMetadata(): Promise<Metadata> {
  const translated = translator(await getLocale());
  return {
    title: translated("My profile"),
  };
}

export default async function CustomerProfilePage() {
  const localize = translator(await getLocale());

  const auth = await requireUser("/customer/profile");
  const profile = auth.profile;
  const email = auth.user.email ?? profile?.email ?? "";
  const fallbackName =
    profile?.fullName ||
    (typeof auth.user.user_metadata?.full_name === "string"
      ? auth.user.user_metadata.full_name
      : "") ||
    email.split("@")[0] ||
    "Weitrade user";

  return (
    <AccountPage
      title={localize("My profile")}
      description={localize("Update your name, contact details and bio.")}
    >
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_20rem]">
        <Panel title={localize("Personal details")}>
          <ProfileForm
            email={email}
            defaultFullName={fallbackName}
            defaultPhone={profile?.phone ?? ""}
            defaultBio={profile?.bio ?? ""}
          />
        </Panel>
        <aside className="rounded-panel bg-brand-950 p-6 text-white">
          <InitialsAvatar name={fallbackName} size="lg" />
          <h2 className="mt-5 font-display text-2xl font-bold">
            {fallbackName}
          </h2>
          <p className="text-sm text-brand-100">{email}</p>
          <div className="my-5 flex flex-wrap gap-2">
            {auth.roles.map((role) => (
              <Badge key={role}>{localize(getRoleLabel(role))}</Badge>
            ))}
          </div>
          <p className="text-sm">
            {localize("Member since")}{" "}
            {localize.date(profile?.createdAt ?? auth.user.created_at)}
          </p>
          <p className="mt-6 border-t border-white/20 pt-5 text-sm text-brand-100">
            {localize(
              "Manage your email and sign-in methods in security settings.",
            )}
          </p>
          <Link
            className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-gold-300"
            href="/customer/security"
          >
            <ShieldCheck size={18} />
            {localize("Security settings")}
          </Link>
        </aside>
      </div>
    </AccountPage>
  );
}
