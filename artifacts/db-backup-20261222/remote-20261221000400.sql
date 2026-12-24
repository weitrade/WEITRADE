-- ============================================================================
-- Weitrade PHASE 4B cart, checkout, fulfilment and payment-boundary RPCs
-- Applies AFTER 20261221000300_phase4_cart_and_orders_schema.sql
--
-- Design
--   * Every write to carts, cart_items, orders, order_fulfilments, order_items,
--     order_status_history and payment_transactions goes through a SECURITY
--     DEFINER function below. API roles only have SELECT privileges on tables
--     (enforced by RLS), so prices, shop IDs, totals, stock and statuses can
--     never be forged by a client.
--   * Cart is a wish list, not a reservation. Stock is validated again and
--     decremented atomically inside place_order() while product rows are
--     locked in a deterministic order (prevents overselling and deadlocks).
--   * place_order() is idempotent per customer via idempotency_key and locks
--     the customer's cart row, so double submits return the original order.
--   * Inventory contract:
--       - add-to-cart: validate live stock (no reservation)
--       - place_order: lock products, validate again, decrement stock, write
--         immutable price/name snapshots, delete the ordered cart lines
--       - cancel_order_fulfilment: restore stock for that fulfilment's lines
--         (capped at 1,000,000,000), only for that shop. Sibling fulfilments
--         and the parent order are never auto-cancelled.
--   * Seller fulfilment transitions are validated by an explicit matrix and
--     require seller role + approved seller profile + owner/manager
--     membership of the fulfilment's own shop. Sellers cannot mark payments.
--   * record_verified_payment() is reserved for a future trusted server-side
--     payment adapter (service_role only). Phase 4 app code never calls it.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Internal helper: return the signed-in customer's cart id, creating the cart
-- row on first use. Not executable by API roles.
-- ----------------------------------------------------------------------------
create or replace function public.ensure_current_user_cart()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_cart_id uuid;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select c.id into v_cart_id
  from public.carts c
  where c.user_id = v_user_id;

  if v_cart_id is null then
    insert into public.carts (user_id)
    values (v_user_id)
    on conflict (user_id) do nothing;

    select c.id into v_cart_id
    from public.carts c
    where c.user_id = v_user_id;
  end if;

  if v_cart_id is null then
    raise exception 'Unable to open a shopping cart' using errcode = 'P0001';
  end if;

  return v_cart_id;
