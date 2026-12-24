import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

export function AdminHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  const localize = translator(useLocale());

  return (
    <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div className="min-w-0 max-w-2xl">
        <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-brand-700">
          <Link href="/admin/dashboard" className="hover:underline">
            {localize("Admin")}
          </Link>
          <ChevronRight size={14} aria-hidden="true" />
          <span>{localize(eyebrow)}</span>
        </div>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-brand-950 sm:text-4xl">
          {localize(title)}
        </h1>
        {description && (
          <div className="mt-2 text-sm leading-relaxed text-muted">
            {localize(description)}
          </div>
        )}
      </div>
      {actions && (
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}

export function AdminMetric({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  hint: string;
}) {
  const localize = translator(useLocale());

  return (
    <div className="min-w-0 rounded-card border border-line bg-white p-4 shadow-soft sm:p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-brand-800">
        <Icon size={17} aria-hidden="true" />
        {localize(label)}
      </div>
      <p className="my-2 font-display text-xl font-bold tracking-tight text-brand-950 tabular-nums sm:text-2xl">
        {value}
      </p>
      <p className="text-xs leading-relaxed text-muted">{localize(hint)}</p>
    </div>
  );
}

export function AdminLoading() {
  const localize = translator(useLocale());

  return (
    <div role="status" className="space-y-6 motion-safe:animate-pulse">
      <span className="sr-only">{localize("Loading admin workspace")}</span>
      <div className="h-44 rounded-panel bg-brand-100" />
      <div className="grid gap-5 xl:grid-cols-2">
        {[1, 2].map((key) => (
          <div key={key} className="h-60 rounded-panel bg-surface-muted" />
        ))}
      </div>
    </div>
  );
}
