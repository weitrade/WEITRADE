/**
 * Guard for public Supabase environment configuration.
 *
 * This module has no runtime dependencies and is used by the pre-build/pre-dev
 * scripts, Next.js instrumentation, and the public Supabase config loader.
 * Error messages name the offending variable(s) but never include a value.
 */

export type EnvRecord = Record<string, string | undefined>;

export type PublicSupabaseKeySource = "publishable" | "legacy-anon";

export interface PublicSupabaseConfigResolution {
  url: string;
  key: string;
  keySource: PublicSupabaseKeySource;
}

export interface PublicSupabaseInput {
  url?: string | null;
  publishableKey?: string | null;
  legacyAnonKey?: string | null;
}

type KeyKind =
  | "empty"
  | "publishable"
  | "legacy-anon"
  | "secret"
  | "service-role"
  | "invalid";

interface GuardIssue {
  variables: string[];
  message: string;
}

interface EvaluationResult {
  config: PublicSupabaseConfigResolution | null;
  issues: GuardIssue[];
}

export const PUBLIC_SUPABASE_URL_VAR = "NEXT_PUBLIC_SUPABASE_URL";
export const PUBLIC_SUPABASE_PUBLISHABLE_KEY_VAR = "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY";
export const PUBLIC_SUPABASE_LEGACY_ANON_KEY_VAR = "NEXT_PUBLIC_SUPABASE_ANON_KEY";

const SECRET_KEY_MARKER = "sb_secret_";
const PUBLISHABLE_KEY_PREFIX = "sb_publishable_";
const PLACEHOLDER_URL_MARKER = "your-project-ref";
const PLACEHOLDER_KEY_VALUES = new Set([
  "your-publishable-or-anon-key",
  "your-publishable-key",
  "your-anon-key",
]);

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3 || !parts[1]) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
    const json = atob(padded);
    const parsed: unknown = JSON.parse(json);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function isMissingUrl(value: string): boolean {
  return value.length === 0 || value.includes(PLACEHOLDER_URL_MARKER);
}

function isMissingKey(value: string): boolean {
  return value.length === 0 || PLACEHOLDER_KEY_VALUES.has(value);
}

function classifyKey(value: string): KeyKind {
  const trimmed = value.trim();
  if (!trimmed) return "empty";

  if (trimmed.includes(SECRET_KEY_MARKER)) return "secret";

  const payload = decodeJwtPayload(trimmed);
  if (payload && payload.role === "service_role") return "service-role";

  if (
    trimmed.startsWith(PUBLISHABLE_KEY_PREFIX) &&
    trimmed.length > PUBLISHABLE_KEY_PREFIX.length
  ) {
    return "publishable";
  }

  if (payload && payload.role === "anon") return "legacy-anon";

  return "invalid";
}

function keyKindMessage(kind: KeyKind): string {
  if (kind === "secret") {
    return "contains a Supabase secret key (sb_secret_...). Public variables are exposed to the browser. Remove it and use a publishable key in NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.";
  }
  if (kind === "service-role") {
    return "contains a legacy service_role key. Public variables are exposed to the browser. Remove it from NEXT_PUBLIC_ configuration.";
  }
  return "is not a valid public Supabase key. Use a publishable key (sb_publishable_...) or, during the compatibility period, a legacy anon key.";
}

