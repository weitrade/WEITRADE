import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { T } from "@/components/preferences";
import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function DashboardTitle({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          <T id={title} />
        </h1>
        <p className="mt-1 text-sm text-muted">
          <T id={description} />
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">{children}</div>
    </header>
  );
}

export function DashboardTiles({
  items,
}: {
  items: {
    label: string;
    value?: string | number;
    hint?: string;
    icon: LucideIcon;
    href: string;
  }[];
}) {
  const localize = translator(useLocale());

  return (
    <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
      {items.map(({ icon: Icon, ...item }) => (
        <Link
          key={item.label}
          href={item.href}
          className="dashboard-tile flex min-w-0 flex-col items-start gap-2 rounded-card p-3 text-white shadow-soft transition hover:brightness-95 sm:flex-row sm:gap-3 sm:p-4"
        >
          <Icon
            aria-hidden="true"
            className="size-6 shrink-0 sm:mt-1 sm:size-8"
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold">
              <T id={item.label} />
            </p>
            {item.value !== undefined && (
              <p className="my-1 font-display text-xl font-extrabold leading-tight tracking-tight tabular-nums sm:text-2xl">
                {item.value}
              </p>
            )}
            {item.hint && (
              <p className="mt-1 text-xs font-medium">{localize(item.hint)}</p>
            )}
          </div>
        </Link>
      ))}
    </div>
  );
}

export function DashboardPanel({
  icon: Icon,
  title,
  href,
  children,
}: {
  icon: LucideIcon;
  title: string;
  href?: string;
  children: ReactNode;
}) {
  const localize = translator(useLocale());

  return (
    <section className="min-w-0 rounded-card border border-line bg-white p-4 shadow-soft">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-base font-extrabold">
          <Icon
            className="shrink-0 text-brand-600"
            size={19}
            aria-hidden="true"
          />
          <T id={title} />
        </h2>
        {href && (
          <Link
            href={href}
            aria-label={localize("View all") + " " + localize(title)}
            className="inline-flex min-h-9 shrink-0 items-center rounded-lg px-2 text-xs font-bold text-brand-700 hover:bg-brand-50 hover:underline"
          >
            {localize("View all →")}
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
