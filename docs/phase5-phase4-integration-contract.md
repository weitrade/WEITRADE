# Phase 5 / Phase 4 integration contract

## Delivery commissions in the current schema

Checkout creates one `orders` row per shop. Migration
`20261224000200_delivery_commissions.sql` records one pending commission
when an order enters `delivered`. Delivery and the commission write commit
together. The unique `commission_records.order_id` foreign key, conflict
handling and order lock protect retries. Existing and reversed rows retain
their original amounts and status.

The rate comes from the owner's newest active subscription in its effective
date range, with a fallback of 500 basis points. Commission equals the order
total in RWF multiplied by the rate and divided by 10,000, rounded down.
The seller receives the remaining ledger balance. No money moves.

Shop owners, managers and AAL2 administrators can call
`record_commission_for_order(uuid)` for an authorized delivered order.
No second application call is needed after delivery. The migration leaves
historical orders untouched. Review past rates before retrying a missing
historical entry because a new entry uses the rate effective at recording time.

Run `npm run test:db` to exercise the delivery and authorization contract.

## Historical proposal

The following design predates the per-shop order schema. Its migration
steps and proposed table names are obsolete.

Phase 5 is developed in parallel with Phase 4. Phase 5 must not duplicate
order, order-item, fulfilment, inventory or checkout tables. This document
records the expected Phase 4 interface and how Phase 5 consumes it.

## Phase 4 entities (owned by OpenCode)

| Entity | Table | Key columns used by Phase 5 |
|---|---|---|
| Customer order | `orders` | `id`, `customer_id`, `status`, `payment_status`, `total_rwf`, `placed_at` |
| Per-shop fulfilment | `order_fulfilments` | `id`, `order_id`, `shop_id`, `status`, `subtotal_rwf`, `total_quantity`, `created_at` |
| Order line | `order_items` | `id`, `order_id`, `fulfilment_id`, `shop_id`, `product_id`, `product_name`, `unit_price_rwf`, `quantity`, `line_total_rwf` |
| Status history | `order_status_history` | `fulfilment_id`, `from_status`, `to_status`, `actor_role`, `created_at` |
| Product | `products` | `id`, `shop_id`, `price_rwf`, `stock_quantity`, `status` |
| Shop | `shops` | `id`, `owner_id`, `status` |
| Seller profile | `seller_profiles` | `id`, `user_id`, `seller_status` |

## Phase 5 rule: a sale is completed only when

A commission is calculated only when an `order_fulfilment` reaches
`delivered` status (or an explicit trusted finalization event). An existing
`orders` row or `pending` fulfilment is never treated as revenue.

## Phase 5 consumption points

- `commission_records` stores `order_reference` (orders.id) and
  `order_item_reference` (order_items.id) as plain uuids. Phase 5 does not
  create foreign keys to Phase 4 tables so it can deploy first.
- At integration, add foreign keys from `commission_records.order_reference`
  to `orders.id` and `commission_records.order_item_reference` to
  `order_items.id` in a new additive migration.
- `seller analytics` can aggregate `order_items.line_total_rwf` grouped by
  `shop_id` once Phase 4 is present. Until then, analytics events are
  collected independently.
- `product upload limits` are enforced at product creation time using
  `seller_can_add_product(shop_id)`. Phase 4 stock changes do not affect
  upload limits.

## Integration steps

1. Apply Phase 4 migrations before Phase 5 in the target database.
2. Apply `20261221000500_phase5_subscriptions_and_growth.sql`.
3. Add foreign keys from `commission_records` to Phase 4 order tables.
4. Wire `calculate_commission` into the order fulfilment delivery transition
   (SECURITY DEFINER, service_role or admin).
5. Replace mocked analytics revenue figures with Phase 4 aggregates.
6. Update `scripts/verify-database.mjs` to include Phase 4 tables in Phase 5
   assertions.

## Potential conflicts

- Both phases add enums; names are prefixed by domain and should not clash.
- Phase 5 does not modify Phase 3 or Phase 4 tables.
- `commission_records.seller_user_id` resolves from `shops.owner_id` when not
  provided; Phase 4 fulfilment actors are not used.
