-- ============================================================================
-- Weitrade PHASE 4A shopping cart, multi-vendor orders and payment boundary
-- Applies AFTER 20261221000200_phase3_product_assets_storage.sql
--
-- Additive only: no Phase 1, Phase 2 or Phase 3 table, policy or function is
-- modified. Phase 4 adds:
--   * order_status (pending, confirmed, processing, ready_for_delivery,
--     shipped, delivered, cancelled) kept strictly separate from the future
--     payment_status / payment_transaction_status enums.
--   * carts / cart_items persisted per authenticated customer. All writes go
--     through SECURITY DEFINER RPCs so prices, stock, product status and shop
--     status are always re-validated on the server.
--   * orders (one parent order per checkout), order_fulfilments (one per shop),
--     order_items (price/name snapshots) and append-only order_status_history.
--   * payment_transactions: provider-independent records for future MTN MoMo,
--     Airtel Money, card and other adapters. No provider integration exists in
--     Phase 4 and no client role can write here.
--   * Self-scoped RLS helpers, row level security and least-privilege grants.
--
-- Money is stored as integer RWF. Totals are capped at RWF 1,000,000,000 so
-- every value fits comfortably in a signed 32-bit integer and JavaScript
-- safe-integer range.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enumerated types
-- ----------------------------------------------------------------------------
create type public.order_status as enum (
  'pending',
  'confirmed',
  'processing',
  'ready_for_delivery',
  'shipped',
  'delivered',
  'cancelled'
)
;
-- Future payment lifecycle. Never edited directly by customers or sellers;
-- Phase 4 orders always start as 'unpaid' and no payment is collected yet.
create type public.payment_status as enum (
  'unpaid',
  'pending',
  'paid',
  'failed',
  'refunded',
  'cancelled'
)
;
create type public.payment_provider as enum (
  'mtn_momo',
  'airtel_money',
  'card',
  'other'
)
;
create type public.payment_transaction_status as enum (
  'initiated',
  'pending',
  'succeeded',
  'failed',
  'cancelled',
  'refunded'
)
;
-- Human-readable order numbers: WT-YYYYMMDD-000001. Sequence gaps are fine.
create sequence public.order_number_seq as bigint start with 1 increment by 1
;
revoke all on sequence public.order_number_seq from public, anon, authenticated
;
-- ----------------------------------------------------------------------------
-- carts
-- One persistent cart per authenticated customer.
-- ----------------------------------------------------------------------------
create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)
;
comment on table public.carts is
  'Persistent shopping cart, one per authenticated customer. Clients may read only their own cart; all writes go through cart RPCs.'
;
create trigger carts_set_updated_at
  before update on public.carts
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- cart_items
-- A cart is not a stock reservation. Availability is re-checked on every cart
-- read/mutation and again atomically inside place_order().
-- ----------------------------------------------------------------------------
create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  quantity integer not null,
  selected boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint cart_items_cart_product_key unique (cart_id, product_id),
  constraint cart_items_quantity_range check (quantity between 1 and 99)
)
;
comment on table public.cart_items is
  'Cart lines owned through carts.user_id. Quantity is capped at 99 and must not exceed live stock at write time.'
