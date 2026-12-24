import { Badge, type BadgeVariant } from "@/components/ui/badge";
import type { SellerStatus, ShopStatus } from "@/types/domain";

const shopStatusConfig: Record<
  ShopStatus,
  { label: string; variant: BadgeVariant; dot?: boolean }
> = {
  draft: { label: "Draft", variant: "neutral" },
  pending_review: { label: "In review", variant: "warning", dot: true },
  approved: { label: "Approved", variant: "info" },
  active: { label: "Active", variant: "success", dot: true },
  rejected: { label: "Rejected", variant: "danger" },
  changes_requested: { label: "Changes requested", variant: "warning" },
  suspended: { label: "Suspended", variant: "danger" },
  closed: { label: "Closed", variant: "neutral" },
};

const sellerStatusConfig: Record<
  SellerStatus,
  { label: string; variant: BadgeVariant; dot?: boolean }
> = {
  draft: { label: "Draft", variant: "neutral" },
  pending: { label: "Under review", variant: "warning", dot: true },
  approved: { label: "Approved", variant: "success" },
  suspended: { label: "Suspended", variant: "danger" },
  rejected: { label: "Not approved", variant: "danger" },
  changes_requested: { label: "Changes requested", variant: "warning", dot: true },
};

export function getShopStatusLabel(status: ShopStatus) {
  return shopStatusConfig[status].label;
}

export function getSellerStatusLabel(status: SellerStatus) {
  return sellerStatusConfig[status].label;
}

export function ShopStatusBadge({ status }: { status: ShopStatus }) {
  const config = shopStatusConfig[status];
  return (
    <Badge variant={config.variant} dot={config.dot}>
      {config.label}
    </Badge>
  );
}

export function SellerStatusBadge({ status }: { status: SellerStatus }) {
  const config = sellerStatusConfig[status];
  return (
    <Badge variant={config.variant} dot={config.dot}>
      {config.label}
    </Badge>
  );
}