end;
$$
;
revoke all on function public.ensure_current_user_cart() from public, anon, authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- Internal helper: recompute the parent order aggregate status from its
-- per-shop fulfilments.
--   * Every fulfilment cancelled            -> parent cancelled
--   * Otherwise the slowest active status   -> parent status
--     (pending > confirmed > processing > ready_for_delivery > shipped >
--      delivered). Cancelled siblings are ignored while another shop is
--      still fulfilling, so cancelling one shop never cancels the others.
-- ----------------------------------------------------------------------------
create or replace function public.refresh_order_status(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total integer;
  v_active integer;
  v_next public.order_status;
begin
  select count(*) into v_total
  from public.order_fulfilments f
  where f.order_id = p_order_id;

  if v_total = 0 then
    return;
  end if;

  select count(*) into v_active
  from public.order_fulfilments f
  where f.order_id = p_order_id
    and f.status <> 'cancelled'::public.order_status;

  if v_active = 0 then
    v_next := 'cancelled'::public.order_status;
  elsif exists (
    select 1 from public.order_fulfilments f
    where f.order_id = p_order_id and f.status = 'pending'::public.order_status
  ) then
    v_next := 'pending'::public.order_status;
  elsif exists (
    select 1 from public.order_fulfilments f
    where f.order_id = p_order_id and f.status = 'confirmed'::public.order_status
  ) then
    v_next := 'confirmed'::public.order_status;
  elsif exists (
    select 1 from public.order_fulfilments f
    where f.order_id = p_order_id and f.status = 'processing'::public.order_status
  ) then
    v_next := 'processing'::public.order_status;
  elsif exists (
    select 1 from public.order_fulfilments f
    where f.order_id = p_order_id and f.status = 'ready_for_delivery'::public.order_status
  ) then
    v_next := 'ready_for_delivery'::public.order_status;
  elsif exists (
    select 1 from public.order_fulfilments f
    where f.order_id = p_order_id and f.status = 'shipped'::public.order_status
  ) then
    v_next := 'shipped'::public.order_status;
  else
    v_next := 'delivered'::public.order_status;
  end if;

  update public.orders o
  set status = v_next,
      cancelled_at = case
        when v_next = 'cancelled'::public.order_status then coalesce(o.cancelled_at, now())
        else null
      end
  where o.id = p_order_id;
end;
$$
;
revoke all on function public.refresh_order_status(uuid) from public, anon, authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- Cart RPCs (authenticated customer, own cart only)
-- ----------------------------------------------------------------------------
create or replace function public.cart_add_item(p_product_id uuid, p_quantity integer default 1)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_cart_id uuid;
  v_stock integer;
  v_status public.product_status;
  v_shop_status public.shop_status;
  v_existing integer;
  v_new_qty integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_product_id is null then
    raise exception 'Product is required' using errcode = 'P0001';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then
    raise exception 'Quantity must be between 1 and 99' using errcode = 'P0001';
  end if;

  select p.stock_quantity, p.status, s.status
    into v_stock, v_status, v_shop_status
  from public.products p
  join public.shops s on s.id = p.shop_id
  where p.id = p_product_id
  for share of p;

  if not found then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;

  if v_status <> 'published'::public.product_status
     or v_shop_status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
    raise exception 'This product is currently unavailable' using errcode = 'P0001';
  end if;

  if v_stock < 1 then
    raise exception 'This product is out of stock' using errcode = 'P0001';
  end if;

  v_cart_id := public.ensure_current_user_cart();

  select ci.quantity into v_existing
  from public.cart_items ci
  where ci.cart_id = v_cart_id and ci.product_id = p_product_id;

  v_new_qty := coalesce(v_existing, 0) + p_quantity;

  if v_new_qty > 99 then
    raise exception 'You can add up to 99 units of a product' using errcode = 'P0001';
  end if;
  if v_new_qty > v_stock then
    raise exception 'Only % item(s) of this product are in stock', v_stock using errcode = 'P0001';
  end if;

  insert into public.cart_items (cart_id, product_id, quantity)
  values (v_cart_id, p_product_id, v_new_qty)
  on conflict (cart_id, product_id) do update
    set quantity = excluded.quantity,
        selected = true;

  return v_new_qty;
end;
$$
;
create or replace function public.cart_set_item_quantity(p_product_id uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_cart_id uuid;
  v_stock integer;
  v_status public.product_status;
  v_shop_status public.shop_status;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_product_id is null then
    raise exception 'Product is required' using errcode = 'P0001';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 99 then
    raise exception 'Quantity must be between 1 and 99' using errcode = 'P0001';
  end if;

  select c.id into v_cart_id
  from public.carts c
  where c.user_id = v_user_id;

  if v_cart_id is null then
    raise exception 'Cart item not found' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.cart_items ci
    where ci.cart_id = v_cart_id and ci.product_id = p_product_id
  ) then
    raise exception 'Cart item not found' using errcode = 'P0001';
  end if;

  select p.stock_quantity, p.status, s.status
    into v_stock, v_status, v_shop_status
  from public.products p
  join public.shops s on s.id = p.shop_id
  where p.id = p_product_id
  for share of p;

  if not found then
    raise exception 'This product is currently unavailable' using errcode = 'P0001';
  end if;
  if v_status <> 'published'::public.product_status
     or v_shop_status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
    raise exception 'This product is currently unavailable' using errcode = 'P0001';
  end if;
  if p_quantity > v_stock then
    raise exception 'Only % item(s) of this product are in stock', v_stock using errcode = 'P0001';
  end if;

  update public.cart_items ci
  set quantity = p_quantity
  where ci.cart_id = v_cart_id and ci.product_id = p_product_id;

  if not found then
    raise exception 'Cart item not found' using errcode = 'P0001';
  end if;
end;
$$
;
create or replace function public.cart_set_item_selected(p_product_id uuid, p_selected boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_product_id is null or p_selected is null then
    raise exception 'Product and selection state are required' using errcode = 'P0001';
  end if;

  update public.cart_items ci
  set selected = p_selected
  from public.carts c
  where ci.cart_id = c.id
    and c.user_id = v_user_id
    and ci.product_id = p_product_id;

  if not found then
    raise exception 'Cart item not found' using errcode = 'P0001';
  end if;
end;
$$
;
create or replace function public.cart_remove_item(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_product_id is null then
    return;
  end if;

  delete from public.cart_items ci
  using public.carts c
  where ci.cart_id = c.id
    and c.user_id = v_user_id
    and ci.product_id = p_product_id;
end;
$$
;
create or replace function public.cart_clear()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  delete from public.cart_items ci
  using public.carts c
  where ci.cart_id = c.id
    and c.user_id = v_user_id;
end;
$$
;
-- Safe guest-cart merge after sign-in/registration/email confirmation.
-- Accepts a JSON array of { product_id, quantity } supplied from the signed
-- guest cookie. Invalid, unavailable, archived/suspended or over-stock lines
-- are skipped; quantities are capped to 99 and live stock. Items already in
-- the customer's persisted cart are summed and capped the same way.
create or replace function public.cart_merge_items(p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_item jsonb;
  v_pid_text text;
  v_pid uuid;
  v_qty numeric;
  v_stock integer;
  v_status public.product_status;
  v_shop_status public.shop_status;
  v_existing integer;
  v_desired integer;
  v_cart_id uuid;
  v_merged integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Cart items must be a JSON array' using errcode = 'P0001';
  end if;
  if jsonb_array_length(p_items) > 100 then
    raise exception 'Cart items payload is too large' using errcode = 'P0001';
  end if;

  v_cart_id := public.ensure_current_user_cart();

  for v_item in select value from jsonb_array_elements(p_items) loop
    if jsonb_typeof(v_item) <> 'object' then
      continue;
    end if;

    v_pid_text := v_item->>'product_id';
    if v_pid_text is null
       or v_pid_text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      continue;
    end if;
    if jsonb_typeof(v_item->'quantity') <> 'number' then
      continue;
    end if;

    v_qty := (v_item->>'quantity')::numeric;
    if v_qty <> trunc(v_qty) or v_qty < 1 or v_qty > 99 then
      continue;
    end if;

    v_pid := v_pid_text::uuid;

    select p.stock_quantity, p.status, s.status
      into v_stock, v_status, v_shop_status
    from public.products p
    join public.shops s on s.id = p.shop_id
    where p.id = v_pid
    for share of p;

    if not found then
      continue;
    end if;
    if v_status <> 'published'::public.product_status
       or v_shop_status not in ('approved'::public.shop_status, 'active'::public.shop_status)
       or v_stock < 1 then
      continue;
    end if;

    select ci.quantity into v_existing
    from public.cart_items ci
    where ci.cart_id = v_cart_id and ci.product_id = v_pid;

    v_desired := least(coalesce(v_existing, 0) + v_qty::integer, 99, v_stock);
    if v_desired < 1 then
      continue;
    end if;

    insert into public.cart_items (cart_id, product_id, quantity)
    values (v_cart_id, v_pid, v_desired)
    on conflict (cart_id, product_id) do update
      set quantity = excluded.quantity,
          selected = true;

    v_merged := v_merged + 1;
  end loop;

  return v_merged;
end;
$$
;
-- Self-scoped read of the signed-in customer's cart with product and shop
-- display/availability fields. SECURITY DEFINER so a customer can still see a
-- cart line whose product was archived, suspended or unpublished (shown as
-- unavailable and blocked from checkout) without exposing other shops' drafts.
create or replace function public.get_my_cart()
returns table (
  product_id uuid,
  quantity integer,
  selected boolean,
  product_name text,
  product_price_rwf integer,
  stock_quantity integer,
  product_status public.product_status,
  shop_id uuid,
  shop_name text,
  shop_slug text,
  shop_status public.shop_status,
  added_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    ci.product_id,
    ci.quantity,
    ci.selected,
    p.name,
    p.price_rwf,
    p.stock_quantity,
    p.status,
    s.id,
    s.name,
    s.slug,
    s.status,
    ci.created_at
  from public.carts c
  join public.cart_items ci on ci.cart_id = c.id
  join public.products p on p.id = ci.product_id
  join public.shops s on s.id = p.shop_id
  where c.user_id = auth.uid()
  order by ci.created_at asc, ci.product_id asc;
$$
;
revoke all on function public.get_my_cart() from public, anon, authenticated, service_role
;
grant execute on function public.get_my_cart() to authenticated, service_role
;
revoke all on function public.cart_add_item(uuid, integer) from public, anon, authenticated, service_role
;
revoke all on function public.cart_set_item_quantity(uuid, integer) from public, anon, authenticated, service_role
;
revoke all on function public.cart_set_item_selected(uuid, boolean) from public, anon, authenticated, service_role
;
revoke all on function public.cart_remove_item(uuid) from public, anon, authenticated, service_role
;
revoke all on function public.cart_clear() from public, anon, authenticated, service_role
;
revoke all on function public.cart_merge_items(jsonb) from public, anon, authenticated, service_role
;
grant execute on function public.cart_add_item(uuid, integer) to authenticated, service_role
;
grant execute on function public.cart_set_item_quantity(uuid, integer) to authenticated, service_role
;
grant execute on function public.cart_set_item_selected(uuid, boolean) to authenticated, service_role
;
grant execute on function public.cart_remove_item(uuid) to authenticated, service_role
;
grant execute on function public.cart_clear() to authenticated, service_role
;
grant execute on function public.cart_merge_items(jsonb) to authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- place_order: atomic multi-vendor checkout
--
-- Creates one parent order, one order_fulfilment per shop in the selected
-- cart lines, immutable order_items snapshots and the initial status history.
-- Prices, product names, SKUs and shop IDs come from the database only.
-- ----------------------------------------------------------------------------
create or replace function public.place_order(
  p_idempotency_key uuid,
  p_contact_name text,
  p_contact_email text,
  p_contact_phone text,
  p_delivery_district text,
  p_delivery_sector text,
  p_delivery_address text,
  p_delivery_notes text default null
)
returns table (order_id uuid, order_number text, replayed boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_cart_id uuid;
  v_existing_order_id uuid;
  v_existing_order_number text;
  v_name text;
  v_email text;
  v_phone text;
  v_district text;
  v_sector text;
  v_address text;
  v_notes text;
  v_line record;
  v_item_count integer := 0;
  v_total_qty bigint := 0;
  v_subtotal bigint := 0;
  v_order_id uuid;
  v_order_number text;
  v_fulfilment_count integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_idempotency_key is null then
    raise exception 'An idempotency key is required to place an order' using errcode = 'P0001';
  end if;

  -- Normalise and validate delivery/contact input (server-side authority).
  v_name := btrim(coalesce(p_contact_name, ''));
  v_email := lower(btrim(coalesce(p_contact_email, '')));
  v_phone := regexp_replace(coalesce(p_contact_phone, ''), '[\s\-()]', '', 'g');
  v_district := btrim(coalesce(p_delivery_district, ''));
  v_sector := nullif(btrim(coalesce(p_delivery_sector, '')), '');
  v_address := btrim(coalesce(p_delivery_address, ''));
  v_notes := nullif(btrim(coalesce(p_delivery_notes, '')), '');

  if char_length(v_name) < 2 or char_length(v_name) > 120 then
    raise exception 'Contact name must be between 2 and 120 characters' using errcode = 'P0001';
  end if;
  if char_length(v_email) < 6 or char_length(v_email) > 254
     or v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid contact email address' using errcode = 'P0001';
  end if;
  if v_phone !~ '^\+?[0-9]{7,15}$' then
    raise exception 'Enter a valid contact phone number (7 to 15 digits, optional +)' using errcode = 'P0001';
  end if;
  if v_district not in (
    'Gasabo', 'Kicukiro', 'Nyarugenge',
    'Gisagara', 'Huye', 'Kamonyi', 'Muhanga', 'Nyamagabe', 'Nyanza',
    'Nyaruguru', 'Ruhango',
    'Karongi', 'Ngororero', 'Nyabihu', 'Nyamasheke', 'Rubavu', 'Rusizi',
    'Rutsiro',
    'Burera', 'Gakenke', 'Gicumbi', 'Musanze', 'Rulindo',
    'Bugesera', 'Gatsibo', 'Kayonza', 'Kirehe', 'Ngoma', 'Nyagatare',
    'Rwamagana'
  ) then
    raise exception 'Select a valid delivery district in Rwanda' using errcode = 'P0001';
  end if;
  if v_sector is not null and (char_length(v_sector) < 2 or char_length(v_sector) > 80) then
    raise exception 'Delivery sector must be between 2 and 80 characters' using errcode = 'P0001';
  end if;
  if char_length(v_address) < 5 or char_length(v_address) > 300 then
    raise exception 'Delivery address must be between 5 and 300 characters' using errcode = 'P0001';
  end if;
  if v_notes is not null and char_length(v_notes) > 500 then
    raise exception 'Delivery notes must be 500 characters or fewer' using errcode = 'P0001';
  end if;

  -- Serialise checkout per customer by locking the cart row. A concurrent
  -- duplicate submit waits here, then finds the original order below.
  select c.id into v_cart_id
  from public.carts c
  where c.user_id = v_user_id
  for update;

  if v_cart_id is null then
    raise exception 'Your cart is empty' using errcode = 'P0001';
  end if;

  select o.id, o.order_number
    into v_existing_order_id, v_existing_order_number
  from public.orders o
  where o.customer_id = v_user_id
    and o.idempotency_key = p_idempotency_key;

  if v_existing_order_id is not null then
    return query
      select v_existing_order_id, v_existing_order_number, true;
    return;
  end if;

  -- Lock every selected product in ascending id order before validating, so
  -- concurrent checkouts for the same product serialise instead of overselling.
  perform 1
  from public.products p
  join public.cart_items ci on ci.product_id = p.id
  where ci.cart_id = v_cart_id
    and ci.selected = true
  order by p.id
  for update of p;

  -- Validate every selected line against live product/shop state and stock.
  for v_line in
    select
      ci.product_id,
      ci.quantity,
      p.name,
      p.price_rwf,
      p.stock_quantity,
      p.status as product_status,
      s.name as shop_name,
      s.status as shop_status
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    join public.shops s on s.id = p.shop_id
    where ci.cart_id = v_cart_id
      and ci.selected = true
    order by p.id
  loop
    v_item_count := v_item_count + 1;

    if v_line.product_status <> 'published'::public.product_status then
      raise exception 'Product "%" is no longer available', v_line.name using errcode = 'P0001';
    end if;
    if v_line.shop_status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
      raise exception 'Shop "%" is not currently accepting orders', v_line.shop_name using errcode = 'P0001';
    end if;
    if v_line.price_rwf < 1 or v_line.price_rwf > 1000000000 then
      raise exception 'Product "%" does not have a valid price', v_line.name using errcode = 'P0001';
    end if;
    if v_line.quantity < 1 or v_line.quantity > 99 then
      raise exception 'Invalid quantity for "%"', v_line.name using errcode = 'P0001';
    end if;
    if v_line.stock_quantity < v_line.quantity then
      if v_line.stock_quantity < 1 then
        raise exception 'Product "%" is out of stock', v_line.name using errcode = 'P0001';
      end if;
      raise exception 'Only % item(s) of "%" are in stock', v_line.stock_quantity, v_line.name using errcode = 'P0001';
    end if;

    v_subtotal := v_subtotal + (v_line.price_rwf::bigint * v_line.quantity);
    v_total_qty := v_total_qty + v_line.quantity;

    if v_subtotal > 1000000000 then
      raise exception 'Order total exceeds the maximum supported amount' using errcode = 'P0001';
    end if;
    if v_total_qty > 100000 then
      raise exception 'Order quantity exceeds the maximum supported amount' using errcode = 'P0001';
    end if;
    if v_item_count > 100 then
      raise exception 'An order cannot contain more than 100 lines' using errcode = 'P0001';
    end if;
  end loop;

  if v_item_count = 0 then
    raise exception 'Select at least one item in your cart before checking out' using errcode = 'P0001';
  end if;

  begin
    insert into public.orders as new_order (
      customer_id,
      subtotal_rwf,
      delivery_fee_rwf,
      total_rwf,
      contact_name,
      contact_email,
      contact_phone,
      delivery_district,
      delivery_sector,
      delivery_address,
      delivery_notes,
      idempotency_key
    )
    values (
      v_user_id,
      v_subtotal::integer,
      0,
      v_subtotal::integer,
      v_name,
      v_email,
      v_phone,
      v_district,
      v_sector,
      v_address,
      v_notes,
      p_idempotency_key
    )
    returning new_order.id, new_order.order_number into v_order_id, v_order_number;

    -- One fulfilment order per shop (multi-vendor split).
    insert into public.order_fulfilments (
      order_id,
      order_number,
      shop_id,
      shop_name,
      subtotal_rwf,
      total_quantity
    )
    select
      v_order_id,
      v_order_number,
      s.id,
      s.name,
      (sum(p.price_rwf::bigint * ci.quantity))::integer,
      (sum(ci.quantity))::integer
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    join public.shops s on s.id = p.shop_id
    where ci.cart_id = v_cart_id
      and ci.selected = true
    group by s.id, s.name;

    get diagnostics v_fulfilment_count = row_count;

    if v_fulfilment_count < 1 then
      raise exception 'Select at least one item in your cart before checking out' using errcode = 'P0001';
    end if;

    -- Immutable item snapshots (price/name from the database row).
    insert into public.order_items (
      order_id,
      fulfilment_id,
      shop_id,
      product_id,
      product_name,
      product_sku,
      unit_price_rwf,
      quantity,
      line_total_rwf
    )
    select
      v_order_id,
      f.id,
      p.shop_id,
      p.id,
      p.name,
      p.sku,
      p.price_rwf,
      ci.quantity,
      p.price_rwf * ci.quantity
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    join public.order_fulfilments f
      on f.order_id = v_order_id and f.shop_id = p.shop_id
    where ci.cart_id = v_cart_id
      and ci.selected = true
    order by p.id;

    -- Decrement stock atomically. Product rows are already locked and were
    -- validated above; the guard keeps the invariant even if that changes.
    for v_line in
      select ci.product_id, ci.quantity, p.name, p.stock_quantity
      from public.cart_items ci
      join public.products p on p.id = ci.product_id
      where ci.cart_id = v_cart_id
        and ci.selected = true
      order by ci.product_id
    loop
      update public.products p
      set stock_quantity = p.stock_quantity - v_line.quantity
      where p.id = v_line.product_id
        and p.stock_quantity >= v_line.quantity;

      if not found then
        raise exception 'Stock for "%" changed while placing the order. Please review your cart and try again.', v_line.name
          using errcode = 'P0001';
      end if;
    end loop;

    -- Initial status history row per shop fulfilment.
    insert into public.order_status_history (
      order_id,
      fulfilment_id,
      shop_id,
      from_status,
      to_status,
      actor_id,
      actor_role,
      note
    )
    select
      f.order_id,
      f.id,
      f.shop_id,
      null,
      'pending'::public.order_status,
      v_user_id,
      'customer',
      'Order placed'
    from public.order_fulfilments f
    where f.order_id = v_order_id;

    -- Remove only the ordered (selected) lines from the cart.
    delete from public.cart_items ci
    where ci.cart_id = v_cart_id
      and ci.selected = true;

    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (
      v_user_id,
      'order.placed',
      'order',
      v_order_id,
      jsonb_build_object(
        'order_number', v_order_number,
        'total_rwf', v_subtotal::integer,
        'shop_count', v_fulfilment_count,
        'line_count', v_item_count,
        'total_quantity', v_total_qty::integer
      )
    );
  exception
    when unique_violation then
      -- Only the idempotency constraint is expected here (for example a
      -- concurrent replay that raced past the cart lock). Return the original.
      select o.id, o.order_number
        into v_existing_order_id, v_existing_order_number
      from public.orders o
      where o.customer_id = v_user_id
        and o.idempotency_key = p_idempotency_key;

      if v_existing_order_id is not null then
        return query
          select v_existing_order_id, v_existing_order_number, true;
        return;
      end if;
      raise;
  end;

  return query
    select v_order_id, v_order_number, false;
end;
$$
;
revoke all on function public.place_order(uuid, text, text, text, text, text, text, text)
  from public, anon, authenticated, service_role
;
grant execute on function public.place_order(uuid, text, text, text, text, text, text, text)
  to authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- get_seller_order_header: minimal order/contact/delivery header for a shop
-- member whose shop has a fulfilment in the order. Parent totals, sibling
-- shops and payment fields are intentionally excluded.
-- ----------------------------------------------------------------------------
create or replace function public.get_seller_order_header(p_order_id uuid)
returns table (
  order_id uuid,
  order_number text,
  placed_at timestamptz,
  contact_name text,
  contact_email text,
  contact_phone text,
  delivery_district text,
  delivery_sector text,
  delivery_address text,
  delivery_notes text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    o.id,
    o.order_number,
    o.placed_at,
    o.contact_name,
    o.contact_email,
    o.contact_phone,
    o.delivery_district,
    o.delivery_sector,
    o.delivery_address,
    o.delivery_notes
  from public.orders o
  where o.id = p_order_id
    and exists (
      select 1
      from public.order_fulfilments f
      where f.order_id = o.id
        and public.current_user_is_shop_member(f.shop_id)
    );
$$
;
revoke all on function public.get_seller_order_header(uuid) from public, anon, authenticated, service_role
;
grant execute on function public.get_seller_order_header(uuid) to authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- update_fulfilment_status: seller-driven forward fulfilment transitions.
-- Matrix:
--   pending -> confirmed -> processing -> ready_for_delivery -> shipped -> delivered
-- Cancellation is handled only by cancel_order_fulfilment() (reason + stock
-- restoration). Sellers can never set status to cancelled or touch payment.
-- ----------------------------------------------------------------------------
create or replace function public.update_fulfilment_status(
  p_fulfilment_id uuid,
  p_new_status public.order_status,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_fulfilment public.order_fulfilments%rowtype;
  v_note text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_fulfilment_id is null or p_new_status is null then
    raise exception 'Fulfilment and new status are required' using errcode = 'P0001';
  end if;

  v_note := nullif(btrim(coalesce(p_note, '')), '');
  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Status note must be 500 characters or fewer' using errcode = 'P0001';
  end if;

  select f.* into v_fulfilment
  from public.order_fulfilments f
  where f.id = p_fulfilment_id
  for update;

  if not found then
    raise exception 'Order fulfilment not found' using errcode = 'P0002';
  end if;

  if not public.current_user_can_manage_shop_orders(v_fulfilment.shop_id) then
    raise exception 'You are not authorized to manage orders for this shop' using errcode = '42501';
  end if;

  if v_fulfilment.status = 'cancelled'::public.order_status then
    raise exception 'Cancelled fulfilments cannot be updated' using errcode = 'P0001';
  end if;
  if v_fulfilment.status = 'delivered'::public.order_status then
    raise exception 'Delivered fulfilments cannot be updated' using errcode = 'P0001';
  end if;

  if not (
    (v_fulfilment.status = 'pending'::public.order_status and p_new_status = 'confirmed'::public.order_status)
    or (v_fulfilment.status = 'confirmed'::public.order_status and p_new_status = 'processing'::public.order_status)
    or (v_fulfilment.status = 'processing'::public.order_status and p_new_status = 'ready_for_delivery'::public.order_status)
    or (v_fulfilment.status = 'ready_for_delivery'::public.order_status and p_new_status = 'shipped'::public.order_status)
    or (v_fulfilment.status = 'shipped'::public.order_status and p_new_status = 'delivered'::public.order_status)
  ) then
    raise exception 'Invalid order status transition from % to %', v_fulfilment.status, p_new_status
      using errcode = 'P0001';
  end if;

  update public.order_fulfilments f
  set status = p_new_status,
      status_changed_at = now()
  where f.id = p_fulfilment_id;

  insert into public.order_status_history (
    order_id,
    fulfilment_id,
    shop_id,
    from_status,
    to_status,
    actor_id,
    actor_role,
    note
  )
  values (
    v_fulfilment.order_id,
    p_fulfilment_id,
    v_fulfilment.shop_id,
    v_fulfilment.status,
    p_new_status,
    v_user_id,
    'seller',
    v_note
  );

  perform public.refresh_order_status(v_fulfilment.order_id);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_user_id,
    'order.fulfilment_status_changed',
    'order_fulfilment',
    p_fulfilment_id,
    jsonb_build_object(
      'order_id', v_fulfilment.order_id,
      'order_number', v_fulfilment.order_number,
      'shop_id', v_fulfilment.shop_id,
      'from_status', v_fulfilment.status::text,
      'to_status', p_new_status::text,
      'note', v_note
    )
  );
end;
$$
;
revoke all on function public.update_fulfilment_status(uuid, public.order_status, text)
  from public, anon, authenticated, service_role
;
grant execute on function public.update_fulfilment_status(uuid, public.order_status, text)
  to authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- cancel_order_fulfilment: cancel one shop's fulfilment with a required
-- reason and restore that shop's stock. Sibling fulfilments and the parent
-- order are never auto-cancelled. Allowed statuses:
--   customer (order owner): pending, confirmed
--   seller (shop owner/manager): pending, confirmed, processing, ready_for_delivery
-- ----------------------------------------------------------------------------
create or replace function public.cancel_order_fulfilment(
  p_fulfilment_id uuid,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_fulfilment public.order_fulfilments%rowtype;
  v_reason text;
  v_is_customer boolean;
  v_is_seller boolean;
  v_actor_role text;
  v_item record;
  v_restored_quantity integer := 0;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_fulfilment_id is null then
    raise exception 'Fulfilment is required' using errcode = 'P0001';
  end if;

  v_reason := btrim(coalesce(p_reason, ''));
  if char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A cancellation reason between 5 and 500 characters is required' using errcode = 'P0001';
  end if;

  select f.* into v_fulfilment
  from public.order_fulfilments f
  where f.id = p_fulfilment_id
  for update;

  if not found then
    raise exception 'Order fulfilment not found' using errcode = 'P0002';
  end if;

  v_is_customer := public.current_user_owns_order(v_fulfilment.order_id);
  v_is_seller := public.current_user_can_manage_shop_orders(v_fulfilment.shop_id);

  if not v_is_customer and not v_is_seller then
    raise exception 'You are not authorized to cancel this fulfilment' using errcode = '42501';
  end if;

  if v_fulfilment.status = 'cancelled'::public.order_status then
    raise exception 'This fulfilment is already cancelled' using errcode = 'P0001';
  end if;
  if v_fulfilment.status = 'delivered'::public.order_status then
    raise exception 'Delivered fulfilments cannot be cancelled' using errcode = 'P0001';
  end if;

  if v_is_customer
     and v_fulfilment.status in ('pending'::public.order_status, 'confirmed'::public.order_status) then
    v_actor_role := 'customer';
  elsif v_is_seller
     and v_fulfilment.status in (
       'pending'::public.order_status,
       'confirmed'::public.order_status,
       'processing'::public.order_status,
       'ready_for_delivery'::public.order_status
     ) then
    v_actor_role := 'seller';
  else
    raise exception 'This fulfilment can no longer be cancelled in its current status (%)', v_fulfilment.status
      using errcode = 'P0001';
  end if;

  -- Restore stock for this fulfilment's lines, ordered by product id to match
  -- the lock order used by place_order() and avoid deadlocks.
  for v_item in
    select oi.product_id, oi.quantity
    from public.order_items oi
    where oi.fulfilment_id = p_fulfilment_id
      and oi.product_id is not null
    order by oi.product_id
  loop
    update public.products p
    set stock_quantity = least(p.stock_quantity + v_item.quantity, 1000000000)
    where p.id = v_item.product_id;

    v_restored_quantity := v_restored_quantity + v_item.quantity;
  end loop;

  update public.order_fulfilments f
  set status = 'cancelled'::public.order_status,
      cancellation_reason = v_reason,
      cancelled_by = v_user_id,
      cancelled_at = now(),
      status_changed_at = now()
  where f.id = p_fulfilment_id;

  insert into public.order_status_history (
    order_id,
    fulfilment_id,
    shop_id,
    from_status,
    to_status,
    actor_id,
    actor_role,
    note
  )
  values (
    v_fulfilment.order_id,
    p_fulfilment_id,
    v_fulfilment.shop_id,
    v_fulfilment.status,
    'cancelled'::public.order_status,
    v_user_id,
    v_actor_role,
    v_reason
  );

  perform public.refresh_order_status(v_fulfilment.order_id);

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    v_user_id,
    'order.fulfilment_cancelled',
    'order_fulfilment',
    p_fulfilment_id,
    jsonb_build_object(
      'order_id', v_fulfilment.order_id,
      'order_number', v_fulfilment.order_number,
      'shop_id', v_fulfilment.shop_id,
      'from_status', v_fulfilment.status::text,
      'actor_role', v_actor_role,
      'reason', v_reason,
      'restored_quantity', v_restored_quantity
    )
  );
end;
$$
;
revoke all on function public.cancel_order_fulfilment(uuid, text)
  from public, anon, authenticated, service_role
;
grant execute on function public.cancel_order_fulfilment(uuid, text)
  to authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- record_verified_payment: future provider-independent payment boundary.
-- Only a trusted server-side integration (service_role) may call this after
-- independently verifying a provider callback/query. It is idempotent per
-- (provider, provider_reference) and marks the parent order paid only when
-- the verified amount equals the order total. Phase 4 application code never
-- invokes it, and no customer/seller role can execute it.
-- ----------------------------------------------------------------------------
create or replace function public.record_verified_payment(
  p_order_id uuid,
  p_provider public.payment_provider,
  p_provider_reference text,
  p_amount_rwf integer,
  p_metadata jsonb default '{}'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_reference text;
  v_transaction_id uuid;
begin
  if p_order_id is null or p_provider is null then
    raise exception 'Order and payment provider are required' using errcode = 'P0001';
  end if;

  v_reference := btrim(coalesce(p_provider_reference, ''));
  if char_length(v_reference) < 3 or char_length(v_reference) > 128 then
    raise exception 'Provider reference must be between 3 and 128 characters' using errcode = 'P0001';
  end if;
  if p_amount_rwf is null or p_amount_rwf < 1 then
    raise exception 'Payment amount must be a positive integer' using errcode = 'P0001';
  end if;
  if p_metadata is null or jsonb_typeof(p_metadata) <> 'object' then
    raise exception 'Payment metadata must be a JSON object' using errcode = 'P0001';
  end if;

  select o.* into v_order
  from public.orders o
  where o.id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.status = 'cancelled'::public.order_status then
    raise exception 'Cancelled orders cannot be paid' using errcode = 'P0001';
  end if;

  select pt.id into v_transaction_id
  from public.payment_transactions pt
  where pt.provider = p_provider
    and pt.provider_reference = v_reference;

  if v_transaction_id is not null then
    -- Idempotent replay of the exact same verified payment.
    if exists (
      select 1 from public.payment_transactions pt
      where pt.id = v_transaction_id
        and pt.order_id = p_order_id
        and pt.amount_rwf = p_amount_rwf
        and pt.status = 'succeeded'::public.payment_transaction_status
    ) then
      return v_transaction_id;
    end if;
    raise exception 'This provider reference is already recorded for another payment' using errcode = 'P0001';
  end if;

  if p_amount_rwf <> v_order.total_rwf then
    raise exception 'Payment amount does not match the order total' using errcode = 'P0001';
  end if;
  if v_order.payment_status = 'paid'::public.payment_status then
    raise exception 'Order is already marked as paid' using errcode = 'P0001';
  end if;

  begin
    insert into public.payment_transactions (
      order_id,
      customer_id,
      provider,
      provider_reference,
      amount_rwf,
      status,
      metadata,
      completed_at
    )
    values (
      p_order_id,
      v_order.customer_id,
      p_provider,
      v_reference,
      p_amount_rwf,
      'succeeded'::public.payment_transaction_status,
      p_metadata,
      now()
    )
    returning id into v_transaction_id;
  exception
    when unique_violation then
      raise exception 'This provider reference is already recorded for another payment' using errcode = 'P0001';
  end;

  update public.orders o
  set payment_status = 'paid'::public.payment_status
  where o.id = p_order_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    null,
    'order.payment_recorded',
    'order',
    p_order_id,
    jsonb_build_object(
      'order_number', v_order.order_number,
      'provider', p_provider::text,
      'provider_reference', v_reference,
      'amount_rwf', p_amount_rwf,
      'transaction_id', v_transaction_id
    )
  );

  return v_transaction_id;
end;
$$
;
revoke all on function public.record_verified_payment(uuid, public.payment_provider, text, integer, jsonb)
  from public, anon, authenticated
;
grant execute on function public.record_verified_payment(uuid, public.payment_provider, text, integer, jsonb)
  to service_role