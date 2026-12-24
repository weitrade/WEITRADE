"use client";

import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { Archive, CircleCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { useFormStatus } from "react-dom";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  initialProductStatusActionState,
  type ProductStatusActionState,
} from "@/lib/forms/state";
import {
  archiveProductAction,
  publishProductAction,
} from "@/lib/seller/product-actions";
import type { ProductStatus } from "@/types/domain";

interface ProductStatusActionsProps {
  productId: string;
  status: ProductStatus;
  canManage: boolean;
}

function StatusSubmitButton({
  children,
  variant,
}: {
  children: React.ReactNode;
  variant: "primary" | "secondary";
}) {
  const { pending } = useFormStatus();

  return (
    <Button type="submit" variant={variant} size="sm" disabled={pending}>
      {pending ? (
        <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
      ) : null}
      {children}
    </Button>
  );
}

/**
 * Seller publish and archive controls. Both actions call the audited Stage 3A
 * database RPCs; the client never writes status directly. Suspended products
 * show no seller actions.
 */
export function ProductStatusActions({
  productId,
  status,
  canManage,
}: ProductStatusActionsProps) {
  const localize = translator(useLocale());

  const router = useRouter();
  const [publishState, publishFormAction] = useActionState<
    ProductStatusActionState,
    FormData
  >(publishProductAction, initialProductStatusActionState);
  const [archiveState, archiveFormAction] = useActionState<
    ProductStatusActionState,
    FormData
  >(archiveProductAction, initialProductStatusActionState);

  useEffect(() => {
    if (publishState.status === "success") router.refresh();
  }, [publishState, router]);

  useEffect(() => {
    if (archiveState.status === "success") router.refresh();
  }, [archiveState, router]);

  if (!canManage || status === "suspended") return null;

  const canPublish = status === "draft" || status === "archived";
  const canArchive = status === "draft" || status === "published";

  if (!canPublish && !canArchive) return null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {canPublish ? (
          <form action={publishFormAction}>
            <input type="hidden" name="productId" value={productId} />
            <StatusSubmitButton variant="primary">
              <CircleCheck aria-hidden="true" className="size-4" />
              {localize("Publish product")}
            </StatusSubmitButton>
          </form>
        ) : null}

        {canArchive ? (
          <form action={archiveFormAction}>
            <input type="hidden" name="productId" value={productId} />
            <StatusSubmitButton variant="secondary">
              <Archive aria-hidden="true" className="size-4" />
              {localize("Archive product")}
            </StatusSubmitButton>
          </form>
        ) : null}
      </div>

      {publishState.status === "error" && publishState.message ? (
        <Alert variant="error" className="py-2.5 text-xs">
          {localize(publishState.message)}
        </Alert>
      ) : null}
      {publishState.status === "success" && publishState.message ? (
        <Alert variant="success" className="py-2.5 text-xs">
          {localize(publishState.message)}
        </Alert>
      ) : null}

      {archiveState.status === "error" && archiveState.message ? (
        <Alert variant="error" className="py-2.5 text-xs">
          {localize(archiveState.message)}
        </Alert>
      ) : null}
      {archiveState.status === "success" && archiveState.message ? (
        <Alert variant="success" className="py-2.5 text-xs">
          {localize(archiveState.message)}
        </Alert>
      ) : null}
    </div>
  );
}