function evaluatePublicSupabaseConfig(input: PublicSupabaseInput): EvaluationResult {
  const issues: GuardIssue[] = [];

  const url = (input.url ?? "").trim();
  const publishableKey = (input.publishableKey ?? "").trim();
  const legacyAnonKey = (input.legacyAnonKey ?? "").trim();

  const urlMissing = isMissingUrl(url);
  const publishableMissing = isMissingKey(publishableKey);
  const legacyMissing = isMissingKey(legacyAnonKey);

  // Preview mode: nothing configured (or only the documented placeholders).
  if (urlMissing && publishableMissing && legacyMissing) {
    return { config: null, issues };
  }

  const presentKeys: Array<{
    name: string;
    value: string;
    kind: KeyKind;
    source: PublicSupabaseKeySource;
  }> = [];

  if (!publishableMissing) {
    presentKeys.push({
      name: PUBLIC_SUPABASE_PUBLISHABLE_KEY_VAR,
      value: publishableKey,
      kind: classifyKey(publishableKey),
      source: "publishable",
    });
  }
  if (!legacyMissing) {
    presentKeys.push({
      name: PUBLIC_SUPABASE_LEGACY_ANON_KEY_VAR,
      value: legacyAnonKey,
      kind: classifyKey(legacyAnonKey),
      source: "legacy-anon",
    });
  }

  if (presentKeys.length > 1) {
    issues.push({
      variables: [PUBLIC_SUPABASE_PUBLISHABLE_KEY_VAR, PUBLIC_SUPABASE_LEGACY_ANON_KEY_VAR],
      message:
        "are both set. Keep only NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and remove the legacy variable.",
    });
  }

  for (const entry of presentKeys) {
    if (entry.kind !== "publishable" && entry.kind !== "legacy-anon") {
      issues.push({ variables: [entry.name], message: keyKindMessage(entry.kind) });
    }
  }

  if (urlMissing) {
    if (presentKeys.length > 0) {
      issues.push({
        variables: [PUBLIC_SUPABASE_URL_VAR],
        message:
          "is missing or still a placeholder while a public Supabase key is set. Set NEXT_PUBLIC_SUPABASE_URL or remove the key to use preview mode.",
      });
    }
  } else {
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        issues.push({
          variables: [PUBLIC_SUPABASE_URL_VAR],
          message: "must use the http or https protocol.",
        });
      }
    } catch {
      issues.push({
        variables: [PUBLIC_SUPABASE_URL_VAR],
        message: "is not a valid URL.",
      });
    }

    if (presentKeys.length === 0) {
      issues.push({
        variables: [PUBLIC_SUPABASE_URL_VAR],
        message:
          "is set without a public Supabase key. Set NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY or remove NEXT_PUBLIC_SUPABASE_URL to use preview mode.",
      });
    }
  }

  if (issues.length > 0) return { config: null, issues };

  const selected = presentKeys[0];
  return {
    config: { url, key: selected.value, keySource: selected.source },
    issues,
  };
}

function scanPublicEnvForSecrets(env: EnvRecord): GuardIssue[] {
  const issues: GuardIssue[] = [];

  for (const [name, rawValue] of Object.entries(env)) {
    if (!name.startsWith("NEXT_PUBLIC_") || typeof rawValue !== "string") continue;
    const value = rawValue.trim();
    if (!value) continue;

    if (value.includes(SECRET_KEY_MARKER)) {
      issues.push({
        variables: [name],
        message:
          "contains a Supabase secret key (sb_secret_...). Public variables are exposed to the browser. Remove it from NEXT_PUBLIC_ configuration.",
      });
      continue;
    }

    const payload = decodeJwtPayload(value);
    if (payload && payload.role === "service_role") {
      issues.push({
        variables: [name],
        message:
          "contains a legacy service_role key. Public variables are exposed to the browser. Remove it from NEXT_PUBLIC_ configuration.",
      });
    }
  }

  return issues;
}

export class SupabaseEnvGuardError extends Error {
  readonly variables: string[];

  constructor(issues: GuardIssue[]) {
    const uniqueVariables = Array.from(
      new Set(issues.flatMap((issue) => issue.variables)),
    );
    const lines = issues.map(
      (issue) => `- ${issue.variables.join(" and ")} ${issue.message}`,
    );
    super(
      [
        "Unsafe or invalid public Supabase configuration detected:",
        ...lines,
        "No secret values were printed. Fix the named variables in .env.local or your deployment environment.",
      ].join("\n"),
    );
    this.name = "SupabaseEnvGuardError";
    this.variables = uniqueVariables;
  }
}

function dedupeIssues(issues: GuardIssue[]): GuardIssue[] {
  const seen = new Set<string>();
  return issues.filter((issue) => {
    const key = `${issue.variables.join(",")}|${issue.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Validate already-selected public values (used by the app config loader,
 * where static process.env references are inlined by Next.js).
 */
export function resolvePublicSupabaseConfig(
  input: PublicSupabaseInput,
): PublicSupabaseConfigResolution | null {
  const { config, issues } = evaluatePublicSupabaseConfig(input);
  if (issues.length > 0) {
    throw new SupabaseEnvGuardError(dedupeIssues(issues));
  }
  return config;
}

/**
 * Validate a full environment object. Rejects secret keys in any NEXT_PUBLIC_
 * variable and validates the public Supabase URL/key combination.
 * Returns null when the documented preview mode is active.
 */
export function assertPublicSupabaseEnv(
  env: EnvRecord = process.env,
): PublicSupabaseConfigResolution | null {
  const issues: GuardIssue[] = scanPublicEnvForSecrets(env);

  const { config, issues: configIssues } = evaluatePublicSupabaseConfig({
    url: env[PUBLIC_SUPABASE_URL_VAR],
    publishableKey: env[PUBLIC_SUPABASE_PUBLISHABLE_KEY_VAR],
    legacyAnonKey: env[PUBLIC_SUPABASE_LEGACY_ANON_KEY_VAR],
  });

  issues.push(...configIssues);

  const deduped = dedupeIssues(issues);
  if (deduped.length > 0) {
    throw new SupabaseEnvGuardError(deduped);
  }
  return config;
}
