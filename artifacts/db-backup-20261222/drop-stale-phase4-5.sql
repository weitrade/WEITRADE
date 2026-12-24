-- Remove the stale, inverted phase 4/5 schema from the linked project so the
-- local migrations (20261222/20261223) can be applied cleanly.
-- All affected tables have 0 rows; profiles/user_roles/auth data is untouched.

drop table if exists public.cart_items cascade;
drop table if exists public.carts cascade;
drop table if exists public.order_fulfilments cascade;
drop table if exists public.order_items cascade;
drop table if exists public.order_status_history cascade;
drop table if exists public.orders cascade;
drop table if exists public.payment_transactions cascade;
drop table if exists public.commission_records cascade;
drop table if exists public.commission_rules cascade;
drop table if exists public.product_upload_packages cascade;
drop table if exists public.seller_analytics_events cascade;
drop table if exists public.seller_product_quotas cascade;
drop table if exists public.seller_subscriptions cascade;
drop table if exists public.shop_storefront_themes cascade;
drop table if exists public.sponsored_listings cascade;
drop table if exists public.storefront_themes cascade;
drop table if exists public.subscription_plans cascade;

do $$
declare
  r record;
  fn_names text[] := array[
    'current_user_can_manage_shop_orders',
    'current_user_owns_order',
    'guard_order_history_immutable',
    'cancel_order_fulfilment',
    'cart_add_item',
    'cart_clear',
    'cart_merge_items',
    'cart_remove_item',
    'cart_set_item_quantity',
    'cart_set_item_selected',
    'ensure_current_user_cart',
    'get_my_cart',
    'get_seller_order_header',
    'place_order',
    'record_verified_payment',
    'refresh_order_status',
    'update_fulfilment_status',
    'admin_finalize_commission',
    'admin_reverse_commission',
    'admin_review_sponsored_listing',
    'admin_set_subscription_status',
    'calculate_commission',
    'cancel_subscription',
    'create_sponsored_listing',
    'current_user_can_manage_shop_growth',
    'get_seller_analytics_summary',
    'record_analytics_event',
    'request_product_quota',
    'request_subscription',
    'seller_can_add_product',
    'seller_can_use_premium_theme',
    'seller_product_count',
    'set_shop_storefront_theme',
    'calculate_commissions_on_delivery',
    'get_shop_sales_summary'
  ];
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = any(fn_names)
  loop
    execute 'drop function if exists ' || r.sig || ' cascade';
  end loop;
end $$;

drop type if exists public.order_status cascade;
drop type if exists public.payment_status cascade;
drop type if exists public.payment_provider cascade;
drop type if exists public.payment_transaction_status cascade;
drop type if exists public.analytics_event_type cascade;
drop type if exists public.billing_period cascade;
drop type if exists public.commission_status cascade;
drop type if exists public.sponsored_listing_status cascade;
drop type if exists public.subscription_status cascade;
