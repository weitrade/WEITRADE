"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

interface SignOutButtonProps {
  children?: ReactNode;
  className?: string;
  ariaLabel?: string;
  title?: string;
  redirectUrl?: string;
}

export function SignOutButton({
  children,
  className,
  ariaLabel,
  title,
  redirectUrl = "/",
}: SignOutButtonProps) {
  const localize = translator(useLocale());

  const clerk = useClerk();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleSignOut() {
    if (pending) return;
    setPending(true);
    try {
      await clerk.signOut({ redirectUrl });
    } catch {
      // Continue to redirect even if sign-out fails remotely.
    }
    router.push(redirectUrl);
    router.refresh();
  }

  const baseClass =
    "inline-flex items-center justify-center rounded-xl border border-line bg-surface text-ink shadow-[0_1px_2px_rgb(8_38_28_/_0.04)] transition-colors hover:border-brand-300 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400";

  return (
    <button
      type="button"
      disabled={pending}
      onClick={handleSignOut}
      className={`${baseClass} ${className ?? ""}`}
      aria-label={localize(ariaLabel)}
      title={localize(title)}
    >
      {children}
    </button>
  );
}
