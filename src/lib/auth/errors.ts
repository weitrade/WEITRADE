interface SupabaseErrorLike {
  message?: string;
  code?: string;
  status?: number;
}

/**
 * Convert authentication errors into friendly, Weitrade-branded messages.
 * Technical backend details are never exposed to shoppers or sellers.
 */
export function translateAuthError(error: SupabaseErrorLike | null | undefined): string {
  const message = (error?.message ?? "").toLowerCase();
  const code = (error?.code ?? "").toLowerCase();

  if (message.includes("invalid login credentials")) {
    return "Email or password is incorrect.";
  }

  if (message.includes("email not confirmed")) {
    return "Confirm your email address before signing in. Open the link we sent to your inbox, or request a new one.";
  }

  if (
    message.includes("user already registered") ||
    message.includes("already been registered")
  ) {
    return "An account with this email already exists. Sign in instead or reset your password.";
  }

  if (
    message.includes("password should be at least") ||
    message.includes("password is too short") ||
    message.includes("weak password")
  ) {
    return "Choose a stronger password with at least 8 characters, including a letter and a number.";
  }

  if (message.includes("expired") || code.includes("otp_expired")) {
    return "That verification link has expired. Request a new one to continue.";
  }

  if (
    code.includes("rate_limit") ||
    message.includes("rate limit") ||
    message.includes("too many requests")
  ) {
    return "Too many attempts. Wait a few minutes and try again.";
  }

  if (
    message.includes("signups not allowed") ||
    message.includes("signup is disabled") ||
    message.includes("registration is disabled")
  ) {
    return "New account registration is temporarily paused.";
  }

  if (message.includes("unable to validate email") || message.includes("invalid email")) {
    return "Enter a valid email address.";
  }

  if (message.includes("same password") || message.includes("different from the old password")) {
    return "Choose a new password that is different from your current one.";
  }

  if (error?.status === 429) {
    return "Too many attempts. Wait a few minutes and try again.";
  }

  if (error?.status && error.status >= 500) {
    return "Sign-in is temporarily unavailable. Please try again shortly.";
  }

  return "We could not complete that request. Check your details and try again.";
}

/** Messages derived from fixed error codes in login URL parameters. */
export function getLoginUrlErrorMessage(code: string | undefined): string | null {
  switch (code) {
    case "callback":
      return "That link is invalid or has expired. Request a new link or sign in to continue.";
    case "expired":
      return "That verification link has expired. Request a new link below.";
    case "invalid":
      return "We could not verify that link. Make sure you opened the newest email we sent.";
    case "oauth":
      return "We could not finish signing in with that provider. Please try again.";
    case "provider":
      return "That sign-in method is not available right now.";
    case "config":
      return "Sign-in is temporarily unavailable right now. Please try again later.";
    default:
      return null;
  }
}
