"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { regions, countryName, currencies } from "@/lib/markets";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CircleCheck,
  ClipboardCheck,
  ImagePlus,
  MapPin,
  Store,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

import { MARKETPLACE_CATEGORY_DEFS } from "@/config/marketplace";
import { BRAND_PALETTES, BRAND_COLOR_IDS } from "@/config/shop-theme";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Spinner } from "@/components/ui/loading";
import {
  initialSellerApplicationFormState,
  type SellerApplicationFormState,
} from "@/lib/forms/state";
import {
  checkShopSlugAction,
  saveSellerApplicationAction,
  uploadOnboardingImageAction,
} from "@/lib/seller/actions";
import { MAX_SHOP_IMAGE_BYTES } from "@/lib/validation/image";
import { toFieldErrors } from "@/lib/validation/auth";
import {
  SELLER_BUSINESS_TYPES,
  SELLER_CATEGORY_SLUGS,
  SELLER_OPERATING_STATUSES,
  SELLER_PROVINCES,
  sellerApplicationSchema,
  type SellerApplicationFieldName,
} from "@/lib/validation/seller";

type FieldValues = Record<SellerApplicationFieldName, string>;

export type SellerOnboardingDefaults = Partial<FieldValues> & {
  accountId?: string;
};

interface SellerOnboardingFormProps {
  configured: boolean;
  mode: "apply" | "edit";
  defaults?: SellerOnboardingDefaults;
  initialStep?: number;
  reservedSlug?: string | null;
  mapEnabled?: boolean;
}

const CATEGORY_OPTIONS = SELLER_CATEGORY_SLUGS.map((slug) => ({
  slug,
  name:
    MARKETPLACE_CATEGORY_DEFS.find((category) => category.slug === slug)
      ?.name ?? slug,
}));

const BUSINESS_TYPE_LABELS: Record<
  (typeof SELLER_BUSINESS_TYPES)[number],
  string
> = {
  sole_proprietor: "Sole proprietor",
  partnership: "Partnership",
  limited_company: "Limited company",
  cooperative: "Cooperative",
  informal: "Informal / small trader",
};

const OPERATING_STATUS_LABELS: Record<
  (typeof SELLER_OPERATING_STATUSES)[number],
  string
> = {
  starting: "Just starting out",
  operating: "Currently operating",
  seasonal: "Seasonal business",
};

const ALL_FIELDS: readonly SellerApplicationFieldName[] = [
  "ownerFullName",
  "profileImageUrl",
  "businessName",
  "businessCategory",
  "businessDescription",
  "businessEmail",
  "businessPhone",
  "businessType",
  "websiteUrl",
  "registrationInfo",
  "operatingStatus",
  "businessAddress",
  "addressDescription",
  "province",
  "district",
  "sector",
  "city",
  "country",
  "preferredCurrency",
  "latitude",
  "longitude",
  "shopName",
  "shopSlug",
  "shopDescription",
  "shopLogoUrl",
  "shopCoverUrl",
  "shopBrandColor",
  "shopContactEmail",
  "shopContactPhone",
  "shopOpeningHours",
  "termsAccepted",
];

const STEP_META = [
  {
    title: "Personal info",
    blurb: "Who is applying and how the review team can reach you.",
    icon: UserRound,
    fields: ["ownerFullName", "profileImageUrl"],
  },
  {
    title: "Business info",
    blurb:
      "Tell reviewers what your business does and how customers can reach it.",
    icon: Building2,
    fields: [
      "businessName",
      "businessCategory",
      "businessDescription",
      "businessEmail",
      "businessPhone",
      "businessType",
      "websiteUrl",
      "registrationInfo",
      "operatingStatus",
    ],
  },
  {
    title: "Business location",
    blurb:
      "Where your business operates. Admin reviewers see this during review.",
    icon: MapPin,
    fields: [
      "country",
      "preferredCurrency",
      "province",
      "district",
      "sector",
      "city",
      "businessAddress",
      "addressDescription",
      "latitude",
      "longitude",
    ],
  },
  {
    title: "Your shop",
    blurb:
      "Reserve your public /shop/ address, pick a brand colour and add storefront contact details.",
    icon: Store,
    fields: [
      "shopName",
      "shopSlug",
      "shopDescription",
      "shopLogoUrl",
      "shopCoverUrl",
      "shopBrandColor",
      "shopContactEmail",
      "shopContactPhone",
      "shopOpeningHours",
    ],
  },
  {
    title: "Review & submit",
    blurb:
      "Check your details, accept the marketplace rules and send your application.",
    icon: ClipboardCheck,
    fields: ["termsAccepted"],
  },
] as const satisfies ReadonlyArray<{
  title: string;
  blurb: string;
  icon: LucideIcon;
  fields: readonly SellerApplicationFieldName[];
}>;

const LAST_STEP = STEP_META.length - 1;

function buildInitialValues(defaults?: SellerOnboardingDefaults): FieldValues {
  const values = {} as FieldValues;

  for (const field of ALL_FIELDS) {
    values[field] = defaults?.[field] ?? "";
  }

  values.country ||= "RW";
  values.preferredCurrency ||= "RWF";
  if (!values.shopBrandColor) values.shopBrandColor = "forest";

  if (
    !values.businessCategory ||
    !(SELLER_CATEGORY_SLUGS as readonly string[]).includes(
      values.businessCategory,
    )
  ) {
    values.businessCategory = "";
  }

  return values;
}

function stepForField(field: SellerApplicationFieldName): number {
  const index = STEP_META.findIndex((step) =>
    (step.fields as readonly SellerApplicationFieldName[]).includes(field),
  );
  return index < 0 ? 0 : index;
}

