import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { getHomePathForRoles } from "@/lib/auth/roles";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/types/domain";
import { safeNextPath } from "@/lib/utils";

const ALLOWED_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && ALLOWED_OTP_TYPES.has(value as EmailOtpType);
}

function classifyErrorRedirect(
  requestUrl: URL,
  errorCode: string | null,
  errorMessage: string | null,
  type: string | null,
) {
  const combined = `${errorCode ?? ""} ${errorMessage ?? ""}`.toLowerCase();
  const isEmailVerification =
    type === "signup" || type === "email_change" || type === "email" || combined.includes("otp");

  if (combined.includes("expired")) {
    return NextResponse.redirect(
      new URL(isEmailVerification ? "/verify-email?status=expired" : "/login?error=expired", requestUrl.origin),
    );
  }

  if (combined.includes("access_denied") || combined.includes("oauth")) {
    return NextResponse.redirect(new URL("/login?error=oauth", requestUrl.origin));
  }

  if (isEmailVerification) {
    return NextResponse.redirect(new URL("/verify-email?status=invalid", requestUrl.origin));
  }

  return NextResponse.redirect(new URL("/login?error=callback", requestUrl.origin));
}

/**
 * Auth callback for email confirmation, password recovery, magic link and
 * PKCE OAuth flows. Never trusts unvalidated redirect destinations.
 */
export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);

  if (!getPublicSupabaseConfig()) {
    return NextResponse.redirect(new URL("/login?error=config", requestUrl.origin));
  }

  const code = requestUrl.searchParams.get("code");
  const tokenHash = requestUrl.searchParams.get("token_hash");
  const type = requestUrl.searchParams.get("type");
  const rawNext = requestUrl.searchParams.get("next");
  const providerError = requestUrl.searchParams.get("error");
  const providerErrorCode = requestUrl.searchParams.get("error_code");
  const providerErrorDescription = requestUrl.searchParams.get("error_description");

  if (providerError || providerErrorCode) {
    return classifyErrorRedirect(
      requestUrl,
      providerErrorCode ?? providerError,
      providerErrorDescription,
      type,
    );
  }

  async function destinationForSignedInUser(
    supabase: Awaited<ReturnType<typeof createClient>>,
  ) {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let roles: AppRole[] = [];

    if (user) {
      const { data: roleRows } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .returns<{ role: AppRole }[]>();
      roles = (roleRows ?? []).map((row) => row.role);
    }

    return safeNextPath(rawNext, getHomePathForRoles(roles));
  }

  try {
    const supabase = await createClient();

    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        if (type === "recovery") {
          return NextResponse.redirect(new URL("/reset-password", requestUrl.origin));
        }
        const next = await destinationForSignedInUser(supabase);
        if (type === "signup" || type === "email_change") {
          return NextResponse.redirect(
            new URL(
              `/verify-email?status=verified&next=${encodeURIComponent(next)}`,
              requestUrl.origin,
            ),
          );
        }
        return NextResponse.redirect(new URL(next, requestUrl.origin));
      }
      return classifyErrorRedirect(requestUrl, error.code ?? null, error.message, type);
    }

    if (tokenHash && isEmailOtpType(type)) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type,
      });
      if (!error) {
        if (type === "recovery") {
          return NextResponse.redirect(new URL("/reset-password", requestUrl.origin));
        }
        const next = await destinationForSignedInUser(supabase);
        if (type === "signup" || type === "email_change") {
          return NextResponse.redirect(
            new URL(
              `/verify-email?status=verified&next=${encodeURIComponent(next)}`,
              requestUrl.origin,
            ),
          );
        }
        return NextResponse.redirect(new URL(next, requestUrl.origin));
      }
      return classifyErrorRedirect(requestUrl, error.code ?? null, error.message, type);
    }
  } catch {
    return NextResponse.redirect(new URL("/login?error=callback", requestUrl.origin));
  }

  return NextResponse.redirect(new URL("/login?error=callback", requestUrl.origin));
}
