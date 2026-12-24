-- ============================================================================
-- Weitrade PHASE 4 (Stage 1): shopping cart and order management
-- Payments are intentionally deferred: payment_status defaults to 'unpaid' and
-- no RPC ever marks an order paid. Cancellation restores reserved stock.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enums
-- ----------------------------------------------------------------------------
create type public.order_status as enum (
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'
);

create type public.payment_status as enum (
  'unpaid', 'refunded'
);

-- ----------------------------------------------------------------------------
-- carts: one active cart per authenticated customer
-- ----------------------------------------------------------------------------
create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger carts_set_updated_at
  before update on public.carts
  for each row execute function public.set_updated_at();

create table public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  quantity integer not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cart_items_quantity_range check (quantity between 1 and 1000),
  constraint cart_items_cart_product_unique unique (cart_id, product_id)
);

create index cart_items_cart_idx on public.cart_items (cart_id);
create index cart_items_product_idx on public.cart_items (product_id);

create trigger cart_items_set_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- orders
-- ----------------------------------------------------------------------------
create sequence if not exists public.order_number_seq start 1000;

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('WT-' || to_char(now(), 'YYYYMMDD') || '-' || lpad(nextval('public.order_number_seq')::text, 5, '0')),
  customer_id uuid not null references auth.users (id) on delete restrict,
  shop_id uuid not null references public.shops (id) on delete restrict,
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  idempotency_key uuid not null,
  contact_name text not null,
  contact_email text not null,
  contact_phone text,
  delivery_address text not null,
  delivery_notes text,
  subtotal_rwf integer not null,
  total_rwf integer not null,
  cancellation_reason text,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_contact_name_length check (char_length(btrim(contact_name)) between 2 and 120),
  constraint orders_contact_email_format check (contact_email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  constraint orders_delivery_address_length check (char_length(btrim(delivery_address)) between 5 and 500),
  constraint orders_totals_non_negative check (subtotal_rwf >= 0 and total_rwf >= 0),
  constraint orders_customer_idempotency_unique unique (customer_id, idempotency_key)
);

create index orders_customer_idx on public.orders (customer_id, created_at desc);
create index orders_shop_idx on public.orders (shop_id, created_at desc);
create index orders_status_idx on public.orders (status);

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  shop_id uuid not null references public.shops (id) on delete restrict,
  product_name text not null,
  unit_price_rwf integer not null,
  quantity integer not null,
  line_total_rwf integer not null,
  created_at timestamptz not null default now(),
  constraint order_items_quantity_range check (quantity between 1 and 1000),
  constraint order_items_price_non_negative check (unit_price_rwf >= 0 and line_total_rwf >= 0)
);

create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);

-- ----------------------------------------------------------------------------
-- RLS
-- ----------------------------------------------------------------------------
alter table public.carts enable row level security;
alter table public.cart_items enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

create policy "Carts: owner can read" on public.carts for select to authenticated using (user_id = auth.uid());
create policy "Carts: owner can insert" on public.carts for insert to authenticated with check (user_id = auth.uid());
create policy "Carts: owner can update" on public.carts for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "Carts: owner can delete" on public.carts for delete to authenticated using (user_id = auth.uid());

create policy "Cart items: owner can read" on public.cart_items for select to authenticated using (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid()));
create policy "Cart items: owner can insert" on public.cart_items for insert to authenticated with check (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid()));
create policy "Cart items: owner can update" on public.cart_items for update to authenticated using (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid())) with check (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid()));
create policy "Cart items: owner can delete" on public.cart_items for delete to authenticated using (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = auth.uid()));

create policy "Orders: customer can read own" on public.orders for select to authenticated using (customer_id = auth.uid());
create policy "Orders: seller can read shop orders" on public.orders for select to authenticated using (public.current_user_can_manage_shop(shop_id));
create policy "Orders: admin can read all" on public.orders for select to authenticated using (public.current_user_is_aal2_admin());

