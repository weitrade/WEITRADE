/**
 * Planned workspace sections that already have a real route and an honest
 * "phase" page. Nothing here pretends that a feature is live.
 */
export interface PlannedSection {
  title: string;
  description: string;
  phase: number;
  phaseName: string;
  bullets: string[];
}

type PlannedMap = Record<string, PlannedSection>;

const phaseNames: Record<number, string> = {
  2: "Onboarding & storefronts",
  3: "Products & discovery",
  4: "Cart, checkout & orders",
  5: "Subscriptions & growth tools",
  6: "AI assistant & launch",
};

export const customerPlannedSections: PlannedMap = {
  orders: {
    title: "Your orders",
    description:
      "Order history, delivery updates and receipts will appear here once checkout is live.",
    phase: 4,
    phaseName: phaseNames[4],
    bullets: [
      "Track orders from each seller in one place",
      "See delivery updates and order receipts",
      "Reorder items you have bought before",
    ],
  },
  wishlist: {
    title: "Your wishlist",
    description:
      "Save products from any shop and come back to them when you are ready to buy.",
    phase: 3,
    phaseName: phaseNames[3],
    bullets: [
      "Save products while browsing the marketplace",
      "Keep wishlists private to your account",
      "Move saved items to your cart",
    ],
  },
  messages: {
    title: "Your messages",
    description:
      "Conversations with sellers and the marketplace team will live here.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Ask sellers questions about products",
      "Follow order-related conversations",
      "Keep all marketplace messages in one inbox",
    ],
  },
};

export const sellerPlannedSections: PlannedMap = {
  products: {
    title: "Products",
    description:
      "Product creation, images, pricing in RWF, stock and catalogue search will be added in Phase 3.",
    phase: 3,
    phaseName: phaseNames[3],
    bullets: [
      "Add products with photos, variants and stock levels",
      "Set prices in RWF and organise categories",
      "Control which products are published in your shop",
    ],
  },
  orders: {
    title: "Orders",
    description:
      "Seller-specific orders, fulfilment status and delivery settings arrive with checkout in Phase 4.",
    phase: 4,
    phaseName: phaseNames[4],
    bullets: [
      "Receive and confirm orders for each shop",
      "Set delivery options and update fulfilment status",
      "Keep a clear record of every sale and customer",
    ],
  },
  analytics: {
    title: "Analytics",
    description:
      "Shop views, product interest and sales insights will be introduced in Phase 5.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Understand which products attract attention",
      "Track orders and revenue for each shop",
      "Measure the impact of sponsored placements",
    ],
  },
  subscriptions: {
    title: "Subscriptions & plans",
    description:
      "Seller plans, premium themes, listing packages and billing will be built in Phase 5.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Choose a plan that fits your shop",
      "Unlock premium storefront themes and features",
      "Manage billing and plan limits in one place",
    ],
  },
};

export const adminPlannedSections: PlannedMap = {
  customers: {
    title: "Customers",
    description:
      "A full customer directory with support tools is planned for a later phase. Phase 2 focuses on seller onboarding, storefronts and moderation.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Search customer accounts and view role assignments",
      "Support account access and profile questions",
      "Respect customer privacy with audited admin access",
    ],
  },
  products: {
    title: "Products",
    description:
      "Platform-wide product moderation and catalogue oversight arrive with product management in Phase 3.",
    phase: 3,
    phaseName: phaseNames[3],
    bullets: [
      "Review product listings across shops",
      "Handle reported or restricted listings",
      "Monitor catalogue quality and categories",
    ],
  },
  orders: {
    title: "Orders",
    description:
      "Platform order oversight, disputes and delivery visibility will be added in Phase 4.",
    phase: 4,
    phaseName: phaseNames[4],
    bullets: [
      "See order activity across all shops",
      "Support dispute resolution and refunds",
      "Monitor delivery performance",
    ],
  },
  payments: {
    title: "Payments",
    description:
      "Seller payouts, commissions and payment reconciliation are planned for Phase 5.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Track seller subscription payments",
      "Calculate and review sales commissions",
      "Reconcile payouts and platform revenue",
    ],
  },
  subscriptions: {
    title: "Subscriptions",
    description:
      "Admin tools for seller plans, packages and sponsored placements arrive in Phase 5.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Manage plan definitions and feature limits",
      "Oversee listing packages and sponsored placements",
      "Review seller subscription status",
    ],
  },
  settings: {
    title: "Marketplace settings",
    description:
      "Platform settings for fees, commissions, authentication options and site announcements will be added in a later phase.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Configure marketplace fees and announcements",
      "Manage platform profile and support details",
      "Keep changes protected by two-factor verified admin access",
    ],
  },
  reports: {
    title: "Reports",
    description:
      "Marketplace reports for shops, applications and future sales activity will arrive as transaction phases go live.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Export shop approval and review turnaround reports",
      "Monitor reported listings and safety flags",
      "Generate financial reports once checkout launches",
    ],
  },
  commissions: {
    title: "Commission settings",
    description:
      "Commission rules and fee tiers arrive with checkout and payouts in Phase 5.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Define category-level or plan-level commission rates",
      "Track fee adjustments with full audit history",
      "Require recent two-factor confirmation for fee changes",
    ],
  },
  "platform-profile": {
    title: "Platform profile",
    description:
      "Public marketplace details such as the platform name, support contacts and announcement banners will be managed here in a later phase.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Edit public platform details and support contacts",
      "Schedule site-wide announcements",
      "Keep every change protected by two-factor verified admin access",
    ],
  },
  "authentication-settings": {
    title: "Authentication settings",
    description:
      "Sign-in providers, email templates, verification expiry and bot protection are configured through the authentication dashboard for now. An in-app control panel is planned for a later phase.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Review which sign-in providers are enabled",
      "See email verification and password policy status",
      "Link to the provider configuration guide in documentation",
    ],
  },
  promotions: {
    title: "Promotions",
    description:
      "Sponsored placements, homepage spotlights and seller campaign tools arrive in Phase 5.",
    phase: 5,
    phaseName: phaseNames[5],
    bullets: [
      "Schedule approved storefront spotlights",
      "Review sponsored placement eligibility",
      "Track promotional windows transparently",
    ],
  },
};
