"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import Image from "next/image";
import { Expand, Package, X } from "lucide-react";
import { useRef, useState } from "react";
import type { PublicProductImage } from "@/lib/data/public-products";

export function ProductPhoto({
  url,
  alt,
  contain = false,
}: {
  url: string | null;
  alt: string;
  contain?: boolean;
}) {
  const localize = translator(useLocale());

  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (!url || failedUrl === url) {
    return (
      <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface-muted text-sm text-muted">
        <Package size={30} aria-hidden="true" /> {localize("Photo unavailable")}
      </span>
    );
  }
  return (
    <Image
      src={url}
      alt={alt}
      fill
      unoptimized
      onError={() => setFailedUrl(url)}
      className={
        contain
          ? "object-contain"
          : "object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
      }
    />
  );
}

export function ProductGallery({
  images,
  name,
}: {
  images: PublicProductImage[];
  name: string;
}) {
  const localize = translator(useLocale());

  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const current = images[index] ?? images[0];
  const photo = (
    <ProductPhoto
      url={current?.signedUrl ?? null}
      alt={current?.altText || name}
      contain
    />
  );
  return (
    <div className="min-w-0 lg:sticky lg:top-32 lg:self-start">
      <div className="relative aspect-[4/3] overflow-hidden rounded-panel border border-line bg-surface sm:aspect-[5/4]">
        {photo}
        {current && (
          <button
            type="button"
            onClick={() => dialog.current?.showModal()}
            aria-label={localize("Enlarge product photo")}
            className="absolute bottom-3 right-3 flex size-11 items-center justify-center rounded-xl border border-line bg-white text-brand-900 shadow-soft"
          >
            <Expand aria-hidden="true" size={19} />
          </button>
        )}
      </div>
      {images.length > 1 && (
        <div className="mt-2 flex items-center gap-3">
          <div
            role="group"
            aria-label={localize("Product photos")}
            className="flex min-w-0 gap-2 overflow-x-auto p-1"
          >
            {images.map((image, i) => (
              <button
                type="button"
                key={image.id}
                aria-label={localize.format("Show photo {0}", [i + 1])}
                aria-pressed={current.id === image.id}
                onClick={() => setIndex(i)}
                className="relative size-14 shrink-0 overflow-hidden rounded-xl border-2 border-line bg-surface aria-pressed:border-brand-700 sm:size-16"
              >
                <ProductPhoto url={image.signedUrl} alt="" />
              </button>
            ))}
          </div>
          <span
            aria-live="polite"
            className="ml-auto shrink-0 text-sm text-muted"
          >
            {images.indexOf(current) + 1} / {images.length}
          </span>
        </div>
      )}
      <dialog
        ref={dialog}
        aria-label={localize("Enlarged product photo")}
        className="m-auto h-[86dvh] w-[94vw] max-w-5xl rounded-panel bg-white backdrop:bg-brand-950/85"
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        <div className="absolute inset-5">{photo}</div>
        <button
          type="button"
          aria-label={localize("Close enlarged photo")}
          onClick={() => dialog.current?.close()}
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-full bg-brand-950 text-white"
        >
          <X aria-hidden="true" />
        </button>
      </dialog>
    </div>
  );
}
