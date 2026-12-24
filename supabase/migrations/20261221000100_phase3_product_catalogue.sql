-- ============================================================================
-- Weitrade PHASE 3A product catalogue
-- Applies AFTER 20261219001000_security_and_role_remediation.sql
--
-- Adds:
--   * product_status enum: draft, published, archived, suspended.
--   * products and product_images tables with integer RWF prices, non-negative
--     stock and per-shop unique SKU values.
--   * Self-scoped product authorization helper that checks seller role,
--     approved seller profile and shop management independently from the
--     existing shop helper (existing shop behavior is unchanged).
--   * RLS and minimal column grants. Sellers cannot write status, ownership,
--     suspension, moderation or audit fields, and cannot delete products.
--   * SECURITY DEFINER RPCs for seller publish/archive and admin AAL2
--     suspend/restore. Sellers cannot change suspended products.
--   * Append-only audit triggers for product creation and every status change.
--   * Product image paths store the private bucket object path, never a signed
--     URL. The product-assets bucket policies live in the next migration.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enumerated status
-- ----------------------------------------------------------------------------
create type public.product_status as enum (
  'draft',
  'published',
  'archived',
  'suspended'
);

-- ----------------------------------------------------------------------------
-- products
-- ----------------------------------------------------------------------------
create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  name text not null,
  description text,
  category text not null,
  price_rwf integer not null,
  stock_quantity integer not null default 0,
  sku text,
  status public.product_status not null default 'draft',
  published_at timestamptz,
  archived_at timestamptz,
  suspended_at timestamptz,
  suspended_by uuid references auth.users (id) on delete set null,
  suspended_from_status public.product_status,
  suspension_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint products_name_length
    check (char_length(btrim(name)) between 2 and 120),
  constraint products_description_length
    check (description is null or char_length(description) <= 4000),
  constraint products_category_allowed
    check (
      category in (
        'electronics', 'fashion', 'beauty', 'home', 'food',
        'health', 'baby', 'sports', 'other'
      )
    ),
  constraint products_price_rwf_range
    check (price_rwf between 0 and 1000000000),
  constraint products_stock_quantity_range
    check (stock_quantity between 0 and 1000000000),
  constraint products_sku_format
    check (
      sku is null
      or (
        sku = btrim(sku)
        and char_length(sku) between 1 and 64
        and sku ~ '^[A-Za-z0-9][A-Za-z0-9._-]*$'
      )
    ),
  constraint products_suspension_reason_length
    check (
      suspension_reason is null
      or char_length(btrim(suspension_reason)) between 5 and 500
    ),
  constraint products_suspension_state_consistent
    check (
      (
        status = 'suspended'::public.product_status
        and suspension_reason is not null
        and char_length(btrim(suspension_reason)) between 5 and 500
        and suspended_at is not null
        and suspended_from_status is not null
      )
      or (
        status <> 'suspended'::public.product_status
        and suspension_reason is null
        and suspended_at is null
        and suspended_by is null
        and suspended_from_status is null
      )
    ),
  constraint products_published_complete
    check (
      status <> 'published'::public.product_status
      or (
        char_length(btrim(name)) between 2 and 120
        and description is not null
        and char_length(btrim(description)) between 20 and 4000
        and price_rwf > 0
      )
    )
);

comment on table public.products is
  'Shop products. Only published products of approved or active shops are publicly readable. Sellers write safe columns only; status changes go through audited RPCs.';
comment on column public.products.status is
  'Public discovery requires status = published AND the owning shop status approved or active.';
comment on column public.products.suspension_reason is
  'Administrator reason; required when status is suspended (5-500 characters).';

create index products_shop_id_idx on public.products (shop_id);
create index products_public_listing_idx
  on public.products (status, updated_at desc)
  where status = 'published'::public.product_status;
create index products_category_idx
  on public.products (category, updated_at desc)
  where status = 'published'::public.product_status;
create unique index products_shop_sku_unique_idx
  on public.products (shop_id, upper(sku))
  where sku is not null;

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- Creator is always the authenticated caller for direct inserts.
create or replace function public.set_product_created_by()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    new.created_by := auth.uid();
  end if;
  return new;
end;
$$;

create trigger products_set_created_by
  before insert on public.products
  for each row execute function public.set_product_created_by();