;
create index cart_items_cart_idx on public.cart_items (cart_id)
;
create index cart_items_product_idx on public.cart_items (product_id)
;
create trigger cart_items_set_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- orders
-- Parent order created once per checkout, spanning one or more shops.
-- Status is the aggregate of the per-shop fulfilment statuses and is only
-- changed by database RPCs. payment_status is separate and starts 'unpaid'.
-- ----------------------------------------------------------------------------
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default (
    'WT-' || to_char((now() at time zone 'UTC'), 'YYYYMMDD') || '-' ||
    lpad(nextval('public.order_number_seq')::text, 6, '0')
  ),
  customer_id uuid not null references auth.users (id) on delete restrict,
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  currency text not null default 'RWF',
  subtotal_rwf integer not null,
  delivery_fee_rwf integer not null default 0,
  total_rwf integer not null,
  contact_name text not null,
  contact_email text not null,
  contact_phone text not null,
  delivery_district text not null,
  delivery_sector text,
  delivery_address text not null,
  delivery_notes text,
  idempotency_key uuid not null,
  placed_at timestamptz not null default now(),
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint orders_order_number_format
    check (order_number ~ '^WT-[0-9]{8}-[0-9]{6,}$'),
  constraint orders_currency_rwf
    check (currency = 'RWF'),
  constraint orders_subtotal_rwf_range
    check (subtotal_rwf between 0 and 1000000000),
  constraint orders_delivery_fee_rwf_range
    check (delivery_fee_rwf between 0 and 1000000000),
  constraint orders_total_rwf_range
    check (total_rwf between 0 and 1000000000),
  constraint orders_total_reconciles
    check (total_rwf::bigint = subtotal_rwf::bigint + delivery_fee_rwf::bigint),
  constraint orders_contact_name_length
    check (char_length(btrim(contact_name)) between 2 and 120),
  constraint orders_contact_email_format
    check (contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint orders_contact_email_length
    check (char_length(contact_email) between 6 and 254),
  constraint orders_contact_phone_format
    check (contact_phone ~ '^\+?[0-9]{7,15}$'),
  constraint orders_delivery_district_allowed
    check (
      delivery_district in (
        'Gasabo', 'Kicukiro', 'Nyarugenge',
        'Gisagara', 'Huye', 'Kamonyi', 'Muhanga', 'Nyamagabe', 'Nyanza',
        'Nyaruguru', 'Ruhango',
        'Karongi', 'Ngororero', 'Nyabihu', 'Nyamasheke', 'Rubavu', 'Rusizi',
        'Rutsiro',
        'Burera', 'Gakenke', 'Gicumbi', 'Musanze', 'Rulindo',
        'Bugesera', 'Gatsibo', 'Kayonza', 'Kirehe', 'Ngoma', 'Nyagatare',
        'Rwamagana'
      )
    ),
  constraint orders_delivery_sector_length
    check (delivery_sector is null or char_length(btrim(delivery_sector)) between 2 and 80),
  constraint orders_delivery_address_length
    check (char_length(btrim(delivery_address)) between 5 and 300),
  constraint orders_delivery_notes_length
    check (delivery_notes is null or char_length(btrim(delivery_notes)) <= 500),
  constraint orders_cancelled_state_consistent
    check (
      (status = 'cancelled'::public.order_status and cancelled_at is not null)
      or (status <> 'cancelled'::public.order_status and cancelled_at is null)
    ),
  constraint orders_customer_idempotency_key unique (customer_id, idempotency_key)
)
;
comment on table public.orders is
  'Parent order for one checkout. Contains delivery/contact snapshots and RWF totals. Sellers see only orders that contain a fulfilment for a shop they belong to.'
;
comment on column public.orders.status is
  'Aggregate status derived from per-shop order_fulfilments. Never written directly by clients.'
;
comment on column public.orders.payment_status is
  'Future payment state, fully separate from fulfilment status. Starts unpaid; never writable by customers or sellers.'
;
create index orders_customer_idx on public.orders (customer_id, placed_at desc)
;
create index orders_status_idx on public.orders (status, placed_at desc)
;
create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- order_fulfilments
-- One fulfilment order per shop in a checkout. Each shop progresses its own
-- fulfilment independently; cancelling one never cancels the others.
-- ----------------------------------------------------------------------------
create table public.order_fulfilments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  order_number text not null,
  shop_id uuid not null references public.shops (id) on delete restrict,
  shop_name text not null,
  fulfilment_reference text not null unique default (
    'WF-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12))
  ),
  status public.order_status not null default 'pending',
  subtotal_rwf integer not null,
  total_quantity integer not null,
  cancellation_reason text,
  cancelled_by uuid references auth.users (id) on delete set null,
  cancelled_at timestamptz,
  status_changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint order_fulfilments_order_shop_key unique (order_id, shop_id),
  constraint order_fulfilments_order_number_format
    check (order_number ~ '^WT-[0-9]{8}-[0-9]{6,}$'),
  constraint order_fulfilments_reference_format
    check (fulfilment_reference ~ '^WF-[0-9A-F]{12}$'),
  constraint order_fulfilments_shop_name_length
    check (char_length(btrim(shop_name)) between 2 and 80),
  constraint order_fulfilments_subtotal_rwf_range
    check (subtotal_rwf between 0 and 1000000000),
  constraint order_fulfilments_total_quantity_range
    check (total_quantity between 1 and 100000),
  constraint order_fulfilments_cancellation_reason_length
    check (
      cancellation_reason is null
      or char_length(btrim(cancellation_reason)) between 5 and 500
    ),
  constraint order_fulfilments_cancellation_state_consistent
    check (
      (
        status = 'cancelled'::public.order_status
        and cancellation_reason is not null
        and char_length(btrim(cancellation_reason)) between 5 and 500
        and cancelled_at is not null
      )
      or (
        status <> 'cancelled'::public.order_status
        and cancellation_reason is null
        and cancelled_by is null
        and cancelled_at is null
      )
    )
)
;
comment on table public.order_fulfilments is
  'Per-shop fulfilment order. Sellers only see fulfilments for shops they belong to; parent orders and sibling fulfilments stay hidden. Status changes go through RPCs.'
