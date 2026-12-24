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
        "inline-flex size-9 shrink-0 items-center justify-center rounded-[0.7rem] shadow-[0_6px_16px_-8px_rgb(16_51_42_/_0.8)]",
        tone === "dark"
          ? "bg-brand-800 text-[#f7f4ee]"
          : "bg-[#f7f4ee] text-brand-900",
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
        <circle cx="25.7" cy="7.2" r="2.3" fill="#e18548" />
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
        weitrade<span className="text-accent-500">.</span>
      </span>
    </>
  );

  const baseClass = cn("inline-flex items-center gap-2.5 rounded-lg", className);

  if (!href) {
    return (
      <span className={baseClass} aria-label="Weitrade">
        {content}
      </span>
    );
  }

  return (
    <Link href={href} aria-label="Weitrade home" className={baseClass}>
      {content}
    </Link>
  );
}
