import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import Link from "next/link";

import { cn } from "@/lib/utils";

interface BrandMarkProps {
  className?: string;
  tone?: "dark" | "light";
}

export function BrandMark({ className, tone = "dark" }: BrandMarkProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-[0.7rem] shadow-[0_8px_18px_-10px_rgb(8_86_57_/_0.9)]",
        tone === "dark"
          ? "bg-gradient-to-br from-brand-600 to-brand-900 text-white ring-1 ring-inset ring-white/15"
          : "bg-white text-brand-800",
        className,
      )}
    >
      <svg viewBox="0 0 32 32" className="size-6" fill="none">
        <path
          d="M6.2 10.8 10.4 22l5.6-8.7 5.6 8.7 4.2-11.2"
          stroke="currentColor"
          strokeWidth="2.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25.7" cy="7.2" r="2.5" fill="#58acff" />
      </svg>
    </span>
  );
}

interface LogoProps {
  href?: string | null;
  tone?: "dark" | "light";
  className?: string;
  wordmarkClassName?: string;
}

export function Logo({
  href = "/",
  tone = "dark",
  className,
  wordmarkClassName,
}: LogoProps) {
  const localize = translator(useLocale());

  const content = (
    <>
      <BrandMark tone={tone} />
      <span
        className={cn(
          "font-display text-[1.35rem] font-extrabold leading-none tracking-[-0.045em]",
          tone === "dark" ? "text-ink" : "text-[#fffdf9]",
          wordmarkClassName,
        )}
      >
        {localize("weitrade")}
        <span className="text-accent-400">.</span>
      </span>
    </>
  );

  const baseClass = cn(
    "inline-flex items-center gap-2.5 rounded-lg",
    className,
  );

  if (!href) {
    return (
      <span className={baseClass} aria-label="Weitrade">
        {content}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-label={localize("Weitrade home")}
      className={baseClass}
    >
      {content}
    </Link>
  );
}