;
create index order_fulfilments_order_idx on public.order_fulfilments (order_id)
;
create index order_fulfilments_shop_idx on public.order_fulfilments (shop_id, status)
;
create index order_fulfilments_shop_created_idx
  on public.order_fulfilments (shop_id, created_at desc)
;
create trigger order_fulfilments_set_updated_at
  before update on public.order_fulfilments
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- order_items
-- Immutable snapshots of the purchased product, unit price and quantity.
-- product_id is kept for reference and becomes null only if a product row is
-- removed by trusted maintenance; the snapshot columns always remain.
-- ----------------------------------------------------------------------------
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  fulfilment_id uuid not null references public.order_fulfilments (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete restrict,
  product_id uuid references public.products (id) on delete set null,
  product_name text not null,
  product_sku text,
  unit_price_rwf integer not null,
  quantity integer not null,
  line_total_rwf integer not null,
  created_at timestamptz not null default now(),

  constraint order_items_fulfilment_product_key unique (fulfilment_id, product_id),
  constraint order_items_product_name_length
    check (char_length(btrim(product_name)) between 2 and 120),
  constraint order_items_product_sku_length
    check (product_sku is null or char_length(product_sku) between 1 and 64),
  constraint order_items_unit_price_rwf_range
    check (unit_price_rwf between 1 and 1000000000),
  constraint order_items_quantity_range
    check (quantity between 1 and 99),
  constraint order_items_line_total_reconciles
    check (
      (unit_price_rwf::bigint * quantity::bigint) between 1 and 1000000000
      and line_total_rwf::bigint = unit_price_rwf::bigint * quantity::bigint
    )
)
;
comment on table public.order_items is
  'Immutable order line snapshots. unit_price_rwf and line_total_rwf are integer RWF copied from the database product at placement time, never from client input.'
;
create index order_items_order_idx on public.order_items (order_id)
;
create index order_items_fulfilment_idx on public.order_items (fulfilment_id)
;
create index order_items_shop_idx on public.order_items (shop_id)
;
create index order_items_product_idx on public.order_items (product_id)
;
-- ----------------------------------------------------------------------------
-- order_status_history
-- Append-only audit trail for every fulfilment status change (including the
-- initial pending entry). Writes happen only inside SECURITY DEFINER RPCs.
-- ----------------------------------------------------------------------------
create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  fulfilment_id uuid not null references public.order_fulfilments (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete restrict,
  from_status public.order_status,
  to_status public.order_status not null,
  actor_id uuid references auth.users (id) on delete set null,
  actor_role text not null,
  note text,
  created_at timestamptz not null default now(),

  constraint order_status_history_actor_role_allowed
    check (actor_role in ('customer', 'seller', 'system')),
  constraint order_status_history_transition_changes_status
    check (from_status is null or from_status <> to_status),
  constraint order_status_history_note_length
    check (note is null or char_length(btrim(note)) between 1 and 500)
)
;
comment on table public.order_status_history is
  'Append-only fulfilment status history. No client role may update or delete rows.'
;
create index order_status_history_fulfilment_idx
  on public.order_status_history (fulfilment_id, created_at asc)
;
create index order_status_history_order_idx
  on public.order_status_history (order_id, created_at asc)
;
create index order_status_history_shop_idx
  on public.order_status_history (shop_id)
;
create or replace function public.guard_order_history_immutable()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'Order status history is append-only'
    using errcode = '42501';
end;
$$
;
create trigger order_status_history_immutable
  before update or delete on public.order_status_history
  for each row execute function public.guard_order_history_immutable()
