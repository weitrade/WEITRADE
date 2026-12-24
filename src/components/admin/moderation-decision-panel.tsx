"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { CircleAlert, Gavel, ShieldAlert } from "lucide-react";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/loading";
import { Modal } from "@/components/ui/modal";
import { moderateProductAction } from "@/lib/admin/product-actions";
import { moderateSellerAction, moderateShopAction } from "@/lib/admin/actions";
import {
  initialModerationFormState,
  type ModerationFormState,
} from "@/lib/forms/state";
import { cn } from "@/lib/utils";
import { MODERATION_NOTE_MAX } from "@/lib/validation/moderation";

export interface ModerationActionOption {
  key: string;
  label: string;
  description: string;
  requiresNote: boolean;
  tone: "primary" | "secondary" | "danger";
}

interface PanelBaseProps {
  targetId: string;
  targetName: string;
  statusLabel: string;
  actions: readonly ModerationActionOption[];
}

interface ModerationPanelProps extends PanelBaseProps {
  kind: "shop" | "seller" | "product";
  action: (
    previousState: ModerationFormState,
    formData: FormData,
  ) => Promise<ModerationFormState>;
}

/**
 * Moderation controls shown on an admin detail page. The trigger and form live
 * inside an accessible modal; the actual decision is applied by the session-
 * scoped server action, which calls the admin-only database function.
 */
