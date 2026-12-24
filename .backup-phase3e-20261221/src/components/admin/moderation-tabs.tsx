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
export function ModerationTabs({ tabs, label = "Filter by status" }: ModerationTabsProps) {
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-2">
      {tabs.map((tab) => (
        <Link
          key={tab.href}
          href={tab.href}
          aria-current={tab.active ? "page" : undefined}
          className={cn(
            "inline-flex h-9 items-center rounded-full border px-3.5 text-[0.8125rem] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
            tab.active
              ? "border-brand-800 bg-brand-800 text-white shadow-soft"
              : "border-line bg-surface text-ink-soft hover:border-brand-300 hover:bg-brand-50 hover:text-ink",
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