function fieldElementId(field: SellerApplicationFieldName) {
  return `seller-${field}`;
}

function IntentSubmitButton({
  intent,
  pendingText,
  children,
  variant,
  disabled,
}: {
  intent: "draft" | "submit" | "resubmit";
  pendingText: string;
  children: React.ReactNode;
  variant: "primary" | "secondary";
  disabled?: boolean;
}) {
  const { pending, data } = useFormStatus();
  const isActive = pending && data?.get("intent") === intent;
  const isDisabled = pending || disabled;

  return (
    <Button
      type="submit"
      name="intent"
      value={intent}
      variant={variant}
      size="lg"
      disabled={isDisabled}
      aria-disabled={isDisabled}
    >
      {isActive ? (
        <>
          <Spinner size="sm" label={pendingText} />
          {pendingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

function ImageUploadField({
  id,
  label,
  hint,
  value,
  onChange,
  kind,
  error,
  disabled,
  required,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (value: string) => void;
  kind: "profile" | "logo" | "cover";
  error?: string;
  disabled: boolean;
  required?: boolean;
}) {
  const localize = translator(useLocale());

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File | null) {
    setUploadError(null);
    if (!file) return;

    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      setUploadError("Upload a PNG, JPG or WebP image.");
      return;
    }

    if (file.size > MAX_SHOP_IMAGE_BYTES) {
      setUploadError("Images must be 2.5 MB or smaller.");
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("kind", kind);
      const result = await uploadOnboardingImageAction(formData);

      if (result.ok && result.url) {
        onChange(result.url);
      } else {
        setUploadError(
          result.error ?? "We could not upload that image right now.",
        );
      }
    } catch (uploadFailure) {
      console.error("Onboarding upload failed.", uploadFailure);
      setUploadError(
        "We could not upload that image right now. Try again shortly.",
      );
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const message = error ?? uploadError;

  return (
    <div className="rounded-2xl border border-line bg-surface-muted/35 p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
        <div className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-surface">
          {value ? (
            <Image
              src={value}
              alt={localize.format("{0} preview", [label])}
              width={96}
              height={96}
              unoptimized
              className="size-full object-cover"
            />
          ) : (
            <ImagePlus aria-hidden="true" className="size-7 text-muted" />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-2">
          <label
            htmlFor={id}
            className="block text-[0.8125rem] font-semibold text-ink-soft"
          >
            {localize(label)}{" "}
            {!required ? (
              <span className="font-normal text-muted">
                {localize("(optional)")}
              </span>
            ) : null}
          </label>
          <p id={`${id}-hint`} className="text-xs leading-relaxed text-muted">
            {localize(hint)}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              id={id}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              disabled={disabled || uploading}
              aria-invalid={message ? true : undefined}
              aria-describedby={message ? `${id}-error` : `${id}-hint`}
              onChange={(event) =>
                void handleFile(event.target.files?.[0] ?? null)
              }
              className="sr-only"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading ? (
                <>
                  <Spinner size="sm" label={localize("Uploading image")} />
                  {localize("Uploading...")}
                </>
              ) : value ? (
                localize("Replace image")
              ) : (
                localize("Choose image")
              )}
            </Button>
            {value ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || uploading}
                onClick={() => {
                  onChange("");
                  setUploadError(null);
                }}
              >
                <Trash2 aria-hidden="true" className="size-4" />
                {localize("Remove")}
              </Button>
            ) : null}
          </div>
          {message ? (
            <p
              id={`${id}-error`}
              role="alert"
              className="text-xs font-medium text-danger"
            >
              {localize(message)}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/**
 * Five-step seller application form with draft saving, real-time shop address
 * checks, validated image uploads and a review step. Server-side validation
 * in `saveSellerApplicationAction` remains the authority; the per-step check
 * below only helps the applicant fix issues before sending the form.
 */
export function SellerOnboardingForm({
  configured,
  mode,
  defaults,
  initialStep = 0,
  reservedSlug = null,
  mapEnabled = false,
}: SellerOnboardingFormProps) {
  const localize = translator(useLocale());

  const [state, formAction] = useActionState<
    SellerApplicationFormState,
    FormData
  >(saveSellerApplicationAction, initialSellerApplicationFormState);
  const [values, setValues] = useState<FieldValues>(() =>
    buildInitialValues(defaults),
  );
  const [step, setStep] = useState(() =>
    Math.min(LAST_STEP, Math.max(0, Math.trunc(initialStep))),
  );
  const [clientErrors, setClientErrors] = useState<
    Partial<Record<SellerApplicationFieldName, string>>
  >({});
  const [clearedState, setClearedState] = useState<{
    forState: typeof state;
    fields: Set<SellerApplicationFieldName>;
  }>(() => ({ forState: state, fields: new Set() }));

  const [slugLookup, setSlugLookup] = useState<{
    forSlug: string;
    status: "checking" | "available" | "taken" | "invalid" | "error";
    message?: string;
  } | null>(null);
  const slugCheckSequence = useRef(0);

  const clearedErrors = useMemo(
    () =>
      clearedState.forState === state
        ? clearedState.fields
        : new Set<SellerApplicationFieldName>(),
    [clearedState, state],
  );

  const effectiveErrors = useMemo(() => {
    const merged: Partial<Record<SellerApplicationFieldName, string>> = {};

    for (const [field, message] of Object.entries(state.fieldErrors ?? {})) {
      if (message && !clearedErrors.has(field as SellerApplicationFieldName)) {
        merged[field as SellerApplicationFieldName] = message;
      }
    }

    for (const [field, message] of Object.entries(clientErrors)) {
      if (message) merged[field as SellerApplicationFieldName] = message;
    }

    return merged;
  }, [clearedErrors, clientErrors, state.fieldErrors]);

  // Bring the first server field error into view (jumping to its step).
  useEffect(() => {
    if (state.status !== "error" || !state.fieldErrors) return;
    const firstField = ALL_FIELDS.find((field) => state.fieldErrors?.[field]);
    if (!firstField) return;

    const targetStep = stepForField(firstField);
    const frame = requestAnimationFrame(() => {
      setStep(targetStep);
      requestAnimationFrame(() => {
        const element = document.getElementById(fieldElementId(firstField));
        element?.focus();
        element?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [state]);

  // Debounced real-time shop slug availability check.
  const slugValue = values.shopSlug.trim().toLowerCase();
  const isReservedCurrentSlug = Boolean(
    reservedSlug && slugValue === reservedSlug.toLowerCase(),
  );

  const slugState: {
    status: "idle" | "checking" | "available" | "taken" | "invalid" | "error";
    message?: string;
  } = !values.shopSlug
    ? { status: "idle" }
    : isReservedCurrentSlug
      ? {
          status: "available",
          message: "This is the shop address saved on your application.",
        }
      : slugLookup && slugLookup.forSlug === slugValue
        ? { status: slugLookup.status, message: slugLookup.message }
        : { status: "checking", message: "Checking availability..." };

  useEffect(() => {
    const sequence = ++slugCheckSequence.current;
    const raw = values.shopSlug;

    if (
      !raw ||
      (reservedSlug && raw.trim().toLowerCase() === reservedSlug.toLowerCase())
    ) {
      return;
    }

    const normalized = raw.trim().toLowerCase();
    const timer = window.setTimeout(async () => {
      try {
        const result = await checkShopSlugAction(raw, reservedSlug);
        if (slugCheckSequence.current !== sequence) return;
        setSlugLookup({
          forSlug: normalized,
          status: result.status,
          message: result.message,
        });
        if (
          result.status === "available" ||
          result.status === "taken" ||
          result.status === "invalid"
        ) {
          setClientErrors((current) => {
            if (!current.shopSlug) return current;
            const next = { ...current };
            delete next.shopSlug;
            return next;
          });
        }
      } catch (error) {
        if (slugCheckSequence.current !== sequence) return;
        console.error("Shop slug check failed.", error);
        setSlugLookup({
          forSlug: normalized,
          status: "error",
          message: "We could not check that address right now.",
        });
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [reservedSlug, values.shopSlug]);

  function updateValue(field: SellerApplicationFieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setClearedState((current) => {
      const base =
        current.forState === state
          ? current.fields
          : new Set<SellerApplicationFieldName>();
      if (base.has(field)) return current;
      const next = new Set(base);
      next.add(field);
      return { forState: state, fields: next };
    });
    setClientErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function validateStep(stepIndex: number) {
    const parsed = sellerApplicationSchema.safeParse(values);
    const errors = parsed.success
      ? {}
      : toFieldErrors<SellerApplicationFieldName>(parsed.error);
    const stepErrors: Partial<Record<SellerApplicationFieldName, string>> = {};

    for (const field of STEP_META[stepIndex].fields) {
      if (errors[field]) stepErrors[field] = errors[field];
    }

    if (stepIndex === 3 || stepIndex === 4) {
      if (!errors.shopSlug && slugState.status === "taken") {
        stepErrors.shopSlug =
          slugState.message ?? "That shop address is taken.";
      }
    }

    return stepErrors;
  }

  const stepHeading = useRef<HTMLHeadingElement>(null);

  function moveToStep(index: number) {
    if (index === step) return;
    setStep(index);
    requestAnimationFrame(() => {
      stepHeading.current?.focus({ preventScroll: true });
      stepHeading.current?.scrollIntoView({ block: "start" });
    });
  }

  function goNext() {
    const stepErrors = validateStep(step);
    if (Object.keys(stepErrors).length > 0) {
      setClientErrors((existing) => ({ ...existing, ...stepErrors }));
      const firstField = STEP_META[step].fields.find(
        (field) => stepErrors[field],
      );
      if (firstField) {
        const element = document.getElementById(fieldElementId(firstField));
        element?.focus();
      }
      return;
    }

    moveToStep(Math.min(step + 1, LAST_STEP));
  }

  function goBack() {
    moveToStep(Math.max(step - 1, 0));
  }

  function jumpToStep(index: number) {
    if (index <= step) moveToStep(index);
  }

  function errorProps(field: SellerApplicationFieldName, hasHint = false) {
    const message = effectiveErrors[field];
    const id = fieldElementId(field);
    return {
      id,
      name: field,
      value: values[field],
      disabled: !configured,
      "aria-invalid": message ? true : undefined,
      "aria-describedby": message
        ? `${id}-error`
        : hasHint
          ? `${id}-hint`
          : undefined,
    };
  }

  const StepIcon = STEP_META[step].icon;
  const parsedLat =
    values.latitude.trim() === "" ? NaN : Number(values.latitude);
  const parsedLng =
    values.longitude.trim() === "" ? NaN : Number(values.longitude);
  const hasValidCoordinates =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;
  const delta = 0.012;
  const mapSrc = hasValidCoordinates
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${parsedLng - delta}%2C${parsedLat - delta}%2C${parsedLng + delta}%2C${parsedLat + delta}&layer=mapnik&marker=${parsedLat}%2C${parsedLng}`
    : null;

  const categoryName =
    CATEGORY_OPTIONS.find((option) => option.slug === values.businessCategory)
      ?.name ?? values.businessCategory;

  const reviewSections = [
    { stepIndex: 0, title: "Personal info" },
    { stepIndex: 1, title: "Business info" },
    { stepIndex: 2, title: "Location" },
    { stepIndex: 3, title: "Shop" },
  ];

  return (
    <form
      action={formAction}
      noValidate
      onKeyDown={(event) => {
        if (
          event.key === "Enter" &&
          step < LAST_STEP &&
          !(event.target instanceof HTMLTextAreaElement) &&
          !(event.target instanceof HTMLButtonElement)
        ) {
          event.preventDefault();
        }
      }}
      className="min-w-0 space-y-6 [&_input]:min-w-0 [&_select]:min-w-0 [&_textarea]:min-w-0"
    >
      <input type="hidden" name="currentStep" value={String(step + 1)} />
      <input
        type="hidden"
        name="profileImageUrl"
        value={values.profileImageUrl}
      />
      <input type="hidden" name="shopLogoUrl" value={values.shopLogoUrl} />
      <input type="hidden" name="shopCoverUrl" value={values.shopCoverUrl} />

      {!configured ? (
        <Alert
          variant="warning"
          title={localize("Applications are unavailable right now")}
        >
          {localize(
            "Seller applications cannot be submitted at the moment. Please check back shortly and try again.",
          )}
        </Alert>
      ) : null}

      {state.status === "error" && state.message ? (
        <div role="alert">
          <Alert variant="error">{localize(state.message)}</Alert>
        </div>
      ) : null}

      {state.status === "success" && state.message ? (
        <div role="status">
          <Alert variant="success">{localize(state.message)}</Alert>
        </div>
      ) : null}

      <ol
        className="grid grid-cols-5 gap-1.5 sm:gap-3"
        aria-label={localize("Application steps")}
      >
        {STEP_META.map((item, index) => {
          const active = index === step;
          return (
            <li key={item.title} aria-current={active ? "step" : undefined}>
              <button
                type="button"
                disabled={index > step}
                onClick={() => jumpToStep(index)}
                aria-label={
                  localize("Step") +
                  " " +
                  (index + 1) +
                  ": " +
                  localize(item.title)
                }
                className={
                  "flex min-h-12 w-full flex-col items-center justify-center gap-2 rounded-card border p-2 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-brand-600 sm:min-h-24 " +
                  (active
                    ? "border-brand-950 bg-brand-950 text-white"
                    : index < step
                      ? "border-brand-200 bg-brand-50 text-brand-800 hover:border-brand-600"
                      : "border-line bg-canvas text-muted")
                }
              >
                {index < step ? (
                  <CircleCheck aria-hidden="true" size={20} />
                ) : (
                  <span className={active ? "text-gold-300" : ""}>
                    0{index + 1}
                  </span>
                )}
                <span className="hidden sm:block">{localize(item.title)}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="flex items-start gap-3 border-b border-line pb-5">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
          <StepIcon aria-hidden="true" className="size-4.5" />
        </span>
        <div>
          <h2
            ref={stepHeading}
            tabIndex={-1}
            className="scroll-mt-32 font-display text-2xl font-bold tracking-tight text-brand-950"
          >
            <span className="market-label mb-1 block">
              {localize("Step")} {step + 1} {localize("of")} {STEP_META.length}
            </span>
            {localize(STEP_META[step].title)}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {localize(STEP_META[step].blurb)}
          </p>
        </div>
      </div>

      {/* Step 1: Personal info */}
      <div hidden={step !== 0} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            htmlFor={fieldElementId("ownerFullName")}
            label={localize("Legal full name")}
            error={effectiveErrors.ownerFullName}
          >
            <Input
              {...errorProps("ownerFullName")}
              type="text"
              autoComplete="name"
              placeholder={localize("e.g. Aline Uwase")}
              onChange={(event) =>
                updateValue("ownerFullName", event.target.value)
              }
            />
          </Field>

          <Field
            htmlFor="seller-account-email"
            label={localize("Account email")}
            hint={localize(
              "This is the email linked to your Weitrade account.",
            )}
          >
            <Input
              id="seller-account-email"
              type="email"
              value={defaults?.businessEmail ?? ""}
              readOnly
              disabled
            />
          </Field>

          <Field
            htmlFor="seller-account-id"
            label={localize("Account ID")}
            hint={localize(
              "Share this reference with support if you need help with your application.",
            )}
          >
            <Input
              id="seller-account-id"
              type="text"
              value={defaults?.accountId ?? "Available after signing in"}
              readOnly
              disabled
            />
          </Field>
        </div>

        <ImageUploadField
          id={fieldElementId("profileImageUrl")}
          label={localize("Profile photo")}
          hint={localize(
            "A clear photo of you or your business owner. PNG, JPG or WebP up to 2.5 MB.",
          )}
          value={values.profileImageUrl}
          onChange={(value) => updateValue("profileImageUrl", value)}
          kind="profile"
          error={effectiveErrors.profileImageUrl}
          disabled={!configured}
        />
      </div>

      {/* Step 2: Business info */}
      <div hidden={step !== 1} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            htmlFor={fieldElementId("businessName")}
            label={localize("Business name")}
            error={effectiveErrors.businessName}
          >
            <Input
              {...errorProps("businessName")}
              type="text"
              autoComplete="organization"
              placeholder={localize("e.g. Kigali Home & Living")}
              onChange={(event) =>
                updateValue("businessName", event.target.value)
              }
            />
          </Field>

          <Field
            htmlFor={fieldElementId("businessCategory")}
            label={localize("Main category")}
            error={effectiveErrors.businessCategory}
          >
            <Select
              {...errorProps("businessCategory")}
              onChange={(event) =>
                updateValue("businessCategory", event.target.value)
              }
            >
              <option value="">{localize("Choose a category")}</option>
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.slug} value={option.slug}>
                  {localize(option.name)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field
          htmlFor={fieldElementId("businessDescription")}
          label={localize("What does your business sell?")}
          error={localize(effectiveErrors.businessDescription)}
          hint={localize.format(
            "{0}/1200 characters — at least 20 characters",
            [values.businessDescription.trim().length],
          )}
        >
          <Textarea
            {...errorProps("businessDescription", true)}
            rows={5}
            placeholder={localize(
              "Describe your products, what makes your business unique and who your customers are.",
            )}
            onChange={(event) =>
              updateValue("businessDescription", event.target.value)
            }
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            htmlFor={fieldElementId("businessEmail")}
            label={localize("Business email")}
            error={effectiveErrors.businessEmail}
          >
            <Input
              {...errorProps("businessEmail")}
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder={localize("orders@yourshop.rw")}
              onChange={(event) =>
                updateValue("businessEmail", event.target.value)
              }
            />
          </Field>

          <Field
            htmlFor={fieldElementId("businessPhone")}
            label={localize("Business phone")}
            error={effectiveErrors.businessPhone}
            hint={localize("Include the country code, e.g. +250 788 000 000.")}
          >
            <Input
              {...errorProps("businessPhone", true)}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={localize("+250 7XX XXX XXX")}
              onChange={(event) =>
                updateValue("businessPhone", event.target.value)
              }
            />
          </Field>

          <Field
            htmlFor={fieldElementId("businessType")}
            label={localize("Business type")}
            error={effectiveErrors.businessType}
          >
            <Select
              {...errorProps("businessType")}
              onChange={(event) =>
                updateValue("businessType", event.target.value)
              }
            >
              <option value="">{localize("Choose a business type")}</option>
              {SELLER_BUSINESS_TYPES.map((type) => (
                <option key={type} value={type}>
                  {BUSINESS_TYPE_LABELS[type]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            htmlFor={fieldElementId("operatingStatus")}
            label={localize("Operating status")}
            error={effectiveErrors.operatingStatus}
          >
            <Select
              {...errorProps("operatingStatus")}
              onChange={(event) =>
                updateValue("operatingStatus", event.target.value)
              }
            >
              <option value="">{localize("Choose your status")}</option>
              {SELLER_OPERATING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {OPERATING_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Field>

          <Field
            htmlFor={fieldElementId("websiteUrl")}
            label={localize("Website or social page")}
            optional
            error={effectiveErrors.websiteUrl}
            hint={localize("Must start with https://")}
          >
            <Input
              {...errorProps("websiteUrl", true)}
              required={false}
              type="url"
              inputMode="url"
              autoComplete="url"
              placeholder="https://yourshop.rw"
              onChange={(event) =>
                updateValue("websiteUrl", event.target.value)
              }
            />
          </Field>

          <Field
            htmlFor={fieldElementId("registrationInfo")}
            label={localize("Registration details")}
            optional
            error={effectiveErrors.registrationInfo}
            hint={localize(
              "Company code, TIN or cooperative registration if available.",
            )}
          >
            <Input
              {...errorProps("registrationInfo", true)}
              required={false}
              type="text"
              placeholder={localize("e.g. TIN 123456789")}
              onChange={(event) =>
                updateValue("registrationInfo", event.target.value)
              }
            />
          </Field>
        </div>
      </div>

      {/* Step 3: Location */}
      <div hidden={step !== 2} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            htmlFor={fieldElementId("country")}
            label={localize("Country or territory")}
            error={effectiveErrors.country}
          >
            <Select
              {...errorProps("country")}
              onChange={(e) => updateValue("country", e.target.value)}
            >
              {regions.map((r) => (
                <option key={r.code} value={r.code}>
                  {localize.region(r.code, r.name)}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            htmlFor={fieldElementId("preferredCurrency")}
            label={localize("Preferred shop currency")}
            error={effectiveErrors.preferredCurrency}
          >
            <Select
              {...errorProps("preferredCurrency")}
              onChange={(e) => updateValue("preferredCurrency", e.target.value)}
            >
              {currencies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </Field>

          <Field
            htmlFor={fieldElementId("province")}
            label={localize("State, province or region")}
            error={effectiveErrors.province}
          >
            {values.country === "RW" ? (
              <Select
                {...errorProps("province")}
                onChange={(event) =>
                  updateValue("province", event.target.value)
                }
              >
                <option value="">{localize("Choose a province")}</option>
                {SELLER_PROVINCES.map((province) => (
                  <option key={province} value={province}>
                    {province}
                  </option>
                ))}
              </Select>
            ) : (
              <Input
                {...errorProps("province")}
                onChange={(e) => updateValue("province", e.target.value)}
              />
            )}
          </Field>

          <Field
            htmlFor={fieldElementId("district")}
            label={localize("District or county")}
            error={effectiveErrors.district}
          >
            <Input
              {...errorProps("district")}
              type="text"
              placeholder={localize("e.g. Gasabo")}
              onChange={(event) => updateValue("district", event.target.value)}
            />
          </Field>

          <Field
            htmlFor={fieldElementId("sector")}
            label={localize("Area or neighborhood")}
            error={effectiveErrors.sector}
          >
            <Input
              {...errorProps("sector")}
              type="text"
              placeholder={localize("e.g. Remera")}
              onChange={(event) => updateValue("sector", event.target.value)}
            />
          </Field>

          <Field
            htmlFor={fieldElementId("city")}
            label={localize("City or town")}
            error={effectiveErrors.city}
          >
            <Input
              {...errorProps("city")}
              type="text"
              placeholder={localize("e.g. Kigali")}
              onChange={(event) => updateValue("city", event.target.value)}
            />
          </Field>

          <Field
            htmlFor={fieldElementId("businessAddress")}
            label={localize("Street address")}
            error={effectiveErrors.businessAddress}
          >
            <Input
              {...errorProps("businessAddress")}
              type="text"
              autoComplete="street-address"
              placeholder={localize("Street, building or area")}
              onChange={(event) =>
                updateValue("businessAddress", event.target.value)
              }
            />
          </Field>
        </div>

        <Field
          htmlFor={fieldElementId("addressDescription")}
          label={localize("Address description")}
          error={localize(effectiveErrors.addressDescription)}
          hint={localize(
            "Help customers and reviewers find you: nearby landmarks, floor or shop number.",
          )}
        >
          <Textarea
            {...errorProps("addressDescription", true)}
            rows={3}
            placeholder={localize(
              "e.g. Opposite Remera market, second floor, shop 4",
            )}
            onChange={(event) =>
              updateValue("addressDescription", event.target.value)
            }
          />
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            htmlFor={fieldElementId("latitude")}
            label={localize("Latitude")}
            optional
            error={effectiveErrors.latitude}
            hint={localize("Optional pair, e.g. -1.9441")}
          >
            <Input
              {...errorProps("latitude", true)}
              required={false}
              type="text"
              inputMode="decimal"
              placeholder="-1.9441"
              onChange={(event) => updateValue("latitude", event.target.value)}
            />
          </Field>

          <Field
            htmlFor={fieldElementId("longitude")}
            label={localize("Longitude")}
            optional
            error={effectiveErrors.longitude}
            hint={localize("Add both coordinates or leave both blank.")}
          >
            <Input
              {...errorProps("longitude", true)}
              required={false}
              type="text"
              inputMode="decimal"
              placeholder="30.0619"
              onChange={(event) => updateValue("longitude", event.target.value)}
            />
          </Field>
        </div>

        <p
          id="seller-country-hint"
          className="text-xs leading-relaxed text-muted"
        >
          {localize(
            "Choose a default currency for new shops. Each shop keeps its currency once created.",
          )}
        </p>

        {mapEnabled && mapSrc ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-surface">
            <iframe
              title={localize("Map preview of your business coordinates")}
              src={mapSrc}
              loading="lazy"
              className="h-56 w-full border-0"
              referrerPolicy="no-referrer"
            />
          </div>
        ) : null}
      </div>

      {/* Step 4: Shop info */}
      <div hidden={step !== 3} className="space-y-5">
        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            htmlFor={fieldElementId("shopName")}
            label={localize("Proposed shop name")}
            error={effectiveErrors.shopName}
          >
            <Input
              {...errorProps("shopName")}
              type="text"
              placeholder={localize("e.g. Kigali Home & Living")}
              onChange={(event) => updateValue("shopName", event.target.value)}
            />
          </Field>

          <Field
            htmlFor={fieldElementId("shopSlug")}
            label={localize("Shop address")}
            error={
              effectiveErrors.shopSlug ??
              (slugState.status === "taken" || slugState.status === "invalid"
                ? localize(slugState.message)
                : undefined)
            }
            hint={localize.format("weitrade.rw/shop/{0}", [
              slugValue || "your-shop",
            ])}
          >
            <Input
              {...errorProps("shopSlug", true)}
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder={localize("your-shop-name")}
              onChange={(event) =>
                updateValue(
                  "shopSlug",
                  event.target.value.toLowerCase().replace(/\s+/g, "-"),
                )
              }
            />
            <p
              role="status"
              aria-live="polite"
              className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
                slugState.status === "available"
                  ? "text-brand-700"
                  : slugState.status === "taken" ||
                      slugState.status === "invalid"
                    ? "text-danger"
                    : slugState.status === "error"
                      ? "text-accent-700"
                      : "text-muted"
              }`}
            >
              {slugState.status === "checking" ? (
                <Spinner size="sm" label={localize("Checking shop address")} />
              ) : slugState.status === "available" ? (
                <CircleCheck aria-hidden="true" className="size-4" />
              ) : null}
              {slugState.status === "idle"
                ? localize(
                    "Lowercase letters, numbers and hyphens only. 3–48 characters.",
                  )
                : localize(slugState.message)}
            </p>
          </Field>
        </div>

        <Field
          htmlFor={fieldElementId("shopDescription")}
          label={localize("Shop description")}
          error={localize(effectiveErrors.shopDescription)}
          hint={localize.format(
            "{0}/2000 characters — at least 20 characters",
            [values.shopDescription.trim().length],
          )}
        >
          <Textarea
            {...errorProps("shopDescription", true)}
            rows={4}
            placeholder={localize(
              "Introduce your storefront: what customers will find, what makes it special and where you deliver.",
            )}
            onChange={(event) =>
              updateValue("shopDescription", event.target.value)
            }
          />
        </Field>

        <div className="grid gap-5 md:grid-cols-2">
          <ImageUploadField
            id={fieldElementId("shopLogoUrl")}
            label={localize("Shop logo")}
            hint={localize(
              "Square logo shown on your storefront. PNG, JPG or WebP up to 2.5 MB.",
            )}
            value={values.shopLogoUrl}
            onChange={(value) => updateValue("shopLogoUrl", value)}
            kind="logo"
            error={effectiveErrors.shopLogoUrl}
            disabled={!configured}
          />
          <ImageUploadField
            id={fieldElementId("shopCoverUrl")}
            label={localize("Shop cover image")}
            hint={localize(
              "Wide banner for the top of your shop page. PNG, JPG or WebP up to 2.5 MB.",
            )}
            value={values.shopCoverUrl}
            onChange={(value) => updateValue("shopCoverUrl", value)}
            kind="cover"
            error={effectiveErrors.shopCoverUrl}
            disabled={!configured}
          />
        </div>

        <fieldset>
          <legend className="text-[0.8125rem] font-semibold text-ink-soft">
            {localize("Storefront brand colour")}
          </legend>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {localize(
              "Pick from the approved Weitrade palette. You can change it later in your shop editor.",
            )}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
            {BRAND_COLOR_IDS.map((colorId) => {
              const palette = BRAND_PALETTES[colorId];
              const checked = values.shopBrandColor === colorId;
              return (
                <label
                  key={colorId}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-xs font-semibold transition-colors focus-within:ring-2 focus-within:ring-accent-400 ${
                    checked
                      ? "border-brand-400 bg-brand-50 text-brand-900"
                      : "border-line bg-surface text-ink-soft hover:border-brand-200"
                  }`}
                >
                  <input
                    type="radio"
                    name="shopBrandColor"
                    value={colorId}
                    checked={checked}
                    disabled={!configured}
                    onChange={() => updateValue("shopBrandColor", colorId)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="size-5 shrink-0 rounded-full ring-1 ring-inset ring-black/10"
                    style={{ backgroundColor: palette.primary }}
                  />
                  <span className="truncate">{localize(palette.label)}</span>
                  {checked ? (
                    <CircleCheck
                      aria-hidden="true"
                      className="ml-auto size-4 shrink-0 text-brand-700"
                    />
                  ) : null}
                </label>
              );
            })}
          </div>
          {effectiveErrors.shopBrandColor ? (
            <p role="alert" className="mt-1.5 text-xs font-medium text-danger">
              {effectiveErrors.shopBrandColor}
            </p>
          ) : null}
        </fieldset>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field
            htmlFor={fieldElementId("shopContactEmail")}
            label={localize("Shop contact email")}
            error={effectiveErrors.shopContactEmail}
          >
            <Input
              {...errorProps("shopContactEmail")}
              type="email"
              inputMode="email"
              placeholder={localize("hello@yourshop.rw")}
              onChange={(event) =>
                updateValue("shopContactEmail", event.target.value)
              }
            />
          </Field>

          <Field
            htmlFor={fieldElementId("shopContactPhone")}
            label={localize("Shop contact phone")}
            error={effectiveErrors.shopContactPhone}
          >
            <Input
              {...errorProps("shopContactPhone")}
              type="tel"
              inputMode="tel"
              placeholder={localize("+250 7XX XXX XXX")}
              onChange={(event) =>
                updateValue("shopContactPhone", event.target.value)
              }
            />
          </Field>
        </div>

        <Field
          htmlFor={fieldElementId("shopOpeningHours")}
          label={localize("Opening hours")}
          optional
          error={effectiveErrors.shopOpeningHours}
          hint={localize("e.g. Mon–Sat, 8:00–19:00")}
        >
          <Input
            {...errorProps("shopOpeningHours", true)}
            required={false}
            type="text"
            placeholder={localize("Mon–Sat, 8:00–19:00")}
            onChange={(event) =>
              updateValue("shopOpeningHours", event.target.value)
            }
          />
        </Field>
      </div>

      {/* Step 5: Review & submit */}
      <div hidden={step !== LAST_STEP} className="space-y-5">
        <div className="space-y-4">
          {reviewSections.map((section) => {
            const rows: Array<{ label: string; value: string }> =
              section.stepIndex === 0
                ? [
                    { label: "Full name", value: values.ownerFullName },
                    {
                      label: "Profile photo",
                      value: values.profileImageUrl
                        ? localize("Uploaded")
                        : localize("Not provided"),
                    },
                    {
                      label: "Account email",
                      value: defaults?.businessEmail ?? "",
                    },
                  ]
                : section.stepIndex === 1
                  ? [
                      { label: "Business name", value: values.businessName },
                      { label: "Category", value: categoryName },
                      {
                        label: "Business type",
                        value: values.businessType
                          ? (BUSINESS_TYPE_LABELS[
                              values.businessType as keyof typeof BUSINESS_TYPE_LABELS
                            ] ?? values.businessType)
                          : "",
                      },
                      {
                        label: "Operating status",
                        value: values.operatingStatus
                          ? (OPERATING_STATUS_LABELS[
                              values.operatingStatus as keyof typeof OPERATING_STATUS_LABELS
                            ] ?? values.operatingStatus)
                          : "",
                      },
                      { label: "Business email", value: values.businessEmail },
                      { label: "Business phone", value: values.businessPhone },
                      {
                        label: "Website",
                        value: values.websiteUrl || localize("Not provided"),
                      },
                      {
                        label: "Registration details",
                        value:
                          values.registrationInfo || localize("Not provided"),
                      },
                    ]
                  : section.stepIndex === 2
                    ? [
                        {
                          label: "Location",
                          value: [
                            values.businessAddress,
                            values.sector,
                            values.district,
                            values.city,
                            values.province,
                            localize.region(
                              values.country,
                              countryName(values.country),
                            ),
                            values.preferredCurrency,
                          ]
                            .filter(Boolean)
                            .join(", "),
                        },
                        {
                          label: "Address description",
                          value:
                            values.addressDescription ||
                            localize("Not provided"),
                        },
                        {
                          label: "Coordinates",
                          value:
                            values.latitude && values.longitude
                              ? `${values.latitude}, ${values.longitude}`
                              : localize("Not provided"),
                        },
                      ]
                    : [
                        { label: "Shop name", value: values.shopName },
                        {
                          label: "Shop address",
                          value: values.shopSlug
                            ? `weitrade.rw/shop/${values.shopSlug}`
                            : "",
                        },
                        {
                          label: "Brand colour",
                          value:
                            BRAND_PALETTES[
                              (values.shopBrandColor ||
                                "forest") as keyof typeof BRAND_PALETTES
                            ]?.label ?? "Forest",
                        },
                        {
                          label: "Logo / cover",
                          value:
                            [
                              values.shopLogoUrl ? "Logo uploaded" : null,
                              values.shopCoverUrl ? "Cover uploaded" : null,
                            ]
                              .filter(Boolean)
                              .join(", ") || localize("Not provided"),
                        },
                        {
                          label: "Shop contact email",
                          value: values.shopContactEmail,
                        },
                        {
                          label: "Shop contact phone",
                          value: values.shopContactPhone,
                        },
                        {
                          label: "Opening hours",
                          value:
                            values.shopOpeningHours || localize("Not provided"),
                        },
                      ];

            return (
              <section
                key={section.title}
                aria-labelledby={`review-section-${section.stepIndex}`}
                className="rounded-2xl border border-line bg-surface-muted/40 p-4 sm:p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3
                    id={`review-section-${section.stepIndex}`}
                    className="font-display text-base font-bold tracking-[-0.015em] text-ink"
                  >
                    {localize(section.title)}
                  </h3>
                  <button
                    type="button"
                    onClick={() => jumpToStep(section.stepIndex)}
                    className="rounded-full px-2.5 py-1 text-xs font-semibold text-brand-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
                  >
                    {localize("Edit")}
                  </button>
                </div>
                <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                  {rows.map((row) => (
                    <div key={row.label} className="min-w-0">
                      <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                        {localize(row.label)}
                      </dt>
                      <dd className="mt-0.5 break-words text-sm text-ink-soft">
                        {row.value || localize("Not provided")}
                      </dd>
                    </div>
                  ))}
                </dl>
                {section.stepIndex === 1 ? (
                  <dl className="mt-3 border-t border-line/70 pt-3">
                    <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize("Business description")}
                    </dt>
                    <dd className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                      {values.businessDescription || localize("Not provided")}
                    </dd>
                  </dl>
                ) : null}
                {section.stepIndex === 3 ? (
                  <dl className="mt-3 border-t border-line/70 pt-3">
                    <dt className="text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-muted">
                      {localize("Shop description")}
                    </dt>
                    <dd className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink-soft">
                      {values.shopDescription || localize("Not provided")}
                    </dd>
                  </dl>
                ) : null}
              </section>
            );
          })}
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            effectiveErrors.termsAccepted
              ? "border-danger/40 bg-danger/5"
              : "border-line bg-surface"
          }`}
        >
          <label
            htmlFor={fieldElementId("termsAccepted")}
            className="flex items-start gap-3"
          >
            <input
              id={fieldElementId("termsAccepted")}
              name="termsAccepted"
              type="checkbox"
              value="on"
              checked={values.termsAccepted === "on"}
              disabled={!configured}
              aria-invalid={effectiveErrors.termsAccepted ? true : undefined}
              aria-describedby={
                effectiveErrors.termsAccepted
                  ? "seller-termsAccepted-error"
                  : undefined
              }
              onChange={(event) =>
                updateValue("termsAccepted", event.target.checked ? "on" : "")
              }
              className="mt-0.5 size-4.5 shrink-0 rounded border-line text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-400"
            />
            <span className="text-sm leading-relaxed text-ink-soft">
              {localize(
                "I confirm this information is accurate and I accept Weitrade's seller terms and marketplace rules. I understand a marketplace administrator reviews every application and I cannot approve my own application.",
              )}
            </span>
          </label>
          {effectiveErrors.termsAccepted ? (
            <p
              id="seller-termsAccepted-error"
              role="alert"
              className="mt-2 text-xs font-medium text-danger"
            >
              {effectiveErrors.termsAccepted}
            </p>
          ) : null}
        </div>

        <Alert variant="info" title={localize("What happens next")}>
          {mode === "edit"
            ? localize(
                "Your updated application goes back into the review queue. A marketplace administrator checks every resubmission; you cannot approve your own application.",
              )
            : localize(
                "A marketplace administrator reviews your application before seller access is granted. Approval unlocks shop creation, which is also reviewed before a storefront goes live.",
              )}
        </Alert>

        <div className="flex flex-col-reverse gap-3 rounded-card bg-brand-50/60 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Button type="button" variant="ghost" onClick={goBack}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            {localize("Back")}
          </Button>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <IntentSubmitButton
              intent="draft"
              pendingText="Saving draft..."
              variant="secondary"
              disabled={!configured}
            >
              {localize("Save draft")}
            </IntentSubmitButton>
            <IntentSubmitButton
              intent={mode === "edit" ? "resubmit" : "submit"}
              pendingText={
                mode === "edit" ? "Resubmitting..." : "Submitting..."
              }
              variant="primary"
              disabled={!configured}
            >
              {mode === "edit"
                ? localize("Resubmit for review")
                : localize("Submit application for review")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </IntentSubmitButton>
          </div>
        </div>
      </div>

      {step < LAST_STEP ? (
        <div className="flex flex-col-reverse gap-3 rounded-card bg-brand-50/60 p-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <Button
            type="button"
            variant="ghost"
            onClick={goBack}
            disabled={step === 0}
          >
            <ArrowLeft aria-hidden="true" className="size-4" />
            {localize("Back")}
          </Button>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
            <IntentSubmitButton
              intent="draft"
              pendingText="Saving draft..."
              variant="secondary"
              disabled={!configured}
            >
              {localize("Save draft")}
            </IntentSubmitButton>
            <Button type="button" onClick={goNext} disabled={!configured}>
              {localize("Continue")}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      ) : null}
    </form>
  );
}
