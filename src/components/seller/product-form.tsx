"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { major, minor, money } from "@/lib/markets";
import {
  Check,
  CircleAlert,
  ImagePlus,
  LoaderCircle,
  Package,
  Save,
  Store,
  Trash2,
  Upload,
} from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useActionState,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useFormStatus } from "react-dom";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { MARKETPLACE_CATEGORY_DEFS } from "@/config/marketplace";
import {
  initialProductFormState,
  type ProductFormState,
} from "@/lib/forms/state";
import { MAX_PRODUCT_IMAGES } from "@/lib/products/limits";
import {
  createProductAction,
  updateProductAction,
  uploadProductImageAction,
} from "@/lib/seller/product-actions";
import { cn } from "@/lib/utils";
import { MAX_SHOP_IMAGE_BYTES } from "@/lib/validation/image";
import {
  PRODUCT_DESCRIPTION_MAX,
  PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH,
  PRODUCT_NAME_MAX,
  PRODUCT_PRICE_RWF_MAX,
  PRODUCT_SKU_MAX,
  PRODUCT_STOCK_MAX,
  type ProductFieldName,
} from "@/lib/validation/product";
import type { ProductStatus } from "@/types/domain";

export type ProductFormValues = Record<ProductFieldName, string> & {
  shopId: string;
};

export interface ProductFormShop {
  currency: string;
  id: string;
  name: string;
  slug: string;
}

interface ProductFormProps {
  mode: "create" | "edit";
  productId?: string;
  shops: ProductFormShop[];
  shopName?: string;
  defaults: ProductFormValues;
  configured: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  imageCount?: number;
  initialStatus?: ProductStatus;
}

interface PendingImage {
  id: string;
  file: File;
  url: string;
}

const CATEGORY_OPTIONS = MARKETPLACE_CATEGORY_DEFS.map((category) => ({
  slug: category.slug,
  name: category.name,
}));

const ACCEPTED_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

const FIELD_FOCUS_ORDER: readonly ProductFieldName[] = [
  "name",
  "category",
  "description",
  "priceRwf",
  "sku",
  "stockQuantity",
];

function fieldId(field: ProductFieldName) {
  return `product-${field}`;
}

function ProductSubmitButton({
  disabled,
  children,
}: {
  disabled?: boolean;
  children: React.ReactNode;
}) {
  const localize = translator(useLocale());

  const { pending } = useFormStatus();
  const isDisabled = pending || disabled;

  return (
    <Button
      type="submit"
      size="lg"
      disabled={isDisabled}
      aria-disabled={isDisabled}
    >
      {pending ? (
        <>
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          {localize("Saving…")}
        </>
      ) : (
        children
      )}
    </Button>
  );
}

/**
 * Seller product form used for creating a draft and editing an existing
 * product. Status, shop ownership, suspension and moderation fields are never
 * editable here. In create mode selected images upload to the new draft before
 * redirecting to its edit page.
 */