-- ----------------------------------------------------------------------------
-- product_images
-- Stores the private object path only. Signed URLs are generated on demand
-- and are never persisted.
-- ----------------------------------------------------------------------------
create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  uploaded_by uuid default auth.uid() references auth.users (id) on delete set null,
  object_path text not null,
  alt_text text,
  position smallint not null default 0,
  created_at timestamptz not null default now(),

  constraint product_images_object_path_key unique (object_path),
  constraint product_images_path_format
    check (
      object_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
    ),
  constraint product_images_alt_text_length
    check (alt_text is null or char_length(btrim(alt_text)) between 1 and 200),
  constraint product_images_position_range
    check (position between 0 and 20)
);

comment on table public.product_images is
  'Product image metadata. object_path is a private product-assets bucket path; signed URLs are generated per request and never stored.';

create index product_images_product_idx
  on public.product_images (product_id, position, created_at);

-- Path layout: <uploader_user_id>/<shop_id>/<product_id>/<image_id>.<ext>
create or replace function public.is_valid_product_asset_path(p_object_path text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    p_object_path is not null
    and p_object_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$';
$$;

create or replace function public.validate_product_image_path()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
begin
  if tg_op = 'INSERT' then
    new.uploaded_by := coalesce(auth.uid(), new.uploaded_by);
  end if;

  if not public.is_valid_product_asset_path(new.object_path) then
    raise exception 'Product image path has an invalid format'
      using errcode = '23514';
  end if;

  if new.uploaded_by is null then
    raise exception 'Product image must record an uploader'
      using errcode = '23514';
  end if;

  if split_part(new.object_path, '/', 1) <> new.uploaded_by::text then
    raise exception 'Product image path must start with the uploader id'
      using errcode = '23514';
  end if;

  select p.shop_id
  into v_shop_id
  from public.products p
  where p.id = new.product_id;

  if v_shop_id is null then
    raise exception 'Product not found'
      using errcode = 'P0002';
  end if;

  if split_part(new.object_path, '/', 2) <> v_shop_id::text then
    raise exception 'Product image path does not match the product shop'
      using errcode = '23514';
  end if;

  if split_part(new.object_path, '/', 3) <> new.product_id::text then
    raise exception 'Product image path does not match the product'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create trigger product_images_validate_path
  before insert or update of object_path, product_id, uploaded_by on public.product_images
  for each row execute function public.validate_product_image_path();

-- A published product must always keep at least one image. Archive it first.
create or replace function public.guard_published_product_image_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.product_status;
  v_remaining bigint;
begin
  select p.status
  into v_status
  from public.products p
  where p.id = old.product_id
  for update;

  if v_status = 'published'::public.product_status then
    select count(*)
    into v_remaining
    from public.product_images pi
    where pi.product_id = old.product_id
      and pi.id <> old.id;

    if v_remaining = 0 then
      raise exception 'A published product must keep at least one image. Archive it before removing the last image.'
        using errcode = '23514';
    end if;
  end if;

  return old;
end;
$$;

create trigger product_images_guard_published_last_image
  before delete on public.product_images
  for each row execute function public.guard_published_product_image_delete();

-- ----------------------------------------------------------------------------
-- Self-scoped helper: seller role + approved profile + shop management.
-- The existing current_user_can_manage_shop() helper is intentionally left
-- unchanged so existing shop behavior stays intact. New product authorization
-- uses this stricter helper.
-- ----------------------------------------------------------------------------
create or replace function public.current_user_can_manage_shop_products(p_shop_id uuid)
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
$$;

revoke all on function public.current_user_can_manage_shop_products(uuid) from public, anon, authenticated;
grant execute on function public.current_user_can_manage_shop_products(uuid)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Storage-policy helpers (used by product-assets storage policies)
-- ----------------------------------------------------------------------------
-- Public visibility: only published products of approved/active shops.
create or replace function public.product_asset_is_public(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.product_images pi
    join public.products p on p.id = pi.product_id
    join public.shops s on s.id = p.shop_id
    where pi.object_path = p_object_name
      and p.status = 'published'::public.product_status
      and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
  );
$$;

revoke all on function public.product_asset_is_public(text) from public, anon, authenticated;
grant execute on function public.product_asset_is_public(text)
  to anon, authenticated, service_role;

-- View access: shop members (including staff) and AAL2 administrators.
create or replace function public.current_user_can_view_product_asset(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.product_images pi
    join public.products p on p.id = pi.product_id
    where pi.object_path = p_object_name
      and (
        public.current_user_is_shop_member(p.shop_id)
        or public.current_user_is_aal2_admin()
      )
  );
$$;

revoke all on function public.current_user_can_view_product_asset(text) from public, anon, authenticated;
grant execute on function public.current_user_can_view_product_asset(text)
  to authenticated, service_role;

-- Upload/attach: uploader folder must be the caller, seller must be approved,
-- caller must manage the shop, and the product must not be suspended.
create or replace function public.current_user_can_upload_product_asset(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid text := auth.uid()::text;
begin
  if auth.uid() is null then
    return false;
  end if;

  if not public.is_valid_product_asset_path(p_object_name) then
    return false;
  end if;

  if split_part(p_object_name, '/', 1) <> v_uid then
    return false;
  end if;

  if split_part(p_object_name, '/', 3) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or split_part(p_object_name, '/', 2) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  return exists (
    select 1
    from public.products p
    where p.id = split_part(p_object_name, '/', 3)::uuid
      and p.shop_id = split_part(p_object_name, '/', 2)::uuid
      and p.status <> 'suspended'::public.product_status
      and public.current_user_can_manage_shop_products(p.shop_id)
  );
end;
$$;

revoke all on function public.current_user_can_upload_product_asset(text) from public, anon, authenticated;
grant execute on function public.current_user_can_upload_product_asset(text)
  to authenticated, service_role;

-- Delete: any owner/manager of the product's shop may remove its objects.
-- Staff are members but cannot manage, so they are denied.
create or replace function public.current_user_can_delete_product_asset(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    return false;
  end if;

  if not public.is_valid_product_asset_path(p_object_name) then
    return false;
  end if;

  return exists (
    select 1
    from public.products p
    where p.id = split_part(p_object_name, '/', 3)::uuid
      and p.shop_id = split_part(p_object_name, '/', 2)::uuid
      and p.status <> 'suspended'::public.product_status
      and public.current_user_can_manage_shop_products(p.shop_id)
  );
end;
$$;

revoke all on function public.current_user_can_delete_product_asset(text) from public, anon, authenticated;
grant execute on function public.current_user_can_delete_product_asset(text)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Audit triggers: creation and status transitions
-- ----------------------------------------------------------------------------
create or replace function public.audit_product_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, metadata,
    correlation_id, reason, previous_state, new_state
  )
  values (
    auth.uid(),
    'product.created',
    'product',
    new.id,
    jsonb_build_object(
      'shop_id', new.shop_id::text,
      'status', new.status::text,
      'name', new.name,
      'category', new.category,
      'price_rwf', new.price_rwf,
      'stock_quantity', new.stock_quantity
    ),
    gen_random_uuid(),
    null,
    null,
    jsonb_build_object(
      'status', new.status::text,
      'shop_id', new.shop_id::text,
      'price_rwf', new.price_rwf,
      'stock_quantity', new.stock_quantity
    )
  );

  return new;
end;
$$;

create trigger products_audit_created
  after insert on public.products
  for each row execute function public.audit_product_created();

create or replace function public.audit_product_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(current_setting('app.reason', true), '')), '');
  v_correlation uuid := nullif(current_setting('app.correlation_id', true), '')::uuid;
  v_action text;
