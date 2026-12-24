"use client";

import {
  ArrowRight,
  Clock,
  ImageIcon,
  LoaderCircle,
  MapPin,
  Palette,
  Save,
  Send,
  Store,
} from "lucide-react";
import Image from "next/image";
import { useActionState, useEffect, useState, type CSSProperties } from "react";
import { useFormStatus } from "react-dom";

import { ShopAssetUpload } from "@/components/seller/shop-asset-upload";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { BRAND_PALETTE_LIST, getBrandPalette } from "@/config/shop-theme";
import { MARKETPLACE_CATEGORY_DEFS } from "@/config/marketplace";
import {
  initialShopFormState,
  type ShopFormState,
  type SlugCheckResult,
} from "@/lib/forms/state";
import {
  checkShopSlugAvailabilityAction,
  createShopAction,
  updateShopAction,
} from "@/lib/seller/shop-actions";
import { cn } from "@/lib/utils";
import {
  MAX_SHOP_DESCRIPTION,
  SHOP_CATEGORY_SLUGS,
  SHOP_SLUG_MAX,
  SHOP_SLUG_MIN,
  getShopSlugError,
  normalizeShopSlug,
  type ShopFieldName,
} from "@/lib/validation/shop";

export type ShopFormValues = Record<ShopFieldName, string>;

interface ShopFormProps {
  mode: "create" | "edit";
  shopId?: string;
  defaults: ShopFormValues;
  configured: boolean;
}

const CATEGORY_OPTIONS = SHOP_CATEGORY_SLUGS.map((slug) => ({
  slug,
  name:
    MARKETPLACE_CATEGORY_DEFS.find((category) => category.slug === slug)?.name ?? slug,
}));

const FIELD_STEP_FOCUS_ORDER: readonly ShopFieldName[] = [
  "name",
  "slug",
  "description",
  "category",
  "brandColor",
  "openingHours",
  "addressLine",
  "district",
  "city",
  "latitude",
  "longitude",
  "contactEmail",
  "contactPhone",
  "contactWhatsapp",
  "websiteUrl",
  "logoUrl",
  "coverImageUrl",
];

function fieldId(field: ShopFieldName) {
  return `shop-${field}`;
}

