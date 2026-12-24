"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { ImagePlus, Trash2, Upload } from "lucide-react";
import Image from "next/image";
import { useRef, useState, type ChangeEvent } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/loading";
import { uploadShopAssetAction } from "@/lib/seller/shop-actions";
import { MAX_SHOP_IMAGE_BYTES } from "@/lib/validation/image";

interface ShopAssetUploadProps {
  kind: "logo" | "cover";
  inputId: string;
  label: string;
  description: string;
  value: string | null;
  onChange: (url: string | null) => void;
  disabled?: boolean;
}

/**
 * Uploads a shop logo or cover image to the session-scoped `shop-assets`
 * bucket. The server action validates size, declared type and magic bytes
 * before storing the file in the signed-in user's own folder.
 */
export function ShopAssetUpload({
  kind,
  inputId,
  label,
  description,
  value,
  onChange,
  disabled = false,
}: ShopAssetUploadProps) {
  const localize = translator(useLocale());

  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    // Allow choosing the same file again after a failed attempt.
    event.target.value = "";

    if (!file) return;

    setError(null);

    if (file.size === 0) {
      setError("That file is empty. Choose a PNG, JPG or WebP image.");
      return;
    }

    if (file.size > MAX_SHOP_IMAGE_BYTES) {
      setError("Images must be 2.5 MB or smaller.");
      return;
    }

    setUploading(true);

    try {
      const formData = new FormData();
      formData.set("file", file);
      formData.set("kind", kind);

      const result = await uploadShopAssetAction(formData);

      if (!result.ok || !result.url) {
        setError(result.error ?? "We could not upload that image right now.");
        return;
      }

      onChange(result.url);
    } catch (uploadError) {
      console.error("Unexpected client upload failure.", uploadError);
      setError("We could not upload that image right now. Try again shortly.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={inputId}
          className="text-[0.8125rem] font-semibold text-ink-soft"
        >
          {localize(label)}
        </label>
        <span className="text-xs font-medium text-muted">
          {localize("Optional")}
        </span>
      </div>

      <div className="rounded-2xl border border-dashed border-line-strong bg-surface-muted/40 p-3.5">
        {value ? (
          <div className="flex items-center gap-3">
            <div
              className={
                kind === "logo"
                  ? "relative size-16 shrink-0 overflow-hidden rounded-xl border border-line bg-surface"
                  : "relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-line bg-surface"
              }
            >
              <Image
                src={value}
                alt={localize.format("{0} preview", [label])}
                fill
                unoptimized
                sizes="96px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-ink">
                {localize("Image uploaded")}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                {localize(
                  "Save the shop to keep this image. You can replace it any time.",
                )}
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={disabled || uploading}
                onClick={() => inputRef.current?.click()}
              >
                {uploading ? (
                  <Spinner size="sm" label={localize("Uploading image")} />
                ) : (
                  <Upload aria-hidden="true" className="size-3.5" />
                )}
                {localize("Replace")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled || uploading}
                onClick={() => {
                  setError(null);
                  onChange(null);
                }}
              >
                <Trash2 aria-hidden="true" className="size-3.5" />
                {localize("Remove")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-xl bg-surface text-brand-700 ring-1 ring-inset ring-line">
              {uploading ? (
                <Spinner size="sm" label={localize("Uploading image")} />
              ) : (
                <ImagePlus aria-hidden="true" className="size-5" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-ink">
                {localize(description)}
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {localize("PNG, JPG or WebP · up to 2.5 MB")}
              </p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={disabled || uploading}
              onClick={() => inputRef.current?.click()}
            >
              {uploading
                ? localize("Uploading…")
                : localize.format("Upload {0}", [kind])}
            </Button>
          </div>
        )}

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          disabled={disabled || uploading}
          onChange={handleFileChange}
        />
      </div>

      {error ? (
        <Alert variant="error" className="py-2.5 text-xs">
          {localize(error)}
        </Alert>
      ) : null}
    </div>
  );
}