;
revoke all on function public.guard_order_history_immutable() from public, anon, authenticated
;
-- ----------------------------------------------------------------------------
-- payment_transactions
-- Provider-independent boundary for future payment adapters. Phase 4 does not
-- initiate, confirm, refund or record payments from the app. Orders start as
-- 'unpaid' and never change payment_status through any Phase 4 client or RPC.
-- Clients may only read their own rows; all writes are reserved for trusted
-- future server integrations (service_role / future audited RPCs).
-- ----------------------------------------------------------------------------
create table public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  customer_id uuid not null references auth.users (id) on delete restrict,
  provider public.payment_provider not null,
  merchant_reference text not null unique default (
    'WT-PAY-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))
  ),
  provider_reference text,
  idempotency_key text,
  amount_rwf integer not null,
  currency text not null default 'RWF',
  status public.payment_transaction_status not null default 'initiated',
  metadata jsonb not null default '{}'::jsonb,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint payment_transactions_merchant_reference_format
    check (merchant_reference ~ '^WT-PAY-[0-9A-F]{16}$'),
  constraint payment_transactions_provider_reference_length
    check (
      provider_reference is null
      or char_length(btrim(provider_reference)) between 3 and 128
    ),
  constraint payment_transactions_idempotency_key_length
    check (
      idempotency_key is null
      or char_length(btrim(idempotency_key)) between 1 and 128
    ),
  constraint payment_transactions_amount_rwf_range
    check (amount_rwf between 1 and 1000000000),
  constraint payment_transactions_currency_rwf
    check (currency = 'RWF'),
  constraint payment_transactions_metadata_object
    check (jsonb_typeof(metadata) = 'object'),
  constraint payment_transactions_completed_state_consistent
    check (
      (
        status in (
          'succeeded'::public.payment_transaction_status,
          'failed'::public.payment_transaction_status,
          'cancelled'::public.payment_transaction_status,
          'refunded'::public.payment_transaction_status
        )
        and completed_at is not null
      )
      or (
        status in (
          'initiated'::public.payment_transaction_status,
          'pending'::public.payment_transaction_status
        )
        and completed_at is null
      )
    )
)
;
comment on table public.payment_transactions is
  'Future payment attempts/receipts keyed by order. Provider-independent: MTN MoMo, Airtel Money, card and other adapters map into this table. Never written by Phase 4 app code.'
;
create index payment_transactions_order_idx
  on public.payment_transactions (order_id, created_at desc)
;
create index payment_transactions_customer_idx
  on public.payment_transactions (customer_id, created_at desc)
;
create unique index payment_transactions_provider_reference_key
  on public.payment_transactions (provider, provider_reference)
  where provider_reference is not null
;
create unique index payment_transactions_provider_idempotency_key
  on public.payment_transactions (provider, idempotency_key)
  where idempotency_key is not null
;
create trigger payment_transactions_set_updated_at
  before update on public.payment_transactions
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Self-scoped order authorization helpers (always evaluate auth.uid())
-- ----------------------------------------------------------------------------

-- True when the signed-in user placed the parent order.
create or replace function public.current_user_owns_order(p_order_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.orders o
    where o.id = p_order_id
      and o.customer_id = auth.uid()
  );
$$
;
-- True when the signed-in user may manage fulfilment for this shop:
-- seller role + approved seller profile + owner/manager membership + shop not
-- suspended or closed. Mirrors the Phase 3 product management rule. Staff
-- members and unrelated sellers are denied.
create or replace function public.current_user_can_manage_shop_orders(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and public.current_user_has_role('seller'::public.app_role)
    and exists (
      select 1
      from public.seller_profiles sp
      where sp.user_id = auth.uid()
        and sp.seller_status = 'approved'::public.seller_status
    )
    and public.current_user_can_manage_shop(p_shop_id)
    and exists (
      select 1
      from public.shops s
      where s.id = p_shop_id
        and s.status not in (
          'suspended'::public.shop_status,
          'closed'::public.shop_status
        )
    );
$$
;
revoke all on function public.current_user_owns_order(uuid) from public, anon
;
revoke all on function public.current_user_can_manage_shop_orders(uuid) from public, anon
;
grant execute on function public.current_user_owns_order(uuid) to authenticated, service_role
;
grant execute on function public.current_user_can_manage_shop_orders(uuid) to authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.carts enable row level security
;
alter table public.cart_items enable row level security
;
alter table public.orders enable row level security
;
alter table public.order_fulfilments enable row level security
;
alter table public.order_items enable row level security
;
alter table public.order_status_history enable row level security
;
alter table public.payment_transactions enable row level security
;
-- carts
create policy "Carts: customers can read own cart"
  on public.carts
  for select
  to authenticated
  using (user_id = (select auth.uid()))
;
-- cart_items
create policy "Cart items: customers can read own cart items"
  on public.cart_items
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.carts c
      where c.id = cart_items.cart_id
        and c.user_id = (select auth.uid())
    )
  )
