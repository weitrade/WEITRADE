"use client";

import {
  CheckCircle2,
  KeyRound,
  QrCode,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/loading";
import type { AccountSecurityContext } from "@/lib/auth/mfa-server";
import { summarizeSecurity } from "@/lib/auth/security-status";
import { createClient } from "@/lib/supabase/client";
import { formatDate } from "@/lib/utils";

interface MfaManagerProps {
  context: AccountSecurityContext;
  /** Safe internal path to continue to after a successful verification. */
  nextPath?: string;
  /** Admin workspace requires MFA; accounts can still enroll voluntarily. */
  required?: boolean;
}

interface EnrollmentState {
  factorId: string;
  qrCode: string;
  secret: string;
}

const CODE_PATTERN = /^[0-9]{6}$/;

function readableError(message: string | undefined, fallback: string): string {
  const lower = (message ?? "").toLowerCase();
  if (lower.includes("invalid") && (lower.includes("code") || lower.includes("totp"))) {
    return "That code did not match. Check your authenticator app and try the newest 6-digit code.";
  }
  if (lower.includes("expired")) {
    return "That verification expired. Start again to get a fresh code.";
  }
  if (lower.includes("rate") || lower.includes("too many")) {
    return "Too many attempts. Wait a minute and try again.";
  }
  if (lower.includes("aal2") || lower.includes("insufficient")) {
    return "This action needs a two-factor verified session. Verify your authenticator code above first.";
  }
  return fallback;
}

/**
 * Enroll, verify and manage TOTP authenticator factors using Supabase Auth's
 * MFA APIs from the signed-in user's own browser session. Secrets, QR codes
 * and codes are kept only in component state and are never logged or stored.
 */
export function MfaManager({ context, nextPath, required = false }: MfaManagerProps) {
  const router = useRouter();
  const summary = summarizeSecurity(context.security);
  const [factors, setFactors] = useState(context.factors.filter((factor) => factor.status === "verified"));
  const [enrollment, setEnrollment] = useState<EnrollmentState | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"enroll" | "verify-enroll" | "challenge" | "refresh" | "remove" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isAal2 = context.security.isAal2;
  const verifiedCount = factors.length;
  const challengeFactor = factors[0] ?? null;

  async function reloadFactors() {
    const supabase = createClient();
    const { data, error: listError } = await supabase.auth.mfa.listFactors();
    if (listError) return;
    const verified = (data?.totp ?? [])
      .filter((factor) => factor.status === "verified")
      .map((factor) => ({
        id: factor.id,
        friendlyName: factor.friendly_name ?? "Authenticator app",
        factorType: factor.factor_type,
        status: "verified" as const,
        createdAt: factor.created_at,
      }));
    // Preserve the existing createdAt labels where the list matches.
    setFactors((current) =>
      verified.map((factor) => ({
        ...factor,
        createdAt:
          current.find((existing) => existing.id === factor.id)?.createdAt ?? factor.createdAt,
      })),
    );
  }

  async function startEnrollment() {
    setError(null);
    setNotice(null);
    setBusy("enroll");
    try {
      const supabase = createClient();

      // Remove leftover unverified factors so only one pending secret exists.
      const listed = await supabase.auth.mfa.listFactors();
      const unverified = (listed.data?.totp ?? []).filter(
        (factor) => factor.status !== "verified",
      );
      for (const factor of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }

      const friendlyName = `Weitrade authenticator ${new Date().toISOString().slice(0, 10)}`;
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName,
      });

      if (enrollError || !data || data.type !== "totp") {
        setError(readableError(enrollError?.message, "We could not start authenticator setup. Try again."));
        return;
      }

      setEnrollment({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setCode("");
    } catch (caught) {
      console.error("MFA enrollment start failed.", caught instanceof Error ? caught.name : "unknown");
      setError("We could not start authenticator setup right now. Try again shortly.");
    } finally {
      setBusy(null);
    }
  }

  async function completeEnrollment() {
    if (!enrollment) return;
    if (!CODE_PATTERN.test(code.trim())) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setError(null);
    setNotice(null);
    setBusy("verify-enroll");
    try {
      const supabase = createClient();
      const verified = await supabase.auth.mfa.challengeAndVerify({
        factorId: enrollment.factorId,
        code: code.trim(),
      });

      if (verified.error || !verified.data) {
        setError(readableError(verified.error?.message, "That code could not be verified. Try again."));
        return;
      }

      setEnrollment(null);
      setCode("");
      await reloadFactors();
      setNotice("Authenticator verified. This session is now protected with two-factor authentication.");
      router.refresh();
    } catch (caught) {
      console.error("MFA enrollment verification failed.", caught instanceof Error ? caught.name : "unknown");
      setError("We could not verify that code right now. Try again shortly.");
    } finally {
      setBusy(null);
    }
  }

  async function verifySession() {
    if (!challengeFactor) {
      setError("Set up an authenticator app first.");
      return;
    }
    if (!CODE_PATTERN.test(code.trim())) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setError(null);
    setNotice(null);
    setBusy("challenge");
    try {
      const supabase = createClient();
      const verified = await supabase.auth.mfa.challengeAndVerify({
        factorId: challengeFactor.id,
        code: code.trim(),
      });

      if (verified.error || !verified.data) {
        setError(readableError(verified.error?.message, "That code could not be verified. Try again."));
        return;
      }

      setCode("");
      setNotice("Authenticator confirmed. Opening your secure workspace…");
      if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
        router.replace(nextPath);
      }
      router.refresh();
    } catch (caught) {
      console.error("MFA challenge failed.", caught instanceof Error ? caught.name : "unknown");
      setError("We could not verify that code right now. Try again shortly.");
    } finally {
      setBusy(null);
    }
  }

  async function removeFactor(factorId: string) {
    if (verifiedCount <= 1) {
      setError("Keep at least one authenticator. Add and verify a replacement before removing this one.");
      return;
    }
    setError(null);
    setNotice(null);
    setBusy("remove");
    try {
      const supabase = createClient();
      const { error: unenrollError } = await supabase.auth.mfa.unenroll({ factorId });
      if (unenrollError) {
        setError(readableError(unenrollError.message, "We could not remove that authenticator. Try again."));
        return;
      }
      await reloadFactors();
      setNotice("Authenticator removed.");
      router.refresh();
    } catch (caught) {
      console.error("MFA factor removal failed.", caught instanceof Error ? caught.name : "unknown");
      setError("We could not remove that authenticator right now. Try again shortly.");
    } finally {
      setBusy(null);
    }
  }

  function cancelEnrollment() {
    setEnrollment(null);
    setCode("");
    setError(null);
  }

  return (
    <div className="space-y-6">
      <div
        className={`rounded-card border p-5 shadow-soft sm:p-6 ${
          isAal2
            ? "border-brand-200 bg-brand-50/60"
            : required
              ? "border-accent-300 bg-accent-50/60"
              : "border-line bg-surface"
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span
              className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ring-1 ring-inset ${
                isAal2
                  ? "bg-white text-brand-700 ring-brand-100"
                  : "bg-white text-accent-700 ring-accent-200"
              }`}
            >
              {isAal2 ? (
                <ShieldCheck aria-hidden="true" className="size-5" />
              ) : (
                <ShieldAlert aria-hidden="true" className="size-5" />
              )}
            </span>
            <div>
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
                Session security
              </p>
              <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
                {summary.label}
              </h2>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted">
                {summary.description}
              </p>
              {summary.verifiedAtLabel ? (
                <p className="mt-1.5 text-xs text-muted">
                  Authenticator verified {summary.verifiedAtLabel}
                  {summary.recent
                    ? " — recent enough for sensitive admin decisions."
                    : " — re-confirm a code before high-risk moderation decisions."}
                </p>
              ) : null}
            </div>
          </div>
          <Badge variant={isAal2 ? "success" : required ? "warning" : "outline"}>
            {isAal2 ? "AAL2" : "AAL1"}
          </Badge>
        </div>

        {required && !isAal2 ? (
          <Alert variant="warning" className="mt-4" title="Two-factor authentication is required">
            Admin workspace pages and moderation actions unlock after you verify a
            code from an enrolled authenticator app. Enroll or verify below to
            continue.
          </Alert>
        ) : null}
      </div>

      {error ? (
        <div role="alert">
          <Alert variant="error">{error}</Alert>
        </div>
      ) : null}
      {notice ? (
        <div role="status" aria-live="polite">
          <Alert variant="success">{notice}</Alert>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Smartphone aria-hidden="true" className="size-4.5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                {verifiedCount > 0 ? "Verify with your authenticator" : "Set up an authenticator app"}
              </h3>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {verifiedCount > 0
                  ? "Enter the current 6-digit code from your authenticator app to upgrade this session to AAL2 or confirm a sensitive action."
                  : "Use any TOTP app (for example Google Authenticator, Authy or 1Password). Scan the QR code or enter the setup key, then confirm with a 6-digit code."}
              </p>
            </div>
          </div>

          {enrollment ? (
            <div className="mt-5 space-y-4">
              <div className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-canvas p-4 sm:flex-row sm:items-start">
                {/* Supabase returns a data-URI SVG for the QR code; it is only shown, never stored. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={enrollment.qrCode}
                  alt="QR code to add Weitrade to your authenticator app"
                  width={168}
                  height={168}
                  className="size-40 shrink-0 rounded-xl border border-line bg-white p-2"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="flex items-center gap-2 text-[0.8125rem] font-semibold text-ink">
                    <QrCode aria-hidden="true" className="size-4 text-brand-700" />
                    Scan with your authenticator
                  </p>
                  <p className="text-xs leading-relaxed text-muted">
                    Cannot scan? Enter this setup key manually:
                  </p>
                  <code className="block break-all rounded-xl border border-line bg-surface px-3 py-2 font-mono text-xs tracking-[0.08em] text-ink">
                    {enrollment.secret}
                  </code>
                  <p className="text-[0.6875rem] leading-relaxed text-muted">
                    Keep this key private. Anyone with it can generate your codes.
                  </p>
                </div>
              </div>

              <Field
                htmlFor="mfa-enroll-code"
                label="6-digit code from your app"
                hint="Codes refresh every 30 seconds."
              >
                <Input
                  id="mfa-enroll-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="000000"
                  disabled={busy !== null}
                  className="font-mono tracking-[0.35em]"
                />
              </Field>

              <div className="flex flex-wrap gap-2.5">
                <Button
                  type="button"
                  onClick={completeEnrollment}
                  disabled={busy !== null}
                >
                  {busy === "verify-enroll" ? (
                    <Spinner size="sm" label="Verifying code" />
                  ) : (
                    <CheckCircle2 aria-hidden="true" className="size-4" />
                  )}
                  Verify &amp; enable
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={cancelEnrollment}
                  disabled={busy !== null}
                >
                  Cancel
                </Button>
              </div>
            </div>
          ) : verifiedCount > 0 ? (
            <div className="mt-5 space-y-4">
              <Field
                htmlFor="mfa-challenge-code"
                label="6-digit authenticator code"
                hint="Use the newest code shown in your app."
              >
                <Input
                  id="mfa-challenge-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={6}
                  placeholder="000000"
                  disabled={busy !== null}
                  className="font-mono tracking-[0.35em]"
                />
              </Field>
              <div className="flex flex-wrap gap-2.5">
                <Button type="button" onClick={verifySession} disabled={busy !== null}>
                  {busy === "challenge" ? (
                    <Spinner size="sm" label="Verifying code" />
                  ) : (
                    <ShieldCheck aria-hidden="true" className="size-4" />
                  )}
                  {isAal2 ? "Confirm code for sensitive actions" : "Verify & unlock"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  onClick={startEnrollment}
                  disabled={busy !== null}
                >
                  {busy === "enroll" ? (
                    <Spinner size="sm" label="Preparing enrollment" />
                  ) : (
                    <KeyRound aria-hidden="true" className="size-4" />
                  )}
                  Add another authenticator
                </Button>
              </div>
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <ul className="space-y-2 text-sm leading-relaxed text-ink-soft">
                <li className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500" />
                  Install any TOTP authenticator app on your phone.
                </li>
                <li className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500" />
                  Scan the QR code or copy the setup key into the app.
                </li>
                <li className="flex items-start gap-2.5">
                  <span aria-hidden="true" className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent-500" />
                  Enter the 6-digit code to finish enrolling.
                </li>
              </ul>
              <Button type="button" onClick={startEnrollment} disabled={busy !== null}>
                {busy === "enroll" ? (
                  <Spinner size="sm" label="Preparing enrollment" />
                ) : (
                  <KeyRound aria-hidden="true" className="size-4" />
                )}
                Set up authenticator app
              </Button>
            </div>
          )}
        </section>

        <section className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-accent-50 text-accent-700 ring-1 ring-inset ring-accent-100">
                <KeyRound aria-hidden="true" className="size-4.5" />
              </span>
              <div>
                <h3 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                  Enrolled authenticators
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  Manage the authenticator apps that can verify your account.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={async () => {
                setBusy("refresh");
                await reloadFactors();
                setBusy(null);
                router.refresh();
              }}
              disabled={busy !== null}
              aria-label="Refresh authenticator list"
            >
              {busy === "refresh" ? (
                <Spinner size="sm" label="Refreshing" />
              ) : (
                <RefreshCw aria-hidden="true" className="size-4" />
              )}
            </Button>
          </div>

          {verifiedCount === 0 ? (
            <p className="mt-4 rounded-2xl border border-dashed border-line bg-surface-muted/40 px-4 py-5 text-sm leading-relaxed text-muted">
              No authenticator app is enrolled yet.{" "}
              {required
                ? "Enroll one to unlock the admin workspace."
                : "Enrolling one adds a strong second step when you sign in."}
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {factors.map((factor) => (
                <li
                  key={factor.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface-muted/40 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-ink">
                      {factor.friendlyName}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      Verified · Added {formatDate(factor.createdAt)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeFactor(factor.id)}
                    disabled={busy !== null || verifiedCount <= 1}
                    className="text-muted hover:text-danger-700"
                  >
                    {busy === "remove" ? (
                      <Spinner size="sm" label="Removing authenticator" />
                    ) : (
                      <Trash2 aria-hidden="true" className="size-4" />
                    )}
                    Remove
                  </Button>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 rounded-2xl border border-line bg-canvas px-4 py-3.5 text-xs leading-relaxed text-muted">
            <p className="font-semibold text-ink-soft">Replacing or losing an authenticator</p>
            <p className="mt-1">
              Add and verify a second authenticator before removing the old one.
              If you lose access to every device, use the account email recovery
              flow and ask another administrator to confirm your identity. Weitrade
              never stores authenticator secrets or backup codes in its own
              database.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