begin
  if new.status is distinct from old.status then
    if old.status = 'suspended'::public.product_status
      and new.status <> 'suspended'::public.product_status then
      v_action := 'product.restored';
    elsif new.status = 'published'::public.product_status then
      v_action := 'product.published';
    elsif new.status = 'archived'::public.product_status then
      v_action := 'product.archived';
    elsif new.status = 'suspended'::public.product_status then
      v_action := 'product.suspended';
    else
      v_action := 'product.status_changed';
    end if;

    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata,
      correlation_id, reason, previous_state, new_state
    )
    values (
      auth.uid(),
      v_action,
      'product',
      new.id,
      jsonb_build_object(
        'shop_id', new.shop_id::text,
        'from', old.status::text,
        'to', new.status::text
      ),
      coalesce(v_correlation, gen_random_uuid()),
      left(v_reason, 500),
      jsonb_build_object(
        'status', old.status::text,
        'shop_id', old.shop_id::text,
        'price_rwf', old.price_rwf,
        'stock_quantity', old.stock_quantity
      ),
      jsonb_build_object(
        'status', new.status::text,
        'shop_id', new.shop_id::text,
        'price_rwf', new.price_rwf,
        'stock_quantity', new.stock_quantity
      )
    );
  end if;

  return new;
end;
$$;

create trigger products_audit_status_change
  after update of status on public.products
  for each row execute function public.audit_product_status_change();

revoke all on function public.set_product_created_by() from public, anon, authenticated;
revoke all on function public.is_valid_product_asset_path(text) from public, anon, authenticated;
revoke all on function public.validate_product_image_path() from public, anon, authenticated;
revoke all on function public.guard_published_product_image_delete() from public, anon, authenticated;
revoke all on function public.audit_product_created() from public, anon, authenticated;
revoke all on function public.audit_product_status_change() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.product_images enable row level security;

