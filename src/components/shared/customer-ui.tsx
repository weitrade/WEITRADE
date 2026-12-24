import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, ShoppingBag } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function AccountPage({
  title,
  description,
  action,
  back = "dashboard",
  children,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  back?: string;
  children: ReactNode;
}) {
  const localize = translator(useLocale());

  return (
    <div className="mx-auto max-w-6xl space-y-6 [overflow-wrap:anywhere]">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div className="min-w-0">
          <Link href={"/customer/" + back} className="market-link capitalize">
            <ArrowLeft size={16} />
            {back}
          </Link>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl">
            {localize(title)}
          </h1>
          {description && (
            <div className="mt-2 text-sm text-muted">
              {localize(description)}
            </div>
          )}
        </div>
        {action}
      </header>
      {children}
    </div>
  );
}

export function Panel({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  const localize = translator(useLocale());

  return (
    <section className="min-w-0 rounded-panel border border-line bg-white p-5 shadow-soft sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="font-display text-xl font-bold tracking-tight text-brand-950">
          {localize(title)}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function AccountState({
  error,
  empty,
  children,
}: {
  error?: string | null;
  empty?: string;
  children?: ReactNode;
}) {
  const localize = translator(useLocale());

  if (error)
    return (
      <Alert variant="error" title={localize("Couldn’t load this section")}>
        {localize("Refresh the page to try again.")}
      </Alert>
    );
  if (!empty) return children;
  return (
    <div className="flex flex-col items-center gap-4 rounded-panel border border-dashed border-brand-200 bg-brand-50/50 px-4 py-12 text-center">
      <ShoppingBag className="text-brand-700" aria-hidden="true" />
      <p className="font-display text-lg font-semibold">{localize(empty)}</p>
      <ButtonLink href="/products" variant="secondary">
        {localize("Browse products")} <ArrowUpRight size={16} />
      </ButtonLink>
    </div>
  );
}
