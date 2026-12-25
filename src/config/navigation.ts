import {
  Activity,
  BadgeCheck,
  Bell,
  BarChart3,
  CircleDollarSign,
  CreditCard,
  FileText,
  Heart,
  KeyRound,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Package,
  Palette,
  Percent,
  Rocket,
  ScrollText,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tags,
  UserCheck,
  UserPlus,
  UserRound,
  UsersRound,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface WorkspaceNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Group heading rendered above consecutive items. */
  group?: string;
  /**
   * True for features that are not built yet. These render as non-interactive
   * "Planned" rows in workspace navigation so there are no dead buttons; the
   * direct route still exists and shows an honest phase notice.
   */
  planned?: boolean;
}

export interface WorkspaceArea {
  key: "customer" | "seller" | "admin";
  label: string;
  href: string;
  description: string;
}

export const customerNav: WorkspaceNavItem[] = [
  { label: "Dashboard", href: "/customer/dashboard", icon: LayoutDashboard },
  { label: "My profile", href: "/customer/profile", icon: UserRound },
  { label: "Security & sign-in", href: "/customer/security", icon: ShieldCheck },
  { label: "Orders", href: "/customer/orders", icon: Package },
  { label: "Wishlist", href: "/customer/wishlist", icon: Heart },
  { label: "Following", href: "/customer/following", icon: UserPlus },
  { label: "Messages", href: "/customer/messages", icon: MessageSquare },
  { label: "Notifications", href: "/seller/notifications", icon: Bell },
];

export const sellerNav: WorkspaceNavItem[] = [
  { label: "Dashboard", href: "/seller/dashboard", icon: LayoutDashboard },
  { label: "My shops", href: "/seller/shops", icon: Store },
  { label: "Products", href: "/seller/products", icon: Package },
  { label: "Orders", href: "/seller/orders", icon: ShoppingBag },
  { label: "Messages", href: "/seller/messages", icon: MessageSquare },
  { label: "Followers", href: "/seller/followers", icon: UsersRound },
  { label: "Notifications", href: "/seller/notifications", icon: Bell },
  { label: "Analytics", href: "/seller/analytics", icon: BarChart3 },
  {
    label: "Subscriptions",
    href: "/seller/subscriptions",
    icon: Wallet,
  },
  { label: "Promotions", href: "/seller/promotions", icon: Megaphone },
  { label: "Commissions", href: "/seller/commissions", icon: Percent },
  { label: "Settings", href: "/seller/settings", icon: Settings },
];

export const adminNav: WorkspaceNavItem[] = [
  { group: "Overview", label: "Dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
  { group: "Overview", label: "Activity", href: "/admin/activity", icon: Activity },
  { group: "Marketplace", label: "Shops", href: "/admin/shops", icon: Store },
  { group: "Marketplace", label: "Seller applications", href: "/admin/sellers", icon: UsersRound },
  {
    group: "Marketplace",
    label: "Sellers",
    href: "/admin/sellers?status=approved",
    icon: BadgeCheck,
  },
  { group: "Marketplace", label: "Categories", href: "/admin/categories", icon: Tags },
  { group: "Marketplace", label: "Customers", href: "/admin/customers", icon: UserRound },
  { group: "Marketplace", label: "Products", href: "/admin/products", icon: Package },
  { group: "Operations", label: "Orders", href: "/admin/orders", icon: ShoppingBag },
  { group: "Operations", label: "Payments", href: "/admin/payments", icon: CreditCard },
  { group: "Operations", label: "Reports", href: "/admin/reports", icon: FileText },
  { group: "Business", label: "Store themes", href: "/admin/themes", icon: Palette },
  {
    group: "Business",
    label: "Subscriptions",
    href: "/admin/subscriptions",
    icon: CircleDollarSign,
  },
  { group: "Business", label: "Commissions", href: "/admin/commissions", icon: Percent },
  { group: "Business", label: "Promotions", href: "/admin/promotions", icon: Megaphone },
  {
    group: "Security",
    label: "Security & MFA",
    href: "/admin/security",
    icon: ShieldCheck,
  },
  { group: "Security", label: "Administrators", href: "/admin/administrators", icon: UserCheck },
  { group: "Security", label: "Roles & permissions", href: "/admin/roles", icon: KeyRound },
  { group: "Security", label: "Security events", href: "/admin/security-events", icon: ShieldAlert },
  { group: "Security", label: "Audit logs", href: "/admin/audit-logs", icon: ScrollText },
  { group: "Settings", label: "Marketplace settings", href: "/admin/settings", icon: Settings, planned: true },
  {
    group: "Settings",
    label: "Platform profile",
    href: "/admin/platform-profile",
    icon: Store,
    planned: true,
  },
  {
    group: "Settings",
    label: "Authentication settings",
    href: "/admin/authentication-settings",
    icon: ShieldCheck,
    planned: true,
  },
];

/** Workspace areas the signed-in user may open with their current role set. */
export function getEntitledAreas(
  roles: readonly ("customer" | "seller" | "admin")[],
): WorkspaceArea[] {
  const areas: WorkspaceArea[] = [
    {
      key: "customer",
      label: "My account",
      href: "/customer/dashboard",
      description: "Profile and shopping account",
    },
  ];

  if (roles.includes("seller")) {
    areas.push({
      key: "seller",
      label: "Seller workspace",
      href: "/seller/dashboard",
      description: "Shop applications, storefronts and settings",
    });
  }

  if (roles.includes("admin")) {
    areas.push({
      key: "admin",
      label: "Admin console",
      href: "/admin/dashboard",
      description: "Marketplace oversight and moderation",
    });
  }

  return areas;
}

export const sellerOnboardingLink = {
  label: "Seller onboarding",
  href: "/seller/onboarding",
  icon: Rocket,
} as const;

export const publicNav = [
  { label: "Browse", href: "/search" },
  { label: "Products", href: "/products" },
  { label: "Categories", href: "/categories" },
  { label: "Sell on Weitrade", href: "/seller/onboarding" },
] as const;