-- products
create policy "Products: public can read published products of approved or active shops"
  on public.products
  for select
  to anon, authenticated
  using (
    status = 'published'::public.product_status
    and exists (
      select 1
      from public.shops s
      where s.id = products.shop_id
        and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
    )
  );

create policy "Products: shop members and admins can read"
  on public.products
  for select
  to authenticated
  using (
    public.current_user_is_shop_member(shop_id)
    or public.current_user_is_aal2_admin()
  );

create policy "Products: approved seller managers can create draft products"
  on public.products
  for insert
  to authenticated
  with check (
    public.current_user_can_manage_shop_products(shop_id)
    and status = 'draft'::public.product_status
    and created_by = (select auth.uid())
  );

create policy "Products: approved seller managers can update non-suspended products"
  on public.products
  for update
  to authenticated
  using (
    public.current_user_can_manage_shop_products(shop_id)
    and status <> 'suspended'::public.product_status
  )
  with check (
    public.current_user_can_manage_shop_products(shop_id)
    and status <> 'suspended'::public.product_status
  );

-- product_images
create policy "Product images: public can read images of published products"
  on public.product_images
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.products p
      join public.shops s on s.id = p.shop_id
      where p.id = product_images.product_id
        and p.status = 'published'::public.product_status
        and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
    )
  );

create policy "Product images: shop members and admins can read"
  on public.product_images
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_images.product_id
        and (
          public.current_user_is_shop_member(p.shop_id)
          or public.current_user_is_aal2_admin()
        )
    )
  );

create policy "Product images: approved seller managers can attach uploaded images"
  on public.product_images
  for insert
  to authenticated
  with check (
    public.current_user_can_upload_product_asset(object_path)
  );

create policy "Product images: approved seller managers can edit image text"
  on public.product_images
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_images.product_id
        and p.status <> 'suspended'::public.product_status
        and public.current_user_can_manage_shop_products(p.shop_id)
    )
  )
  with check (
    exists (
      select 1
      from public.products p
      where p.id = product_images.product_id
        and p.status <> 'suspended'::public.product_status
        and public.current_user_can_manage_shop_products(p.shop_id)
    )
  );

create policy "Product images: approved seller managers can remove images"
  on public.product_images
  for delete
  to authenticated
  using (
    public.current_user_can_delete_product_asset(object_path)
  );

-- ----------------------------------------------------------------------------
-- Table and column grants (minimum required; protected columns omitted)
-- ----------------------------------------------------------------------------
revoke all on table public.products from public, anon, authenticated;
revoke all on table public.product_images from public, anon, authenticated;

grant select on table public.products to anon, authenticated;
grant insert (
  shop_id,
  name,
  description,
  category,
  price_rwf,
  stock_quantity,
  sku
) on table public.products to authenticated;
grant update (
  name,
  description,
  category,
  price_rwf,
  stock_quantity,
  sku
) on table public.products to authenticated;
grant all on table public.products to service_role;

grant select on table public.product_images to anon, authenticated;
grant insert (
  product_id,
  object_path,
  alt_text,
  position
) on table public.product_images to authenticated;
grant update (alt_text, position) on table public.product_images to authenticated;
grant delete on table public.product_images to authenticated;
grant all on table public.product_images to service_role;

-- No DELETE grant or policy for products on authenticated roles. Sellers use
-- the archive workflow; hard deletion is reserved for trusted maintenance.

-- ----------------------------------------------------------------------------
-- Seller RPCs: publish / archive
-- ----------------------------------------------------------------------------
create or replace function public.publish_product(p_product_id uuid)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_shop_status public.shop_status;
begin
  if auth.uid() is null then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null
    or not public.current_user_can_manage_shop_products(v_product.shop_id) then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  if v_product.status = 'suspended'::public.product_status then
    raise exception 'Suspended products cannot be changed by sellers'
      using errcode = 'P0001';
  end if;

  if v_product.status not in (
    'draft'::public.product_status,
    'archived'::public.product_status
  ) then
    raise exception 'Only draft or archived products can be published'
      using errcode = 'P0001';
  end if;

  select s.status
  into v_shop_status
  from public.shops s
  where s.id = v_product.shop_id;

  if v_shop_status not in (
    'approved'::public.shop_status,
    'active'::public.shop_status
  ) then
    raise exception 'Products can only be published for approved or active shops'
      using errcode = 'P0001';
  end if;

  if char_length(btrim(v_product.name)) < 2 then
    raise exception 'Add a product name before publishing'
      using errcode = '23514';
  end if;

  if v_product.description is null
    or char_length(btrim(v_product.description)) < 20 then
    raise exception 'Add a product description of at least 20 characters before publishing'
      using errcode = '23514';
  end if;

  if v_product.price_rwf <= 0 then
    raise exception 'Set a price in RWF greater than zero before publishing'
      using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.product_images pi
    where pi.product_id = p_product_id
  ) then
    raise exception 'Add at least one product image before publishing'
      using errcode = '23514';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', '', true);

  update public.products
  set status = 'published'::public.product_status,
      published_at = now(),
      archived_at = null
  where id = p_product_id
  returning * into v_product;

  return v_product;