export function ProductForm({
  mode,
  productId,
  shops,
  shopName,
  defaults,
  configured,
  readOnly = false,
  disabled = false,
  imageCount = 0,
  initialStatus,
}: ProductFormProps) {
  const localize = translator(useLocale());

  const router = useRouter();
  const action = mode === "create" ? createProductAction : updateProductAction;
  const [state, formAction] = useActionState<ProductFormState, FormData>(
    action,
    initialProductFormState,
  );

  const [values, setValues] = useState<ProductFormValues>(defaults);
  const [dirtyFields, setDirtyFields] = useState<
    Partial<Record<ProductFieldName, boolean>>
  >({});
  const [pendingFiles, setPendingFiles] = useState<PendingImage[]>([]);
  const [imageError, setImageError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const handledProductRef = useRef<string | null>(null);
  const pendingRef = useRef(pendingFiles);

  useEffect(() => {
    pendingRef.current = pendingFiles;
  }, [pendingFiles]);

  useEffect(() => {
    return () => {
      pendingRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    };
  }, []);

  useEffect(() => {
    if (state.status !== "error" || !state.fieldErrors) return;

    const fieldErrors = state.fieldErrors;
    const firstField = FIELD_FOCUS_ORDER.find((field) => fieldErrors[field]);
    if (!firstField) return;

    const frames: number[] = [];
    frames.push(
      requestAnimationFrame(() => {
        setDirtyFields({});
        frames.push(
          requestAnimationFrame(() => {
            const element = document.getElementById(fieldId(firstField));
            element?.focus();
            element?.scrollIntoView({ block: "center", behavior: "smooth" });
          }),
        );
      }),
    );

    return () => {
      for (const id of frames) cancelAnimationFrame(id);
    };
  }, [state]);

  useEffect(() => {
    if (mode !== "create") return;
    if (state.status !== "success" || !state.productId) return;

    const createdId = state.productId;
    if (handledProductRef.current === createdId) return;
    handledProductRef.current = createdId;

    let cancelled = false;

    async function uploadPendingImages() {
      setUploading(true);
      setImageError(null);

      let failed = 0;
      const files = pendingRef.current;

      for (const item of files) {
        const formData = new FormData();
        formData.set("productId", createdId);
        formData.set("file", item.file);

        try {
          const result = await uploadProductImageAction(formData);
          if (!result.ok) failed += 1;
        } catch {
          failed += 1;
        }
      }

      if (cancelled) return;

      setUploading(false);
      router.push(
        `/seller/products/${createdId}/edit?notice=${
          failed > 0 ? "upload_partial" : "created"
        }`,
      );
      router.refresh();
    }

    void uploadPendingImages();

    return () => {
      cancelled = true;
    };
  }, [state, mode, router]);

  useEffect(() => {
    if (mode === "edit" && state.status === "success") {
      router.refresh();
    }
  }, [state, mode, router]);

  const isReadOnly = readOnly || disabled;
  const fieldsDisabled = !configured || isReadOnly || uploading;
  const totalImages = mode === "create" ? pendingFiles.length : imageCount;
  const availabilityInStock =
    /^\d+$/.test(values.stockQuantity.trim()) &&
    Number(values.stockQuantity) > 0;
  const availabilityText = availabilityInStock ? "In stock" : "Out of stock";

  function setValue(field: ProductFieldName, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setDirtyFields((current) => ({ ...current, [field]: true }));
  }

  function errorFor(field: ProductFieldName) {
    if (dirtyFields[field]) return undefined;
    return state.fieldErrors?.[field];
  }

  function handleImageSelect(event: ChangeEvent<HTMLInputElement>) {
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (selected.length === 0) return;

    setImageError(null);
    const next = [...pendingFiles];

    for (const file of selected) {
      if (next.length >= MAX_PRODUCT_IMAGES) {
        setImageError(
          `You can add up to ${MAX_PRODUCT_IMAGES} images per product.`,
        );
        break;
      }
      if (!ACCEPTED_IMAGE_TYPES.has(file.type)) {
        setImageError("Upload PNG, JPG or WebP images only.");
        continue;
      }
      if (file.size <= 0) {
        setImageError("One selected file is empty. Choose a real image.");
        continue;
      }
      if (file.size > MAX_SHOP_IMAGE_BYTES) {
        setImageError("Images must be 2.5 MB or smaller.");
        continue;
      }
      next.push({
        id: crypto.randomUUID(),
        file,
        url: URL.createObjectURL(file),
      });
    }

    setPendingFiles(next);
  }

  function removePendingImage(id: string) {
    setPendingFiles((current) => {
      const target = current.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return current.filter((item) => item.id !== id);
    });
    setImageError(null);
  }

  const descriptionLength = values.description.trim().length;
  const nameOk = values.name.trim().length >= 2;
  const descriptionOk =
    descriptionLength >= PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH;
  const currency =
    shops.find((shop) => shop.id === values.shopId)?.currency ??
    shops[0]?.currency ??
    "RWF";
  const price = minor(values.priceRwf, currency);
  const priceOk = price !== null && price > 0;
  const imagesOk = totalImages > 0;
  const previewPrice =
    price === null ? currency + " —" : money(price, currency);
  const previewCategory =
    CATEGORY_OPTIONS.find((category) => category.slug === values.category)
      ?.name ?? "Not selected";

  return (
    <form
      action={formAction}
      noValidate
      aria-busy={uploading || undefined}
      className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_19rem] xl:items-start"
    >
      {mode === "edit" && productId ? (
        <input type="hidden" name="productId" value={productId} />
      ) : null}

      <div className="min-w-0 space-y-6">
        {state.status === "error" && state.message ? (
          <Alert variant="error">{localize(state.message)}</Alert>
        ) : null}

        {state.status === "success" && state.message ? (
          <Alert variant="success">{localize(state.message)}</Alert>
        ) : null}

        {uploading ? (
          <Alert variant="info" title={localize("Uploading product images")}>
            {localize(
              "Your product draft is saved. We are uploading the selected images now and will open the product editor when this finishes.",
            )}
          </Alert>
        ) : null}

        {!configured ? (
          <Alert
            variant="warning"
            title={localize("Product editing is temporarily unavailable")}
          >
            {localize(
              "Please try again shortly. Your saved product details are safe.",
            )}
          </Alert>
        ) : null}

        {/* Product details */}
        <section className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-soft sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-card bg-brand-950 text-gold-300">
              <Package aria-hidden="true" className="size-4.5" />
            </span>
            <div>
              <p className="market-label mb-1">{localize("Section 01")}</p>
              <h2 className="font-display text-xl font-bold tracking-tight text-brand-950">
                {localize("Product details")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {localize(
                  "Give customers clear details. You can save a draft with missing information, then complete it before publishing.",
                )}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
            <Field
              htmlFor={fieldId("name")}
              label={localize("Product name")}
              error={localize(errorFor("name"))}
              hint={localize.format(
                "2–{0} characters. Shown on product listings.",
                [PRODUCT_NAME_MAX],
              )}
            >
              <Input
                id={fieldId("name")}
                name="name"
                type="text"
                value={values.name}
                disabled={fieldsDisabled}
                maxLength={PRODUCT_NAME_MAX}
                autoComplete="off"
                placeholder={localize("e.g. Solar Reading Lamp")}
                onChange={(event) => setValue("name", event.target.value)}
                aria-invalid={errorFor("name") ? true : undefined}
                aria-describedby={
                  errorFor("name")
                    ? `${fieldId("name")}-error`
                    : `${fieldId("name")}-hint`
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("category")}
              label={localize("Category")}
              error={localize(errorFor("category"))}
              hint={localize(
                "Choose the approved marketplace category that fits best.",
              )}
            >
              <Select
                id={fieldId("category")}
                name="category"
                value={values.category}
                disabled={fieldsDisabled}
                onChange={(event) => setValue("category", event.target.value)}
                aria-invalid={errorFor("category") ? true : undefined}
                aria-describedby={
                  errorFor("category")
                    ? `${fieldId("category")}-error`
                    : `${fieldId("category")}-hint`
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

          <div className="mt-5">
            <Field
              htmlFor={fieldId("description")}
              label={localize("Description")}
              error={localize(errorFor("description"))}
              hint={localize.format(
                "{0}/{1} characters · at least {2} characters before publishing",
                [
                  descriptionLength,
                  PRODUCT_DESCRIPTION_MAX.toLocaleString("en-US"),
                  PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH,
                ],
              )}
            >
              <Textarea
                id={fieldId("description")}
                name="description"
                rows={5}
                value={values.description}
                disabled={fieldsDisabled}
                maxLength={PRODUCT_DESCRIPTION_MAX}
                placeholder={localize(
                  "Describe what the product is, what it includes and what customers should know.",
                )}
                onChange={(event) =>
                  setValue("description", event.target.value)
                }
                aria-invalid={errorFor("description") ? true : undefined}
                aria-describedby={
                  errorFor("description")
                    ? `${fieldId("description")}-error`
                    : `${fieldId("description")}-hint`
                }
              />
            </Field>
          </div>
        </section>

        {/* Pricing & stock */}
        <section className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-soft sm:p-6">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-card bg-brand-950 text-gold-300">
              <Store aria-hidden="true" className="size-4.5" />
            </span>
            <div>
              <p className="market-label mb-1">{localize("Section 02")}</p>
              <h2 className="font-display text-xl font-bold tracking-tight text-brand-950">
                {localize("Price, SKU & stock")}
              </h2>
              <p className="mt-1 text-sm leading-relaxed text-muted">
                {localize(
                  "Prices use the selected shop’s currency. A published product needs a price above zero. Duplicate SKUs are blocked within the same shop.",
                )}
              </p>
            </div>
          </div>

          <div className="mt-5 grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
            <Field
              htmlFor={fieldId("priceRwf")}
              label={"Price in " + currency}
              error={localize(errorFor("priceRwf"))}
              hint={
                "Maximum " +
                major(PRODUCT_PRICE_RWF_MAX, currency) +
                " " +
                currency
              }
            >
              <div className="flex items-center overflow-hidden rounded-xl border border-line-strong bg-surface pl-3.5 shadow-[inset_0_1px_2px_rgb(21_36_30_/_0.04)] focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10 aria-[invalid=true]:border-danger-500">
                <span
                  aria-hidden="true"
                  className="shrink-0 text-sm text-muted"
                >
                  {currency}
                </span>
                <Input
                  id={fieldId("priceRwf")}
                  name="priceRwf"
                  type="text"
                  inputMode="decimal"
                  value={values.priceRwf}
                  disabled={fieldsDisabled}
                  autoComplete="off"
                  placeholder={major(15000, currency)}
                  className="border-0 bg-transparent pl-2 shadow-none focus:ring-0 aria-[invalid=true]:border-0 aria-[invalid=true]:focus:ring-0"
                  onChange={(event) => setValue("priceRwf", event.target.value)}
                  aria-invalid={errorFor("priceRwf") ? true : undefined}
                  aria-describedby={
                    errorFor("priceRwf")
                      ? `${fieldId("priceRwf")}-error`
                      : `${fieldId("priceRwf")}-hint`
                  }
                />
              </div>
            </Field>

            <Field
              htmlFor={fieldId("sku")}
              label={localize("SKU")}
              optional
              error={localize(errorFor("sku"))}
              hint={localize.format(
                "Unique within the shop. Letters, numbers, dots, dashes and underscores, up to {0} characters.",
                [PRODUCT_SKU_MAX],
              )}
            >
              <Input
                id={fieldId("sku")}
                name="sku"
                type="text"
                value={values.sku}
                disabled={fieldsDisabled}
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                maxLength={PRODUCT_SKU_MAX}
                placeholder={localize("e.g. LAMP-001")}
                onChange={(event) => setValue("sku", event.target.value)}
                aria-invalid={errorFor("sku") ? true : undefined}
                aria-describedby={
                  errorFor("sku")
                    ? `${fieldId("sku")}-error`
                    : `${fieldId("sku")}-hint`
                }
              />
            </Field>

            <Field
              htmlFor={fieldId("stockQuantity")}
              label={localize("Stock quantity")}
              error={localize(errorFor("stockQuantity"))}
              hint={localize.format("Whole number from 0 to {0}.", [
                PRODUCT_STOCK_MAX.toLocaleString("en-US"),
              ])}
            >
              <Input
                id={fieldId("stockQuantity")}
                name="stockQuantity"
                type="text"
                inputMode="numeric"
                value={values.stockQuantity}
                disabled={fieldsDisabled}
                autoComplete="off"
                placeholder="0"
                onChange={(event) =>
                  setValue("stockQuantity", event.target.value)
                }
                aria-invalid={errorFor("stockQuantity") ? true : undefined}
                aria-describedby={
                  errorFor("stockQuantity")
                    ? `${fieldId("stockQuantity")}-error`
                    : `${fieldId("stockQuantity")}-hint`
                }
              />
            </Field>

            <div className="space-y-1.5">
              <span className="text-[0.8125rem] font-semibold text-ink-soft">
                {localize("Availability")}
              </span>
              <div className="flex h-11 items-center justify-between gap-3 rounded-xl border border-line bg-surface-muted/50 px-3.5">
                <span className="text-sm text-ink-soft">
                  {availabilityText}
                </span>
                <Badge variant={availabilityInStock ? "success" : "neutral"}>
                  {availabilityInStock
                    ? localize("Available")
                    : localize("Not in stock")}
                </Badge>
              </div>
              <p className="text-xs leading-relaxed text-muted">
                {localize(
                  "Availability follows stock quantity. Out-of-stock products can still stay published for customers to see.",
                )}
              </p>
            </div>
          </div>
        </section>

        {/* Product images in create mode */}
        {mode === "create" ? (
          <section className="min-w-0 rounded-panel border border-line bg-white p-4 shadow-soft sm:p-6">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-card bg-brand-950 text-gold-300">
                <ImagePlus aria-hidden="true" className="size-4.5" />
              </span>
              <div>
                <p className="market-label mb-1">{localize("Section 03")}</p>
                <h2 className="font-display text-xl font-bold tracking-tight text-brand-950">
                  {localize("Product images")}
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-muted">
                  {localize("Add up to")} {MAX_PRODUCT_IMAGES}{" "}
                  {localize(
                    "photos. PNG, JPG or WebP, up to 2.5 MB each. Images upload to private storage after the draft is created.",
                  )}
                </p>
              </div>
            </div>

            <div className="mt-6">
              <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-line-strong bg-surface-muted/40 p-4 sm:flex-row sm:items-center">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-brand-700 ring-1 ring-inset ring-line">
                  <Upload aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-ink">
                    {localize("Add photos of your product")}
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {pendingFiles.length}/{MAX_PRODUCT_IMAGES}{" "}
                    {localize(
                      "selected · the first image becomes the main photo",
                    )}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={
                    fieldsDisabled || pendingFiles.length >= MAX_PRODUCT_IMAGES
                  }
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImagePlus aria-hidden="true" className="size-3.5" />
                  {localize("Add images")}
                </Button>
                <input
                  ref={fileInputRef}
                  type="file"
                  aria-label={localize("Select product photos")}
                  accept="image/png,image/jpeg,image/webp"
                  multiple
                  className="sr-only"
                  disabled={
                    fieldsDisabled || pendingFiles.length >= MAX_PRODUCT_IMAGES
                  }
                  onChange={handleImageSelect}
                />
              </div>

              {imageError ? (
                <Alert variant="error" className="mt-3 py-2.5 text-xs">
                  {localize(imageError)}
                </Alert>
              ) : null}

              {pendingFiles.length > 0 ? (
                <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {pendingFiles.map((item, index) => (
                    <li
                      key={item.id}
                      className="overflow-hidden rounded-2xl border border-line bg-surface"
                    >
                      <div className="relative aspect-square bg-surface-muted">
                        <Image
                          src={item.url}
                          alt=""
                          fill
                          unoptimized
                          sizes="160px"
                          className="object-cover"
                        />
                        {index === 0 ? (
                          <span className="absolute left-2 top-2 rounded-full bg-brand-900/90 px-2 py-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-white">
                            {localize("Main")}
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between gap-2 p-2">
                        <span className="min-w-0 truncate text-xs text-muted">
                          {item.file.name}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-8 shrink-0 px-2"
                          disabled={uploading}
                          aria-label={localize.format("Remove {0}", [
                            item.file.name,
                          ])}
                          onClick={() => removePendingImage(item.id)}
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>
        ) : null}

        {/* Actions */}
        {!isReadOnly ? (
          <div className="flex flex-col gap-3 rounded-card border border-line bg-surface p-5 shadow-soft sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <p className="text-xs leading-relaxed text-muted">
              {mode === "create"
                ? localize(
                    "New products are saved as drafts and stay private until you publish them.",
                  )
                : localize(
                    "Saving changes never changes the product status. Use the publish or archive controls above.",
                  )}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <ProductSubmitButton disabled={!configured || uploading}>
                <Save aria-hidden="true" className="size-4" />
                {mode === "create"
                  ? pendingFiles.length > 0
                    ? localize("Save draft & upload images")
                    : localize("Save draft")
                  : localize("Save changes")}
              </ProductSubmitButton>
            </div>
          </div>
        ) : null}
      </div>

      {/* Sidebar summary */}
      <aside className="space-y-5 xl:sticky xl:top-24">
        <section className="rounded-card border border-line bg-surface p-5 shadow-soft">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
              {localize("Product preview")}
            </p>
            {mode === "edit" && initialStatus ? (
              <span className="text-xs font-medium text-muted">
                {localize("Status shown above")}
              </span>
            ) : (
              <Badge variant="neutral">{localize("Draft")}</Badge>
            )}
          </div>

          <div className="mt-4 overflow-hidden rounded-2xl border border-line bg-surface-muted/40">
            <div className="flex aspect-[4/3] items-center justify-center bg-surface-muted">
              <Package aria-hidden="true" className="size-8 text-muted/60" />
            </div>
            <div className="space-y-2 p-3.5">
              <p className="line-clamp-2 break-words font-display text-base font-bold tracking-[-0.02em] text-ink">
                {values.name.trim() || localize("Product name")}
              </p>
              <p className="text-xs text-muted">{previewCategory}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-ink">
                  {previewPrice}
                </span>
                <Badge variant={availabilityInStock ? "success" : "neutral"}>
                  {availabilityInStock
                    ? localize("In stock")
                    : localize("Out of stock")}
                </Badge>
              </div>
              <p className="text-[0.6875rem] text-muted">
                {shopName ||
                  shops.find((shop) => shop.id === values.shopId)?.name ||
                  localize("Choose a shop")}
              </p>
            </div>
          </div>

          {mode === "create" && shops.length > 0 ? (
            <div className="mt-4">
              <Field
                htmlFor="product-shopId"
                label={localize("Shop")}
                hint={localize("Only shops you can manage are listed.")}
              >
                <Select
                  id="product-shopId"
                  name="shopId"
                  value={values.shopId}
                  disabled={fieldsDisabled}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      shopId: event.target.value,
                      priceRwf:
                        shops.find((shop) => shop.id === event.target.value)
                          ?.currency === currency
                          ? current.priceRwf
                          : "",
                    }))
                  }
                >
                  <option value="">{localize("Choose a shop")}</option>
                  {shops.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name} · {shop.currency}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          ) : null}
        </section>

        <section className="rounded-card border border-line bg-surface-muted/50 p-5">
          <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-accent-700">
            {localize("Ready to publish")}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-muted">
            {localize(
              "Drafts can be saved at any time. Publishing needs every check below.",
            )}
          </p>
          <ul className="mt-3.5 space-y-2.5">
            {[
              { label: "Product name of at least 2 characters", ok: nameOk },
              {
                label: `Description of at least ${PRODUCT_DESCRIPTION_MIN_FOR_PUBLISH} characters`,
                ok: descriptionOk,
              },
              { label: "Price above zero", ok: priceOk },
              { label: "At least one product image", ok: imagesOk },
            ].map((item) => (
              <li
                key={item.label}
                className="flex items-start gap-2 text-xs leading-relaxed"
              >
                {item.ok ? (
                  <Check
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-brand-700"
                  />
                ) : (
                  <CircleAlert
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-muted"
                  />
                )}
                <span className={cn(item.ok ? "text-ink-soft" : "text-muted")}>
                  {localize(item.label)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </aside>
    </form>
  );
}
