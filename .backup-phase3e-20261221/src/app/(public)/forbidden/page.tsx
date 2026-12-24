import { ArrowLeft, LockKeyhole } from "lucide-react";
import type { Metadata } from "next";

import { getHomePathForRoles } from "@/lib/auth/roles";
import { getAuthContext } from "@/lib/auth/session";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Access denied",
  robots: { index: false, follow: false },
};

export default async function ForbiddenPage() {
  const auth = await getAuthContext();
  const homeHref = auth ? getHomePathForRoles(auth.roles) : "/login";

  return (
    <section className="container-page flex min-h-[62vh] flex-col items-center justify-center py-16 text-center sm:py-24">
      <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-accent-100 text-accent-700 ring-1 ring-inset ring-accent-200">
        <LockKeyhole aria-hidden="true" className="size-7" />
      </span>
      <Badge variant="accent" className="mt-5">
        403 · Access denied
      </Badge>
      <h1 className="mt-4 max-w-2xl font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.04em] text-ink sm:text-4xl">
        This workspace is not open to your account.
      </h1>
      <p className="mt-4 max-w-xl text-[0.9375rem] leading-relaxed text-muted sm:text-base">
        {auth
          ? "Your account does not have the role required for that area. Roles are checked on the server and in the database. If you think this is a mistake, ask a marketplace administrator to review your access."
          : "Sign in with an account that has access, or return to the homepage."}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <ButtonLink href={homeHref}>
          {auth ? "Go to my workspace" : "Sign in"}
        </ButtonLink>
        <ButtonLink href="/" variant="secondary">
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to homepage
        </ButtonLink>
      </div>
    </section>
  );
}
