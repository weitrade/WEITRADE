/**
 * Pure helpers for interpreting Supabase JWT claims related to multi-factor
 * authentication. Kept dependency-free so Node unit tests can import them.
 *
 * Supabase sets `aal` to "aal1" or "aal2" and records authentication methods
 * in `amr` (as `{ method, timestamp }` entries, timestamp in Unix seconds).
 */
export const STEP_UP_MAX_AGE_SECONDS = 15 * 60;

export interface SessionSecurity {
  aal: "aal1" | "aal2" | null;
  methods: string[];
  /** Most recent MFA verification time in Unix seconds, when provided. */
  verifiedAt: number | null;
  isAal2: boolean;
  /** True only when AAL2 was reached recently enough for high-risk actions. */
  recentAal2: boolean;
}

function toEpochSeconds(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    // Supabase AMR timestamps are Unix seconds. Accept milliseconds defensively.
    return value > 1e12 ? Math.floor(value / 1000) : Math.floor(value);
  }
  if (typeof value === "string" && value.trim() !== "") {
    const numeric = Number(value);
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric > 1e12 ? Math.floor(numeric / 1000) : Math.floor(numeric);
    }
    const parsed = Date.parse(value);
    if (Number.isFinite(parsed)) return Math.floor(parsed / 1000);
  }
  return null;
}

export function parseSessionSecurity(
  claims: Record<string, unknown> | null | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  maxAgeSeconds: number = STEP_UP_MAX_AGE_SECONDS,
): SessionSecurity {
  const rawAal = claims?.aal;
  const aal = rawAal === "aal2" ? "aal2" : rawAal === "aal1" ? "aal1" : null;
  const methods: string[] = [];
  let verifiedAt: number | null = null;

  const rawAmr = claims?.amr;
  if (Array.isArray(rawAmr)) {
    for (const entry of rawAmr) {
      if (typeof entry === "string") {
        methods.push(entry);
        continue;
      }
      if (entry && typeof entry === "object") {
        const record = entry as Record<string, unknown>;
        if (typeof record.method === "string") methods.push(record.method);
        const timestamp = toEpochSeconds(record.timestamp);
        if (timestamp !== null && (verifiedAt === null || timestamp > verifiedAt)) {
          verifiedAt = timestamp;
        }
      }
    }
  }

  const isAal2 = aal === "aal2";
  const recentAal2 =
    isAal2 &&
    verifiedAt !== null &&
    nowSeconds - verifiedAt >= -60 &&
    nowSeconds - verifiedAt <= maxAgeSeconds;

  return {
    aal,
    methods: Array.from(new Set(methods)),
    verifiedAt,
    isAal2,
    recentAal2,
  };
}

/** True when the user's assurance level is AAL2 (regardless of recency). */
export function hasAal2(claims: Record<string, unknown> | null | undefined): boolean {
  return parseSessionSecurity(claims).isAal2;
}

/** True when AAL2 was reached within the step-up window. */
export function hasRecentStepUp(
  claims: Record<string, unknown> | null | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
  maxAgeSeconds: number = STEP_UP_MAX_AGE_SECONDS,
): boolean {
  return parseSessionSecurity(claims, nowSeconds, maxAgeSeconds).recentAal2;
}

/** Mask an email address for display: "aline@example.com" -> "a***e@example.com". */
export function maskEmail(email: string | null | undefined): string {
  const value = (email ?? "").trim();
  if (!value) return "your email address";
  const at = value.lastIndexOf("@");
  if (at <= 0 || at === value.length - 1) return "your email address";
  const local = value.slice(0, at);
  const domain = value.slice(at + 1);
  if (local.length <= 1) return `${local}***@${domain}`;
  if (local.length === 2) return `${local[0]}***@${domain}`;
  return `${local[0]}***${local[local.length - 1]}@${domain}`;
}