end;
$$;

create or replace function public.archive_product(p_product_id uuid)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
begin
  if auth.uid() is null then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null
    or not public.current_user_can_manage_shop_products(v_product.shop_id) then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  if v_product.status = 'suspended'::public.product_status then
    raise exception 'Suspended products cannot be changed by sellers'
      using errcode = 'P0001';
  end if;

  if v_product.status not in (
    'draft'::public.product_status,
    'published'::public.product_status
  ) then
    raise exception 'Only draft or published products can be archived'
      using errcode = 'P0001';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', '', true);

  update public.products
  set status = 'archived'::public.product_status,
      archived_at = now()
  where id = p_product_id
  returning * into v_product;

  return v_product;
end;
$$;

-- ----------------------------------------------------------------------------
-- Administrator RPCs: suspend / restore (admin + AAL2 + reason required)
-- ----------------------------------------------------------------------------
create or replace function public.admin_suspend_product(
  p_product_id uuid,
  p_reason text
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can suspend products'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required to suspend a product'
      using errcode = '22023';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null then
    raise exception 'Product not found'
      using errcode = 'P0002';
  end if;

  if v_product.status = 'suspended'::public.product_status then
    raise exception 'Product is already suspended'
      using errcode = 'P0001';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', v_reason, true);

  update public.products
  set status = 'suspended'::public.product_status,
      suspended_from_status = v_product.status,
      suspended_at = now(),
      suspended_by = auth.uid(),
      suspension_reason = v_reason
  where id = p_product_id
  returning * into v_product;

  perform set_config('app.reason', '', true);

  return v_product;
end;
$$;

create or replace function public.admin_restore_product(
  p_product_id uuid,
  p_reason text
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_target public.product_status;
  v_shop_status public.shop_status;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can restore products'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required to restore a product'
      using errcode = '22023';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null then
    raise exception 'Product not found'
      using errcode = 'P0002';
  end if;

  if v_product.status <> 'suspended'::public.product_status
    or v_product.suspended_from_status is null then
    raise exception 'Only suspended products can be restored'
      using errcode = 'P0001';
  end if;

  v_target := v_product.suspended_from_status;

  if v_target = 'published'::public.product_status then
    select s.status
    into v_shop_status
    from public.shops s
    where s.id = v_product.shop_id;

    if v_shop_status not in (
      'approved'::public.shop_status,
      'active'::public.shop_status
    ) then
      raise exception 'The shop is not approved or active. Restore publication is not allowed while the shop is suspended.'
        using errcode = 'P0001';
    end if;

    if not exists (
      select 1
      from public.product_images pi
      where pi.product_id = p_product_id
    ) then
      raise exception 'Add at least one product image before restoring publication'
        using errcode = '23514';
    end if;
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', v_reason, true);

  update public.products
  set status = v_target,
      published_at = case
        when v_target = 'published'::public.product_status
          then coalesce(published_at, now())
        else published_at
      end,
      archived_at = case
        when v_target = 'archived'::public.product_status
          then coalesce(archived_at, now())
        else archived_at
      end,
      suspended_at = null,
      suspended_by = null,
      suspended_from_status = null,
      suspension_reason = null
  where id = p_product_id
  returning * into v_product;

  perform set_config('app.reason', '', true);

  return v_product;
end;
$$;

revoke all on function public.publish_product(uuid) from public, anon;
revoke all on function public.archive_product(uuid) from public, anon;
revoke all on function public.admin_suspend_product(uuid, text) from public, anon;
revoke all on function public.admin_restore_product(uuid, text) from public, anon;

grant execute on function public.publish_product(uuid) to authenticated, service_role;
grant execute on function public.archive_product(uuid) to authenticated, service_role;
grant execute on function public.admin_suspend_product(uuid, text) to authenticated, service_role;
grant execute on function public.admin_restore_product(uuid, text) to authenticated, service_role;
