# Weitrade international marketplace audit

## Implemented changes

| Area | Finding | Upgrade |
| --- | --- | --- |
| Seller onboarding | A fixed country and province list excluded international addresses. | Choose from 249 countries and territories, enter regions outside Rwanda, and save a preferred currency for new shops. |
| Seller and admin dashboards | Combining orders with different units would make revenue, commissions and chart scales misleading. | Switch the reporting currency for financial figures. Counts remain global within the user's existing access. Seller earnings still reflect the latest 100 commission records. |
| Products | The editor accepted only whole francs. Discovery could sort yen alongside cents. | Enter prices in shop currency. Cards display currency and origin. Product details link to comparisons within a currency and shops in the same country. |
| Search and shop directory | Location and currency were hard to compare. | Filter both result sets, remove filters individually, and keep filters in paginated links. Price sorting groups currencies first. Directory cards expose the currency beside the shop link. |
| Cart and checkout | A single subtotal was unsafe across markets. A database uniqueness constraint blocked a second shop at checkout. | Group subtotals by currency and keep one order per shop per customer checkout key. Save the destination code with the address. |
| Order history and commissions | Formatting assumed RWF throughout. | Snapshot the shop currency on products and orders and the order currency on commissions. Order lines use their parent order's currency. |

## Release considerations

Apply `20261224000600_international_markets.sql` only after the earlier migrations, in an approved environment before starting the updated application. This work has only been tested locally. Existing shops, orders and prices retain their RWF values. Existing column names ending in `_rwf` now represent integer minor units of the recorded currency for products, orders, order lines and commissions. Subscription plan prices are still RWF.

Shop currencies are fixed when shops are created. Changing an onboarding preference affects new shops only. Keep the currency allowlists in the migration and `src/lib/markets.ts` aligned in future migrations. After non-RWF transactions, do not roll back to a client that interprets every integer as francs.

No exchange rates are applied to settlement. Sellers and buyers arrange payment directly. A location filter represents a shop's base, not a shipping guarantee. Address forms still require the existing locality fields. New checkout addresses start with a bracketed country code so the existing checkout RPC and older orders remain readable.

## Original recommendations and status

1. Sellers can choose domestic or worldwide service, with delivery rates visible before adding to cart. Carrier delivery windows and per-country exceptions are future work.
2. The new checkout shows all orders on one confirmation page. Legacy submissions without quotes preserve the original redirect.
3. Core controls now support three languages. Country-specific address forms and more translations remain future work.
4. Before launch, verify the hosted schema, authenticated flows and transaction limits with approved test tenants. The existing integer order limit is 2,147,483,647 minor units per order.

## Follow-up implementation

Apply `20261224000700_shipping_and_display.sql` after `20261224000600_international_markets.sql` before the new app is enabled. The migration adds shipping fields to shops, a stored shipping fee to orders, seller display settings, and the checked checkout function. Supabase RLS and the existing checkout function still enforce access. Do not deploy the earlier checkout client alongside live shipping changes because it cannot show the quote before submitting.

### Delivery and checkout

Sellers can choose domestic-only or worldwide service and set a flat rate for each in the shop editor. Rates apply once per order. Zero means free. A blank fee is negotiated separately and excluded from the recorded total. Domestic service is determined by matching the destination country to the shop country. The database snapshots shipping, checks the displayed subtotals and fees, and rolls back checkout if they changed. The existing commission formula uses the order total including known shipping. Existing orders keep their original amounts. No live carrier, tax or customs calculation is performed.

The confirmation link uses the checkout key. A signed-in buyer sees only their own orders with that key. All shops retain separate order numbers, delivery statuses and original currencies.

### Display preferences

The top bar stores language, display currency and theme in the current browser. English, French and Swahili are available for core shopping and checkout controls and workspace navigation. Some administrative screens, helper text, validation messages, external sign-in screens and merchant content keep their original language.

Choosing a display currency requests daily rates from [ExchangeRate-API](https://www.exchangerate-api.com/docs/free). The browser sends no basket contents or order values to the provider. Estimates are marked with ≈. When the service fails or data is older than 72 hours, native prices remain available. No converted value is written to orders or payments.

### Shop editor

Open the seller dashboard and choose **Customize storefront**. For multiple shops, choose a shop and open its editor. All sellers can edit branding and shipping. Premium plans also unlock typography, a short announcement and Classic, Compact or Gallery layouts. Save and use the preview before submission. The public page falls back to Classic when the premium entitlement expires.

### Rollout checks

Before activation, verify hosted Clerk roles, shop membership, premium expiry, destination restrictions and the two-shop confirmation on a non-production tenant. For rollback, stop new checkout submissions, retain the stored shipping and currency records and restore a compatible application. Do not drop new fields after orders have used them.

## Local responsive review

Chrome checks covered seller, admin and customer dashboards, product grid and detail, catalogue, search, shop directory, cart, checkout, onboarding and the seller location step. Widths were 320, 390, 768, 1024 and 1440 CSS pixels. Protected views and populated catalogues used isolated fixtures. Automated overflow and axe checks do not replace screen-reader testing or live account verification.