function ModerationPanel({
  kind,
  action,
  targetId,
  targetName,
  statusLabel,
  actions,
}: ModerationPanelProps) {
  const localize = translator(useLocale());

  const [open, setOpen] = useState(false);
  const noun =
    kind === "shop"
      ? "shop"
      : kind === "product"
        ? "product"
        : "seller application";
  const hasActions = actions.length > 0;

  return (
    <section className="rounded-panel border border-line border-t-4 border-t-brand-700 bg-white p-4 shadow-soft sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-card bg-brand-950 text-gold-300 ring-1 ring-inset ring-brand-100">
            <Gavel aria-hidden="true" className="size-4.5" />
          </span>
          <div>
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-brand-800">
              {localize("Moderation")}
            </p>
            <h2 className="mt-1 font-display text-xl font-bold tracking-[-0.025em] text-ink">
              {localize("Make a review decision")}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted">
              {hasActions
                ? localize.format(
                    "Decisions available for this {0} are listed in the review dialog. Every decision is written to the moderation history and audit log and is visible to the seller.",
                    [noun],
                  )
                : localize.format(
                    "There are no moderation actions available for this {0} while it is {1}. Available actions update automatically as the record moves through review.",
                    [noun, statusLabel.toLowerCase()],
                  )}
            </p>
          </div>
        </div>

        {hasActions ? (
          <Button
            type="button"
            size="lg"
            className="shrink-0"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
          >
            <Gavel aria-hidden="true" className="size-4" />
            {localize("Review & decide")}
          </Button>
        ) : (
          <Badge variant="outline" className="shrink-0 self-start">
            {localize("No actions available")}
          </Badge>
        )}
      </div>

      {hasActions ? (
        <ul className="mt-5 flex flex-wrap gap-2">
          {actions.map((option) => (
            <li key={option.key}>
              <Badge
                variant={
                  option.tone === "danger"
                    ? "danger"
                    : option.tone === "primary"
                      ? "brand"
                      : "accent"
                }
              >
                {localize(option.label)}
                {option.requiresNote ? localize(" · reason required") : ""}
              </Badge>
            </li>
          ))}
        </ul>
      ) : null}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={localize.format("Moderate {0}", [targetName])}
        description={localize.format(
          "Current status: {0}. Choose one decision and add a note for the seller. Administrators cannot grant themselves roles, and every decision is recorded.",
          [statusLabel],
        )}
        size="lg"
      >
        {open ? (
          <ModerationDecisionForm
            action={action}
            targetId={targetId}
            targetName={targetName}
            actions={actions}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </Modal>
    </section>
  );
}

export function ShopModerationPanel(props: PanelBaseProps) {
  return <ModerationPanel {...props} kind="shop" action={moderateShopAction} />;
}

export function SellerModerationPanel(props: PanelBaseProps) {
  return (
    <ModerationPanel {...props} kind="seller" action={moderateSellerAction} />
  );
}

export function ProductModerationPanel(props: PanelBaseProps) {
  return (
    <ModerationPanel {...props} kind="product" action={moderateProductAction} />
  );
}

function DecisionSubmitButton({
  label,
  danger,
}: {
  label: string;
  danger: boolean;
}) {
  const localize = translator(useLocale());

  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={danger ? "danger" : "primary"}
      disabled={pending}
      aria-disabled={pending}
    >
      {pending ? (
        <Spinner size="sm" label={localize("Recording decision")} />
      ) : null}
      {pending ? localize("Recording decision…") : localize(label)}
    </Button>
  );
}

function ModerationDecisionForm({
  action,
  targetId,
  targetName,
  actions,
  onClose,
}: {
  action: ModerationPanelProps["action"];
  targetId: string;
  targetName: string;
  actions: readonly ModerationActionOption[];
  onClose: () => void;
}) {
  const localize = translator(useLocale());

  const [state, formAction] = useActionState<ModerationFormState, FormData>(
    action,
    initialModerationFormState,
  );
  const [selected, setSelected] = useState("");
  const [note, setNote] = useState("");

  const selectedOption = actions.find((option) => option.key === selected);
  const noteRequired = selectedOption?.requiresNote ?? false;
  const hasFieldErrors = Boolean(
    state.fieldErrors?.action || state.fieldErrors?.note,
  );

  if (state.status === "success") {
    return (
      <div className="space-y-5">
        <Alert variant="success" title={localize("Decision recorded")}>
          {localize(state.message) ??
            localize("The moderation decision was recorded.")}
        </Alert>
        <p className="text-sm leading-relaxed text-muted">
          {localize(
            "The seller can see this decision and your note. The review history and audit log on this page have been updated.",
          )}
        </p>
        <div className="flex justify-end">
          <Button type="button" onClick={onClose}>
            {localize("Done")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="space-y-5">
      <input type="hidden" name="targetId" value={targetId} />

      {state.status === "error" && state.message && !hasFieldErrors ? (
        <Alert variant="error">{localize(state.message)}</Alert>
      ) : null}

      <fieldset
        aria-describedby={
          state.fieldErrors?.action ? "moderation-action-error" : undefined
        }
      >
        <legend className="text-[0.8125rem] font-semibold text-ink-soft">
          {localize("Decision for")} {targetName}
        </legend>

        <div className="mt-2.5 space-y-2.5">
          {actions.map((option) => {
            const id = `moderation-action-${option.key}`;
            const isSelected = selected === option.key;

            return (
              <label
                key={option.key}
                htmlFor={id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5 transition-colors focus-within:ring-2 focus-within:ring-accent-400 focus-within:ring-offset-2 focus-within:ring-offset-surface",
                  isSelected
                    ? option.tone === "danger"
                      ? "border-danger-500 bg-danger-50/70"
                      : option.tone === "primary"
                        ? "border-brand-500 bg-brand-50"
                        : "border-accent-400 bg-accent-50/70"
                    : "border-line bg-surface hover:border-line-strong",
                )}
              >
                <input
                  id={id}
                  type="radio"
                  name="action"
                  value={option.key}
                  checked={isSelected}
                  onChange={() => setSelected(option.key)}
                  className="mt-1 size-4 shrink-0 accent-[var(--color-brand-700)]"
                />
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-ink">
                      {localize(option.label)}
                    </span>
                    {option.requiresNote ? (
                      <Badge variant="warning">
                        {localize("Reason required")}
                      </Badge>
                    ) : (
                      <Badge variant="outline">
                        {localize("Note optional")}
                      </Badge>
                    )}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    {localize(option.description)}
                  </span>
                </span>
              </label>
            );
          })}
        </div>

        {state.fieldErrors?.action ? (
          <p
            id="moderation-action-error"
            role="alert"
            className="mt-2 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-danger-700"
          >
            <CircleAlert
              aria-hidden="true"
              className="mt-0.5 size-3.5 shrink-0"
            />
            {localize(state.fieldErrors.action)}
          </p>
        ) : null}
      </fieldset>

      <Field
        htmlFor="moderation-note"
        label={
          selectedOption
            ? noteRequired
              ? localize("Reason for the seller (required)")
              : localize("Note for the seller (optional)")
            : localize("Note for the seller")
        }
        error={state.fieldErrors?.note}
        hint={localize.format("{0}/{1} characters. {2}", [
          note.trim().length,
          MODERATION_NOTE_MAX,
          noteRequired
            ? "Explain what needs to change or why, using at least 5 characters."
            : selectedOption
              ? "Add context if helpful; optional notes are shared with the seller."
              : "Select a decision to see whether a reason is required.",
        ])}
      >
        <Textarea
          id="moderation-note"
          name="note"
          rows={4}
          value={note}
          maxLength={MODERATION_NOTE_MAX}
          onChange={(event) => setNote(event.target.value)}
          placeholder={
            noteRequired
              ? localize(
                  "Tell the seller what to change or why this decision was made…",
                )
              : localize("Optional context for the seller…")
          }
          aria-invalid={state.fieldErrors?.note ? true : undefined}
          aria-describedby={
            state.fieldErrors?.note
              ? "moderation-note-error"
              : "moderation-note-hint"
          }
        />
      </Field>

      <div className="rounded-2xl border border-line bg-surface-muted/50 px-4 py-3 text-xs leading-relaxed text-muted">
        <p className="flex items-start gap-2">
          {selectedOption?.tone === "danger" ? (
            <ShieldAlert
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-danger-600"
            />
          ) : (
            <Gavel
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-brand-700"
            />
          )}
          <span>
            {localize("This action is recorded as you against")} {targetName}{" "}
            {localize(
              "in the audit log and the seller's moderation history. Status and role changes are applied only by the admin-only database function.",
            )}
          </span>
        </p>
      </div>

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end">
        <Button type="button" variant="ghost" onClick={onClose}>
          {localize("Cancel")}
        </Button>
        <DecisionSubmitButton
          label={
            selectedOption
              ? localize(selectedOption.label)
              : localize("Choose a decision first")
          }
          danger={selectedOption?.tone === "danger"}
        />
      </div>
    </form>
  );
}