function ShopSubmitButton({
  intent,
  pendingText,
  children,
  variant,
  disabled,
}: {
  intent: "save" | "submit";
  pendingText: string;
  children: React.ReactNode;
  variant: "primary" | "secondary" | "accent";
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
          <SpinnerMark />
          {pendingText}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

function SpinnerMark() {
  return (
    <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
  );
}

/**
 * Storefront builder form used for both creating a shop and editing an existing
 * one. Saves always go through session-scoped server actions; moderation status
 * is never editable here.
 */
export function ShopForm({ mode, shopId, defaults, configured }: ShopFormProps) {
  const action = mode === "create" ? createShopAction : updateShopAction;
  const [state, formAction] = useActionState<ShopFormState, FormData>(
    action,
    initialShopFormState,
  );

  const initialBrand = defaults.brandColor in getBrandPaletteMap()
    ? defaults.brandColor
    : "forest";

  const [values, setValues] = useState<ShopFormValues>(() => ({
    ...defaults,
    brandColor: initialBrand,
  }));
  const [dirtyFields, setDirtyFields] = useState<Partial<Record<ShopFieldName, boolean>>>({});
  const [slugCheck, setSlugCheck] = useState<SlugCheckResult | null>(null);
  const [slugChecking, setSlugChecking] = useState(false);

  const palette = getBrandPalette(values.brandColor);
  const previewCategory = MARKETPLACE_CATEGORY_DEFS.find(
    (category) => category.slug === values.category,
  );
  const previewLocation =
    [values.district, values.city].filter(Boolean).join(", ") || "Rwanda";

  const themeVars = {
    "--shop-primary": palette.primary,
    "--shop-deep": palette.deep,
    "--shop-soft": palette.soft,
    "--shop-on-soft": palette.onSoft,
    "--shop-border": palette.border,
  } as CSSProperties;

  function setValue(field: ShopFieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setDirtyFields((current) => ({ ...current, [field]: true }));

    if (field === "slug") {
      setSlugCheck(null);
      setSlugChecking(false);
    }
  }

  function errorFor(field: ShopFieldName) {
    if (dirtyFields[field]) return undefined;
    return state.fieldErrors?.[field];
  }

  useEffect(() => {
    if (state.status !== "error" || !state.fieldErrors) return;

    const fieldErrors = state.fieldErrors;
    const firstField = FIELD_STEP_FOCUS_ORDER.find((field) => fieldErrors[field]);
    if (!firstField) return;

    const focusFrames: number[] = [];
    const frame = requestAnimationFrame(() => {
      setDirtyFields({});
      const focusFrame = requestAnimationFrame(() => {
        const element =
          firstField === "brandColor"
            ? document.getElementById(`shop-brand-${values.brandColor}`) ??
              document.getElementById("shop-brand-forest")
            : document.getElementById(fieldId(firstField));
        element?.focus();
        element?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
      focusFrames.push(focusFrame);
    });
    focusFrames.push(frame);

    return () => {
      for (const id of focusFrames) cancelAnimationFrame(id);
    };
    // Only react to a fresh server validation result.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  useEffect(() => {
    if (!configured) return;

    const slug = values.slug.trim();
    if (!slug || getShopSlugError(slug)) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (cancelled) return;
      setSlugChecking(true);
      setSlugCheck(null);
      try {
        const result = await checkShopSlugAvailabilityAction(slug, shopId ?? null);
        if (!cancelled) setSlugCheck(result);
      } catch {
        if (!cancelled) {
          setSlugCheck({
            status: "error",
            message: "We could not check availability right now.",
          });
        }
      } finally {
        if (!cancelled) setSlugChecking(false);
      }
    }, 550);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [values.slug, shopId, configured]);

  const slugErrorText = errorFor("slug");
  const localSlugError = values.slug ? getShopSlugError(values.slug) : null;

  let slugHint: React.ReactNode = `Lowercase letters, numbers and hyphens. ${
    values.slug.length
  }/${SHOP_SLUG_MAX} characters (minimum ${SHOP_SLUG_MIN}).`;

  if (slugChecking) {
    slugHint = "Checking availability…";
  } else if (slugCheck?.status === "available") {
    slugHint = (
      <span className="font-medium text-brand-700">
        Available — your shop will live at /shop/{values.slug}.
      </span>
    );
  } else if (slugCheck?.status === "taken") {
    slugHint = (
      <span className="font-medium text-danger-700">
        That shop address is already taken. Try another.
      </span>
    );
  } else if (slugCheck?.status === "error") {
    slugHint = slugCheck.message ?? "We could not check availability right now.";
  } else if (localSlugError && !slugErrorText) {
    slugHint = localSlugError;
  }

  const descriptionLength = values.description.trim().length;

  return (
    <form
      action={formAction}
      noValidate
      className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start xl:gap-8"
    >
      {mode === "edit" && shopId ? (
        <input type="hidden" name="shopId" value={shopId} />
      ) : null}
      <input type="hidden" name="country" value="RW" />
      <input type="hidden" name="logoUrl" value={values.logoUrl} />
      <input type="hidden" name="coverImageUrl" value={values.coverImageUrl} />

      <div className="min-w-0 space-y-6">
        {state.status === "error" && state.message ? (
          <Alert variant="error">{state.message}</Alert>
        ) : null}

        {state.status === "success" && state.message ? (
          <Alert variant="success">{state.message}</Alert>
        ) : null}

        {!configured ? (
          <Alert variant="warning" title="Shop editing is temporarily unavailable">
            Please try again shortly. Your saved storefront details are safe.
          </Alert>
        ) : null}

        {/* Basics */}
        <section className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Store aria-hidden="true" className="size-4.5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Shop basics
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                A name and unique address are enough to save a draft. You can add
                the rest before submitting for review.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field
              htmlFor={fieldId("name")}
              label="Shop name"
              error={errorFor("name")}
              hint="Shown to customers as the title of your storefront."
            >
              <Input
                id={fieldId("name")}
                name="name"
                type="text"
                value={values.name}
                disabled={!configured}
                autoComplete="organization"
                placeholder="e.g. Kigali Home & Living"
                onChange={(event) => setValue("name", event.target.value)}
                aria-invalid={errorFor("name") ? true : undefined}
                aria-describedby={errorFor("name") ? `${fieldId("name")}-error` : `${fieldId("name")}-hint`}
              />
            </Field>

            <Field
              htmlFor={fieldId("slug")}
              label="Shop address"
              error={slugErrorText}
              hint={slugHint}
            >
              <div className="flex items-stretch gap-2">
                <div className="flex min-w-0 flex-1 items-center rounded-xl border border-line-strong bg-surface pl-3.5 shadow-[inset_0_1px_2px_rgb(21_36_30_/_0.04)] focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10">
                  <span aria-hidden="true" className="shrink-0 text-sm text-muted">
                    /shop/
                  </span>
                  <Input
                    id={fieldId("slug")}
                    name="slug"
                    type="text"
                    value={values.slug}
                    disabled={!configured}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    maxLength={SHOP_SLUG_MAX + 12}
                    placeholder="kigali-home"
                    className="border-0 bg-transparent pl-1 shadow-none focus:ring-0 aria-[invalid=true]:border-0 aria-[invalid=true]:focus:ring-0"
                    onChange={(event) =>
                      setValue(
                        "slug",
                        event.target.value.toLowerCase().replace(/\s+/g, "-"),
                      )
                    }
                    aria-invalid={slugErrorText ? true : undefined}
                    aria-describedby={
                      slugErrorText ? `${fieldId("slug")}-error` : `${fieldId("slug")}-hint`
                    }
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  disabled={!configured || !values.name.trim()}
                  onClick={() => setValue("slug", normalizeShopSlug(values.name))}
                  className="shrink-0"
                >
                  Use name
                </Button>
              </div>
            </Field>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-[minmax(0,1fr)_15rem]">
            <Field
              htmlFor={fieldId("description")}
              label="Shop story"
              error={errorFor("description")}
              hint={`${descriptionLength}/${MAX_SHOP_DESCRIPTION.toLocaleString("en-US")} characters · at least 20 characters before submitting for review`}
            >
              <Textarea
                id={fieldId("description")}
                name="description"
                rows={5}
                value={values.description}
                disabled={!configured}
                placeholder="What do you sell, what makes your shop special and where do you operate?"
                onChange={(event) => setValue("description", event.target.value)}
                aria-invalid={errorFor("description") ? true : undefined}
                aria-describedby={
                  errorFor("description")
                    ? `${fieldId("description")}-error`
                    : `${fieldId("description")}-hint`
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("category")}
              label="Shop category"
              error={errorFor("category")}
              hint="Helps customers understand your shop at a glance."
            >
              <Select
                id={fieldId("category")}
                name="category"
                value={values.category}
                disabled={!configured}
                onChange={(event) => setValue("category", event.target.value)}
                aria-invalid={errorFor("category") ? true : undefined}
                aria-describedby={
                  errorFor("category")
                    ? `${fieldId("category")}-error`
                    : `${fieldId("category")}-hint`
                }
              >
                <option value="">Choose a category</option>
                {CATEGORY_OPTIONS.map((option) => (
                  <option key={option.slug} value={option.slug}>
                    {option.name}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </section>

        {/* Brand */}
        <section className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <Palette aria-hidden="true" className="size-4.5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Brand & storefront look
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Pick a colour from the approved Weitrade palette and upload your own
                logo and cover image. Custom colours and external image links are not
                accepted.
              </p>
            </div>
          </div>

          <fieldset className="mt-6">
            <legend className="text-[0.8125rem] font-semibold text-ink-soft">
              Brand colour
            </legend>
            {errorFor("brandColor") ? (
              <p role="alert" className="mt-1.5 text-xs font-medium text-danger-700">
                {errorFor("brandColor")}
              </p>
            ) : null}
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {BRAND_PALETTE_LIST.map((item) => {
                const id = `shop-brand-${item.id}`;
                const selected = values.brandColor === item.id;
                return (
                  <label
                    key={item.id}
                    htmlFor={id}
                    title={item.hint}
                    className={cn(
                      "flex cursor-pointer items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition-colors focus-within:ring-2 focus-within:ring-accent-400 focus-within:ring-offset-2",
                      selected
                        ? "border-brand-500 bg-brand-50"
                        : "border-line bg-surface hover:border-line-strong",
                    )}
                  >
                    <input
                      id={id}
                      type="radio"
                      name="brandColor"
                      value={item.id}
                      checked={selected}
                      disabled={!configured}
                      onChange={() => setValue("brandColor", item.id)}
                      className="sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full ring-2 ring-offset-2",
                        selected ? "ring-brand-500" : "ring-transparent",
                      )}
                      style={{ backgroundColor: item.primary }}
                    >
                      {selected ? (
                        <span className="size-2 rounded-full bg-white" />
                      ) : null}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold text-ink">
                        {item.label}
                      </span>
                      <span className="block truncate text-[0.625rem] text-muted">
                        {item.id === "forest" ? "Signature" : item.id}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <ShopAssetUpload
                kind="logo"
                inputId="shop-logo-upload"
                label="Shop logo"
                description="Square logo shown on your storefront and cards."
                value={values.logoUrl || null}
                disabled={!configured}
                onChange={(url) => setValue("logoUrl", url ?? "")}
              />
              {errorFor("logoUrl") ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-danger-700">
                  {errorFor("logoUrl")}
                </p>
              ) : null}
            </div>
            <div>
              <ShopAssetUpload
                kind="cover"
                inputId="shop-cover-upload"
                label="Cover image"
                description="Wide banner across the top of your storefront."
                value={values.coverImageUrl || null}
                disabled={!configured}
                onChange={(url) => setValue("coverImageUrl", url ?? "")}
              />
              {errorFor("coverImageUrl") ? (
                <p role="alert" className="mt-1.5 text-xs font-medium text-danger-700">
                  {errorFor("coverImageUrl")}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        {/* Location, hours, contact */}
        <section className="rounded-card border border-line bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-100">
              <MapPin aria-hidden="true" className="size-4.5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-ink">
                Location, hours & contact
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                Customers see what you add here on your public storefront. These
                details stay private until the shop is approved and live.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <Field
              htmlFor={fieldId("addressLine")}
              label="Street or area address"
              optional
              error={errorFor("addressLine")}
            >
              <Input
                id={fieldId("addressLine")}
                name="addressLine"
                type="text"
                value={values.addressLine}
                disabled={!configured}
                autoComplete="street-address"
                placeholder="e.g. KG 11 Ave, Remera"
                onChange={(event) => setValue("addressLine", event.target.value)}
                aria-invalid={errorFor("addressLine") ? true : undefined}
                aria-describedby={errorFor("addressLine") ? `${fieldId("addressLine")}-error` : undefined}
              />
            </Field>

            <Field
              htmlFor={fieldId("openingHours")}
              label="Opening hours"
              optional
              error={errorFor("openingHours")}
              hint="Keep it short, e.g. Mon–Sat, 8:00–18:00."
            >
              <Input
                id={fieldId("openingHours")}
                name="openingHours"
                type="text"
                value={values.openingHours}
                disabled={!configured}
                placeholder="Mon–Sat, 8:00–18:00"
                maxLength={200}
                onChange={(event) => setValue("openingHours", event.target.value)}
                aria-invalid={errorFor("openingHours") ? true : undefined}
                aria-describedby={
                  errorFor("openingHours")
                    ? `${fieldId("openingHours")}-error`
                    : `${fieldId("openingHours")}-hint`
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("district")}
              label="District"
              optional
              error={errorFor("district")}
            >
              <Input
                id={fieldId("district")}
                name="district"
                type="text"
                value={values.district}
                disabled={!configured}
                placeholder="e.g. Gasabo"
                onChange={(event) => setValue("district", event.target.value)}
                aria-invalid={errorFor("district") ? true : undefined}
                aria-describedby={errorFor("district") ? `${fieldId("district")}-error` : undefined}
              />
            </Field>

            <Field
              htmlFor={fieldId("city")}
              label="City or town"
              optional
              error={errorFor("city")}
            >
              <Input
                id={fieldId("city")}
                name="city"
                type="text"
                value={values.city}
                disabled={!configured}
                placeholder="e.g. Kigali"
                onChange={(event) => setValue("city", event.target.value)}
                aria-invalid={errorFor("city") ? true : undefined}
                aria-describedby={errorFor("city") ? `${fieldId("city")}-error` : undefined}
              />
            </Field>

            <Field
              htmlFor="shop-country"
              label="Country"
              hint="Shop locations currently support Rwanda only."
            >
              <Input
                id="shop-country"
                type="text"
                value="Rwanda (RW)"
                readOnly
                disabled
                aria-describedby="shop-country-hint"
              />
            </Field>

            <div className="hidden sm:block" aria-hidden="true" />

            <Field
              htmlFor={fieldId("latitude")}
              label="Latitude"
              optional
              error={errorFor("latitude")}
              hint="Optional map pin, e.g. -1.9441. Add longitude too."
            >
              <Input
                id={fieldId("latitude")}
                name="latitude"
                type="text"
                inputMode="decimal"
                value={values.latitude}
                disabled={!configured}
                placeholder="-1.9441"
                onChange={(event) => setValue("latitude", event.target.value)}
                aria-invalid={errorFor("latitude") ? true : undefined}
                aria-describedby={
                  errorFor("latitude")
                    ? `${fieldId("latitude")}-error`
                    : `${fieldId("latitude")}-hint`
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("longitude")}
              label="Longitude"
              optional
              error={errorFor("longitude")}
              hint="Add both coordinates or leave both blank."
            >
              <Input
                id={fieldId("longitude")}
                name="longitude"
                type="text"
                inputMode="decimal"
                value={values.longitude}
                disabled={!configured}
                placeholder="30.0619"
                onChange={(event) => setValue("longitude", event.target.value)}
                aria-invalid={errorFor("longitude") ? true : undefined}
                aria-describedby={
                  errorFor("longitude")
                    ? `${fieldId("longitude")}-error`
                    : `${fieldId("longitude")}-hint`
                }
              />
            </Field>
          </div>

          <div className="mt-5 grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
            <Field
              htmlFor={fieldId("contactEmail")}
              label="Public contact email"
              optional
              error={errorFor("contactEmail")}
              hint="Add an email or phone so customers can reach the shop."
            >
              <Input
                id={fieldId("contactEmail")}
                name="contactEmail"
                type="email"
                inputMode="email"
                value={values.contactEmail}
                disabled={!configured}
                placeholder="hello@yourshop.rw"
                onChange={(event) => setValue("contactEmail", event.target.value)}
                aria-invalid={errorFor("contactEmail") ? true : undefined}
                aria-describedby={
                  errorFor("contactEmail")
                    ? `${fieldId("contactEmail")}-error`
                    : `${fieldId("contactEmail")}-hint`
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("contactPhone")}
              label="Public phone number"
              optional
              error={errorFor("contactPhone")}
            >
              <Input
                id={fieldId("contactPhone")}
                name="contactPhone"
                type="tel"
                inputMode="tel"
                value={values.contactPhone}
                disabled={!configured}
                placeholder="+250 7XX XXX XXX"
                onChange={(event) => setValue("contactPhone", event.target.value)}
                aria-invalid={errorFor("contactPhone") ? true : undefined}
                aria-describedby={
                  errorFor("contactPhone") ? `${fieldId("contactPhone")}-error` : undefined
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("contactWhatsapp")}
              label="WhatsApp number"
              optional
              error={errorFor("contactWhatsapp")}
            >
              <Input
                id={fieldId("contactWhatsapp")}
                name="contactWhatsapp"
                type="tel"
                inputMode="tel"
                value={values.contactWhatsapp}
                disabled={!configured}
                placeholder="+250 7XX XXX XXX"
                onChange={(event) => setValue("contactWhatsapp", event.target.value)}
                aria-invalid={errorFor("contactWhatsapp") ? true : undefined}
                aria-describedby={
                  errorFor("contactWhatsapp")
                    ? `${fieldId("contactWhatsapp")}-error`
                    : undefined
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("websiteUrl")}
              label="Shop website"
              optional
              error={errorFor("websiteUrl")}
              hint="Must start with https://"
            >
              <Input
                id={fieldId("websiteUrl")}
                name="websiteUrl"
                type="url"
                inputMode="url"
                value={values.websiteUrl}
                disabled={!configured}
                placeholder="https://yourshop.rw"
                onChange={(event) => setValue("websiteUrl", event.target.value)}
                aria-invalid={errorFor("websiteUrl") ? true : undefined}
                aria-describedby={
                  errorFor("websiteUrl")
                    ? `${fieldId("websiteUrl")}-error`
                    : `${fieldId("websiteUrl")}-hint`
                }
              />
            </Field>
          </div>
        </section>

        <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-5 shadow-soft sm:p-6">
          <div className="flex items-start gap-2.5 text-xs leading-relaxed text-muted">
            <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-accent-600" />
            <p>
              Saving a draft keeps your shop private. Submitting for review requires a
              shop story, category, address, district, city and at least one contact
              method. A marketplace administrator reviews every submission and can
              approve, request changes or reject it with a reason.
            </p>
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted">
              {mode === "create"
                ? "You will be taken to the shop editor after saving."
                : "Status and review notes are never changed by this form."}
            </p>
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <ShopSubmitButton
                intent="save"
                pendingText="Saving…"
                variant="secondary"
                disabled={!configured}
              >
                <Save aria-hidden="true" className="size-4" />
                {mode === "create" ? "Save as draft" : "Save changes"}
              </ShopSubmitButton>
              <ShopSubmitButton
                intent="submit"
                pendingText="Submitting…"
                variant="primary"
                disabled={!configured}
              >
                <Send aria-hidden="true" className="size-4" />
                Submit for review
              </ShopSubmitButton>
            </div>
          </div>
        </div>
      </div>

      {/* Live preview */}
      <aside className="min-w-0 lg:sticky lg:top-6" style={themeVars}>
        <div className="overflow-hidden rounded-card border border-line bg-surface shadow-soft">
          <div className="flex items-center justify-between gap-3 border-b border-line bg-surface-muted/60 px-4 py-3">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-muted">
              Live storefront preview
            </p>
            <Badge variant="outline">Private</Badge>
          </div>

          <div
            className="relative h-28 overflow-hidden"
            style={{ backgroundColor: palette.soft }}
          >
            {values.coverImageUrl ? (
              <Image
                src={values.coverImageUrl}
                alt=""
                fill
                unoptimized
                sizes="320px"
                className="object-cover"
              />
            ) : (
              <>
                <div aria-hidden="true" className="dot-grid absolute inset-0 opacity-40" />
                <div
                  aria-hidden="true"
                  className="absolute -right-8 -top-10 size-32 rounded-full border"
                  style={{ borderColor: palette.border }}
                />
                <div
                  className="absolute inset-0 flex items-center justify-center"
                  style={{ color: palette.primary }}
                >
                  <ImageIcon aria-hidden="true" className="size-7 opacity-50" />
                </div>
              </>
            )}
          </div>

          <div className="px-4 pb-4">
            <div className="-mt-6 flex items-end gap-3">
              {values.logoUrl ? (
                <Image
                  src={values.logoUrl}
                  alt=""
                  width={56}
                  height={56}
                  unoptimized
                  className="size-14 rounded-2xl border-4 border-canvas bg-surface object-cover shadow-soft"
                />
              ) : (
                <span
                  className="flex size-14 shrink-0 items-center justify-center rounded-2xl border-4 border-canvas font-display text-base font-extrabold text-white shadow-soft"
                  style={{ backgroundColor: palette.primary }}
                >
                  {(values.name.trim() || "S").slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="min-w-0 pb-0.5">
                <p className="truncate font-display text-base font-bold tracking-[-0.02em] text-ink">
                  {values.name.trim() || "Your shop name"}
                </p>
                <p className="truncate text-[0.6875rem] text-muted">
                  /shop/{values.slug.trim() || "your-shop"}
                </p>
              </div>
            </div>

            <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
              {values.category ? (
                <span
                  className="inline-flex items-center rounded-full border px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.06em]"
                  style={{
                    borderColor: palette.border,
                    backgroundColor: palette.soft,
                    color: palette.onSoft,
                  }}
                >
                  {previewCategory?.name ?? values.category}
                </span>
              ) : null}
              {values.openingHours ? (
                <span className="inline-flex items-center gap-1 text-[0.625rem] text-muted">
                  <Clock aria-hidden="true" className="size-3" />
                  {values.openingHours}
                </span>
              ) : null}
            </div>

            <p className="mt-2.5 flex items-center gap-1.5 text-xs text-muted">
              <MapPin
                aria-hidden="true"
                className="size-3.5 shrink-0"
                style={{ color: palette.primary }}
              />
              <span className="truncate">{previewLocation}</span>
            </p>

            <p className="mt-2.5 line-clamp-3 text-xs leading-relaxed text-ink-soft">
              {values.description.trim() ||
                "Your shop story will appear here once you add it."}
            </p>

            <span
              className="mt-4 inline-flex h-8 items-center justify-center rounded-full px-4 text-xs font-semibold text-white"
              style={{ backgroundColor: palette.primary }}
            >
              Visit shop
              <ArrowRight aria-hidden="true" className="ml-1.5 size-3.5" />
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted">
          This preview updates as you type and uses only the details you enter.
          Customers see your storefront at /shop/{values.slug.trim() || "your-shop"}{" "}
          after review and activation.
        </p>
      </aside>
    </form>
  );
}

function getBrandPaletteMap() {
  return {
    forest: true,
    terracotta: true,
    gold: true,
    ocean: true,
    plum: true,
    rose: true,
    sage: true,
    ink: true,
  } as const;
}
