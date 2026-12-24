import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import Link from "next/link";

import { cn } from "@/lib/utils";

export interface ModerationTab {
  label: string;
  href: string;
  active: boolean;
}

interface ModerationTabsProps {
  tabs: readonly ModerationTab[];
  label?: string;
}

/** Status filter links for admin moderation lists (URL-driven, no client JS). */
export function ModerationTabs({
  tabs,
  label = "Filter by status",
}: ModerationTabsProps) {
  const localize = translator(useLocale());

  return (
    <nav
      aria-label={localize(label)}
      className="flex flex-wrap items-center gap-2"
    >
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex min-h-11 items-center rounded-card border px-3.5 text-[0.8125rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
            tab.active
              ? "border-brand-950 bg-brand-950 text-white shadow-soft"
              : "border-line bg-surface text-ink-soft hover:border-brand-300 hover:bg-brand-50 hover:text-ink",
          )}
        >
          {localize(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