create policy "Order items: customer can read own" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_items.order_id and o.customer_id = auth.uid()));
create policy "Order items: seller can read shop order items" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_items.order_id and public.current_user_can_manage_shop(o.shop_id)));
create policy "Order items: admin can read all" on public.order_items for select to authenticated using (public.current_user_is_aal2_admin());

-- ----------------------------------------------------------------------------
-- Grants (minimum; writes go through RPCs)
-- ----------------------------------------------------------------------------
revoke all on table public.carts from public, anon, authenticated;
revoke all on table public.cart_items from public, anon, authenticated;
revoke all on table public.orders from public, anon, authenticated;
revoke all on table public.order_items from public, anon, authenticated;

grant select, insert, update, delete on table public.carts to authenticated;
grant select, insert, update, delete on table public.cart_items to authenticated;
grant select on table public.orders to authenticated;
grant select on table public.order_items to authenticated;
grant all on table public.carts to service_role;
grant all on table public.cart_items to service_role;
grant all on table public.orders to service_role;
grant all on table public.order_items to service_role;

-- ----------------------------------------------------------------------------
-- Helper: ensure cart exists for caller
-- ----------------------------------------------------------------------------
create or replace function public.get_or_create_cart()
returns public.carts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_cart from public.carts where user_id = auth.uid();
  if v_cart.id is null then
    insert into public.carts (user_id) values (auth.uid()) returning * into v_cart;
  end if;
  return v_cart;
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC: add to cart
-- ----------------------------------------------------------------------------
create or replace function public.add_to_cart(p_product_id uuid, p_quantity integer)
returns public.cart_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
  v_product public.products;
  v_shop public.shops;
  v_item public.cart_items;
  v_new_qty integer;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 1000 then
    raise exception 'Quantity must be between 1 and 1000' using errcode = '22023';
  end if;

  select * into v_product from public.products where id = p_product_id;
  if v_product.id is null then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;
  if v_product.status <> 'published'::public.product_status then
    raise exception 'Product is not available' using errcode = 'P0001';
  end if;

  select * into v_shop from public.shops where id = v_product.shop_id;
  if v_shop.id is null or v_shop.status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
    raise exception 'Shop is not available' using errcode = 'P0001';
  end if;

  if v_product.stock_quantity < p_quantity then
    raise exception 'Insufficient stock' using errcode = 'P0001';
  end if;

  v_cart := public.get_or_create_cart();

  select * into v_item from public.cart_items where cart_id = v_cart.id and product_id = p_product_id;
  if v_item.id is not null then
    v_new_qty := v_item.quantity + p_quantity;
    if v_new_qty > 1000 or v_new_qty > v_product.stock_quantity then
      raise exception 'Insufficient stock' using errcode = 'P0001';
    end if;
    update public.cart_items set quantity = v_new_qty where id = v_item.id returning * into v_item;
  else
    insert into public.cart_items (cart_id, product_id, quantity)
      values (v_cart.id, p_product_id, p_quantity)
      returning * into v_item;
  end if;

  return v_item;
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC: update cart item quantity (0 removes)
-- ----------------------------------------------------------------------------
create or replace function public.update_cart_item(p_product_id uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
  v_product public.products;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > 1000 then
    raise exception 'Quantity must be between 0 and 1000' using errcode = '22023';
  end if;

  select * into v_cart from public.carts where user_id = auth.uid();
  if v_cart.id is null then
    return;
  end if;

  if p_quantity = 0 then
    delete from public.cart_items where cart_id = v_cart.id and product_id = p_product_id;
    return;
  end if;

  select * into v_product from public.products where id = p_product_id;
  if v_product.id is null or v_product.status <> 'published'::public.product_status then
    raise exception 'Product is not available' using errcode = 'P0001';
  end if;
  if v_product.stock_quantity < p_quantity then
    raise exception 'Insufficient stock' using errcode = 'P0001';
  end if;

  update public.cart_items set quantity = p_quantity
    where cart_id = v_cart.id and product_id = p_product_id;
  if not found then
    raise exception 'Cart item not found' using errcode = 'P0002';
  end if;
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC: remove cart item
-- ----------------------------------------------------------------------------
create or replace function public.remove_cart_item(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_cart from public.carts where user_id = auth.uid();
  if v_cart.id is null then
    return;
  end if;
  delete from public.cart_items where cart_id = v_cart.id and product_id = p_product_id;
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC: clear cart
-- ----------------------------------------------------------------------------
create or replace function public.clear_cart()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_cart from public.carts where user_id = auth.uid();
  if v_cart.id is null then
    return;
  end if;
  delete from public.cart_items where cart_id = v_cart.id;
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC: checkout (creates one order per shop, decrements stock)
-- ----------------------------------------------------------------------------
create or replace function public.checkout(
  p_idempotency_key uuid,
  p_contact_name text,
  p_contact_email text,
  p_contact_phone text,
  p_delivery_address text,
  p_delivery_notes text
)
returns setof public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
  v_existing_count integer;
  v_item record;
  v_product public.products;
  v_shop public.shops;
  v_order public.orders;
  v_subtotal integer;
  v_shop_id uuid;
  v_shop_ids uuid[];
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_idempotency_key is null then
    raise exception 'Idempotency key required' using errcode = '22023';
  end if;

  -- Serialize concurrent checkouts that share an idempotency key so the
  -- unique constraint is not hit and the first result is reused.
  perform pg_advisory_xact_lock(hashtext(p_idempotency_key::text));
  if char_length(btrim(coalesce(p_contact_name, ''))) < 2 then
    raise exception 'Contact name is required' using errcode = '22023';
  end if;
  if p_contact_email is null or p_contact_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Valid contact email is required' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_delivery_address, ''))) < 5 then
    raise exception 'Delivery address is required' using errcode = '22023';
  end if;

  -- Idempotency: return existing orders for this key
  select count(*) into v_existing_count
    from public.orders where customer_id = auth.uid() and idempotency_key = p_idempotency_key;
  if v_existing_count > 0 then
    return query select * from public.orders where customer_id = auth.uid() and idempotency_key = p_idempotency_key;
    return;
  end if;

  select * into v_cart from public.carts where user_id = auth.uid();
  if v_cart.id is null then
    raise exception 'Cart is empty' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.cart_items where cart_id = v_cart.id) then
    raise exception 'Cart is empty' using errcode = 'P0001';
  end if;

  -- Collect distinct shop ids
  select array_agg(distinct p.shop_id) into v_shop_ids
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.cart_id = v_cart.id;

  -- Validate stock and shops first
  for v_item in
    select ci.product_id, ci.quantity from public.cart_items ci where ci.cart_id = v_cart.id
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    if v_product.id is null or v_product.status <> 'published'::public.product_status then
      raise exception 'A product in your cart is no longer available' using errcode = 'P0001';
    end if;
    select * into v_shop from public.shops where id = v_product.shop_id;
    if v_shop.id is null or v_shop.status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
      raise exception 'A shop in your cart is no longer available' using errcode = 'P0001';
    end if;
    if v_product.stock_quantity < v_item.quantity then
      raise exception 'Insufficient stock for a product in your cart' using errcode = 'P0001';
    end if;
  end loop;

  -- Create one order per shop
  foreach v_shop_id in array v_shop_ids loop
    -- compute subtotal for this shop
    select coalesce(sum(p.price_rwf * ci.quantity), 0) into v_subtotal
      from public.cart_items ci
      join public.products p on p.id = ci.product_id
      where ci.cart_id = v_cart.id and p.shop_id = v_shop_id;

    insert into public.orders (
      customer_id, shop_id, idempotency_key, contact_name, contact_email,
      contact_phone, delivery_address, delivery_notes, subtotal_rwf, total_rwf
    ) values (
      auth.uid(), v_shop_id, p_idempotency_key, btrim(p_contact_name), btrim(p_contact_email),
      nullif(btrim(coalesce(p_contact_phone, '')), ''), btrim(p_delivery_address),
      nullif(btrim(coalesce(p_delivery_notes, '')), ''), v_subtotal, v_subtotal
    ) returning * into v_order;

    -- order items + decrement stock
    for v_item in
      select ci.product_id, ci.quantity, p.price_rwf, p.name, p.shop_id
      from public.cart_items ci
      join public.products p on p.id = ci.product_id
      where ci.cart_id = v_cart.id and p.shop_id = v_shop_id
    loop
      insert into public.order_items (order_id, product_id, shop_id, product_name, unit_price_rwf, quantity, line_total_rwf)
        values (v_order.id, v_item.product_id, v_item.shop_id, v_item.name, v_item.price_rwf, v_item.quantity, v_item.price_rwf * v_item.quantity);

      update public.products
        set stock_quantity = stock_quantity - v_item.quantity
        where id = v_item.product_id;
    end loop;
  end loop;

  -- clear cart
  delete from public.cart_items where cart_id = v_cart.id;

  return query select * from public.orders where customer_id = auth.uid() and idempotency_key = p_idempotency_key;
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC: cancel order (customer, only pending/confirmed)
-- ----------------------------------------------------------------------------
create or replace function public.cancel_order(p_order_id uuid, p_reason text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.customer_id <> auth.uid() and not public.current_user_is_aal2_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if v_order.status not in ('pending'::public.order_status, 'confirmed'::public.order_status) then
    raise exception 'Order cannot be cancelled at this stage' using errcode = 'P0001';
  end if;

  -- restore stock
  update public.products p
    set stock_quantity = p.stock_quantity + oi.quantity
    from public.order_items oi
    where oi.order_id = v_order.id and oi.product_id = p.id;

  update public.orders
    set status = 'cancelled'::public.order_status,
        cancelled_at = now(),
        cancelled_by = auth.uid(),
        cancellation_reason = coalesce(v_reason, cancellation_reason)
    where id = v_order.id
    returning * into v_order;

  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- RPC: seller update order status (fulfilment)
-- ----------------------------------------------------------------------------
create or replace function public.seller_update_order_status(p_order_id uuid, p_status text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_new public.order_status;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  begin
    v_new := p_status::public.order_status;
  exception when others then
    raise exception 'Invalid status' using errcode = '22023';
  end;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if not public.current_user_can_manage_shop(v_order.shop_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  -- allowed transitions
  if v_order.status = 'cancelled'::public.order_status or v_order.status = 'delivered'::public.order_status then
    raise exception 'Order is closed' using errcode = 'P0001';
  end if;
  if v_new = 'cancelled'::public.order_status then
    raise exception 'Use cancel_order for cancellation' using errcode = 'P0001';
  end if;

  update public.orders set status = v_new where id = v_order.id returning * into v_order;
  return v_order;
end;
$$;

-- ----------------------------------------------------------------------------
-- Revoke/grant RPCs
-- ----------------------------------------------------------------------------
revoke all on function public.get_or_create_cart() from public, anon, authenticated;
revoke all on function public.add_to_cart(uuid, integer) from public, anon, authenticated;
revoke all on function public.update_cart_item(uuid, integer) from public, anon, authenticated;
revoke all on function public.remove_cart_item(uuid) from public, anon, authenticated;
revoke all on function public.clear_cart() from public, anon, authenticated;
revoke all on function public.checkout(uuid, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.cancel_order(uuid, text) from public, anon, authenticated;
revoke all on function public.seller_update_order_status(uuid, text) from public, anon, authenticated;

grant execute on function public.get_or_create_cart() to authenticated, service_role;
grant execute on function public.add_to_cart(uuid, integer) to authenticated, service_role;
grant execute on function public.update_cart_item(uuid, integer) to authenticated, service_role;
grant execute on function public.remove_cart_item(uuid) to authenticated, service_role;
grant execute on function public.clear_cart() to authenticated, service_role;
grant execute on function public.checkout(uuid, text, text, text, text, text) to authenticated, service_role;
grant execute on function public.cancel_order(uuid, text) to authenticated, service_role;
grant execute on function public.seller_update_order_status(uuid, text) to authenticated, service_role;
