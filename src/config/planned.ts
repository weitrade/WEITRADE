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
};

export const sellerPlannedSections: PlannedMap = {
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
};

export const adminPlannedSections: PlannedMap = {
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
};
