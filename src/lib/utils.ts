import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merge conditional class names and resolve Tailwind conflicts. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Return one or two initials for an avatar. */
export function getInitials(name: string | null | undefined): string {
  const parts = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "WT";

  const letters = parts
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("");

  return letters.toUpperCase() || "WT";
}

/** Format a date in the marketplace timezone (Africa/Kigali). */
export function formatDate(value: string | Date, options?: Intl.DateTimeFormatOptions) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Kigali",
    ...options,
  }).format(date);
}

/** Format an integer amount as Rwandan francs. */
export function formatRwf(amount: number) {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `RWF ${new Intl.NumberFormat("en-US").format(safe)}`;
}

/**
 * Accept only a same-origin relative path. Used for the `next` parameter after
 * login and email confirmation so the app cannot be used as an open redirect.
 */
export function safeNextPath(
  value: string | null | undefined,
  fallback = "/customer/dashboard",
): string {
  if (!value) return fallback;

  const candidate = value.trim();

  if (
    !candidate.startsWith("/") ||
    candidate.startsWith("//") ||
    candidate.includes("\\") ||
    /[\u0000-\u001f\u007f]/.test(candidate) ||
    /^\/%(2f|5c)/i.test(candidate)
  ) {
    return fallback;
  }

  try {
    const parsed = new URL(candidate, "http://weitrade.local");

    if (parsed.origin !== "http://weitrade.local") return fallback;

    const pathname = parsed.pathname;
    const blockedPrefixes = ["/login", "/register", "/forbidden", "/auth"];

    if (
      blockedPrefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      )
    ) {
      return fallback;
    }

    return `${pathname}${parsed.search}`;
  } catch {
    return fallback;
  }
}

/** Public site origin used for metadata and Supabase email redirects. */
export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000";

  try {
    return new URL(raw).origin;
  } catch {
    return "http://localhost:3000";
  }
}