;
-- orders: only the customer who placed the order can read the parent row.
-- Sellers never read parent orders (which would reveal sibling-shop totals);
-- they read their own fulfilment rows plus get_seller_order_header().
create policy "Orders: customers read own orders"
  on public.orders
  for select
  to authenticated
  using (public.current_user_owns_order(id))
;
-- order_fulfilments
create policy "Order fulfilments: customers read own or shop members read their shop"
  on public.order_fulfilments
  for select
  to authenticated
  using (
    public.current_user_owns_order(order_id)
    or public.current_user_is_shop_member(shop_id)
  )
;
-- order_items
create policy "Order items: customers read own or shop members read their shop"
  on public.order_items
  for select
  to authenticated
  using (
    public.current_user_owns_order(order_id)
    or public.current_user_is_shop_member(shop_id)
  )
;
-- order_status_history
create policy "Order history: customers read own or shop members read their shop"
  on public.order_status_history
  for select
  to authenticated
  using (
    public.current_user_owns_order(order_id)
    or public.current_user_is_shop_member(shop_id)
  )
;
-- payment_transactions (customers see their own records; sellers do not)
create policy "Payment transactions: customers read own"
  on public.payment_transactions
  for select
  to authenticated
  using (customer_id = (select auth.uid()))
;
-- ----------------------------------------------------------------------------
-- AAL2 administrator read-only oversight policies
-- Administrators must hold an admin role and an AAL2 session. They never get
-- write policies on Phase 4 tables and never see private customer carts.
-- ----------------------------------------------------------------------------
create policy "Orders: AAL2 admins can read all"
  on public.orders
  for select
  to authenticated
  using (public.current_user_is_aal2_admin())
;
create policy "Order fulfilments: AAL2 admins can read all"
  on public.order_fulfilments
  for select
  to authenticated
  using (public.current_user_is_aal2_admin())
;
create policy "Order items: AAL2 admins can read all"
  on public.order_items
  for select
  to authenticated
  using (public.current_user_is_aal2_admin())
;
create policy "Order history: AAL2 admins can read all"
  on public.order_status_history
  for select
  to authenticated
  using (public.current_user_is_aal2_admin())
;
create policy "Payment transactions: AAL2 admins can read all"
  on public.payment_transactions
  for select
  to authenticated
  using (public.current_user_is_aal2_admin())
;
-- ----------------------------------------------------------------------------
-- Grants: reads only for authenticated; all writes go through RPCs.
-- anon gets no access to any Phase 4 table.
-- ----------------------------------------------------------------------------
revoke all on table public.carts from public, anon, authenticated
;
revoke all on table public.cart_items from public, anon, authenticated
;
revoke all on table public.orders from public, anon, authenticated
;
revoke all on table public.order_fulfilments from public, anon, authenticated
;
revoke all on table public.order_items from public, anon, authenticated
;
revoke all on table public.order_status_history from public, anon, authenticated
;
revoke all on table public.payment_transactions from public, anon, authenticated
;
grant select on table public.carts to authenticated
;
grant select on table public.cart_items to authenticated
;
grant select on table public.orders to authenticated
;
grant select on table public.order_fulfilments to authenticated
;
grant select on table public.order_items to authenticated
;
grant select on table public.order_status_history to authenticated
;
grant select on table public.payment_transactions to authenticated
;
grant all on table public.carts to service_role
;
grant all on table public.cart_items to service_role
;
grant all on table public.orders to service_role
;
grant all on table public.order_fulfilments to service_role
;
grant all on table public.order_items to service_role
;
grant all on table public.order_status_history to service_role
;
grant all on table public.payment_transactions to service_role