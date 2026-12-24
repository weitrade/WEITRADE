"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Archive, Eye, LoaderCircle, Pencil } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";

import { Button, ButtonLink } from "@/components/ui/button";
import {
  initialProductStatusActionState,
  type ProductStatusActionState,
} from "@/lib/forms/state";
import { archiveProductAction } from "@/lib/seller/product-actions";
import type { ProductStatus } from "@/types/domain";

interface ProductRowActionsProps {
  productId: string;
  status: ProductStatus;
  canEdit: boolean;
}

function ArchiveButton() {
  const localize = translator(useLocale());

  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant="ghost" size="sm" disabled={pending}>
      {pending ? (
        <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
      ) : (
        <Archive aria-hidden="true" className="size-3.5" />
      )}
      {localize("Archive")}
    </Button>
  );
}

/**
 * Row actions for the product list: open the editor or archive an active
 * draft/published product through the audited archive RPC. Staff and other
 * read-only members only get a View link.
 */
export function ProductRowActions({
  productId,
  status,
  canEdit,
}: ProductRowActionsProps) {
  const localize = translator(useLocale());

  const router = useRouter();
  const [archiveState, archiveFormAction] = useActionState<
    ProductStatusActionState,
    FormData
  >(archiveProductAction, initialProductStatusActionState);

  useEffect(() => {
    if (archiveState.status === "success") router.refresh();
  }, [archiveState, router]);

  const canArchive = canEdit && (status === "draft" || status === "published");

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        {canEdit ? (
          <ButtonLink
            href={`/seller/products/${productId}/edit`}
            variant="secondary"
            size="sm"
          >
            <Pencil aria-hidden="true" className="size-3.5" />
            {localize("Edit")}
          </ButtonLink>
        ) : (
          <ButtonLink
            href={`/seller/products/${productId}/edit`}
            variant="ghost"
            size="sm"
          >
            <Eye aria-hidden="true" className="size-3.5" />
            {localize("View")}
          </ButtonLink>
        )}

        {canArchive ? (
          <form action={archiveFormAction}>
            <input type="hidden" name="productId" value={productId} />
            <ArchiveButton />
          </form>
        ) : null}
      </div>

      {archiveState.status === "error" && archiveState.message ? (
        <p
          role="alert"
          className="max-w-xs text-xs leading-relaxed text-danger-700"
        >
          {localize(archiveState.message)}
        </p>
      ) : null}
    </div>
  );
}
