-- ============================================================================
-- Weitrade PHASE 5 (Stage 2): seller business tools
-- Subscriptions, listing quotas, premium themes (font), sponsored listings,
-- analytics events, and commission visibility. Payments remain deferred.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Subscription plans (admin-managed catalog)
-- ----------------------------------------------------------------------------
create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  price_rwf integer not null default 0,
  billing_interval text not null default 'monthly',
  product_limit integer not null default 10,
  theme_tier text not null default 'standard',
  sponsored_allowed boolean not null default false,
  commission_rate_bp integer not null default 500,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint subscription_plans_code_format check (code ~ '^[a-z0-9][a-z0-9_-]*$'),
  constraint subscription_plans_name_length check (char_length(btrim(name)) between 2 and 80),
  constraint subscription_plans_price_non_negative check (price_rwf >= 0),
  constraint subscription_plans_product_limit_range check (product_limit between 1 and 100000),
  constraint subscription_plans_billing_interval check (billing_interval in ('monthly','yearly','one_time')),
  constraint subscription_plans_theme_tier check (theme_tier in ('standard','premium')),
  constraint subscription_plans_commission_rate_range check (commission_rate_bp between 0 and 10000)
);

create trigger subscription_plans_set_updated_at
  before update on public.subscription_plans
  for each row execute function public.set_updated_at();

alter table public.subscription_plans enable row level security;

create policy "Subscription plans: public read active" on public.subscription_plans
  for select to anon, authenticated
  using (is_active = true);

create policy "Subscription plans: admin read all" on public.subscription_plans
  for select to authenticated
  using (public.current_user_is_admin());

create policy "Subscription plans: admin insert" on public.subscription_plans
  for insert to authenticated
  with check (public.current_user_is_admin());

create policy "Subscription plans: admin update" on public.subscription_plans
  for update to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

create policy "Subscription plans: admin delete" on public.subscription_plans
  for delete to authenticated
  using (public.current_user_is_admin());

grant select on public.subscription_plans to anon, authenticated;
grant insert, update, delete on public.subscription_plans to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Seller subscriptions
-- ----------------------------------------------------------------------------
create table public.seller_subscriptions (
  id uuid primary key default gen_random_uuid(),
  seller_profile_id uuid not null references public.seller_profiles (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  status text not null default 'active',
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint seller_subscriptions_status_check
    check (status in ('pending','active','expired','cancelled')),
  constraint seller_subscriptions_dates_check
    check (ends_at is null or ends_at >= starts_at)
);

create index seller_subscriptions_seller_idx on public.seller_subscriptions (seller_profile_id, created_at desc);
create index seller_subscriptions_status_idx on public.seller_subscriptions (status);

create trigger seller_subscriptions_set_updated_at
  before update on public.seller_subscriptions
  for each row execute function public.set_updated_at();

alter table public.seller_subscriptions enable row level security;

create policy "Seller subscriptions: owner read" on public.seller_subscriptions
  for select to authenticated
  using (public.current_user_owns_seller_profile(seller_profile_id));

create policy "Seller subscriptions: admin read" on public.seller_subscriptions
  for select to authenticated
  using (public.current_user_is_admin());

-- writes via RPC only
grant select on public.seller_subscriptions to authenticated;

-- ----------------------------------------------------------------------------
-- RPC: admin assigns a plan to a seller (no payment; status pending until verified)
-- ----------------------------------------------------------------------------
create or replace function public.admin_assign_subscription(
  p_seller_profile_id uuid,
  p_plan_id uuid,
  p_starts_at timestamptz default now(),
  p_ends_at timestamptz default null
)
returns public.seller_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.seller_subscriptions;
begin
  if auth.uid() is null or not public.current_user_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.seller_profiles where id = p_seller_profile_id) then
    raise exception 'Seller profile not found' using errcode = 'P0002';
  end if;
  if not exists (select 1 from public.subscription_plans where id = p_plan_id and is_active = true) then
    raise exception 'Plan not found or inactive' using errcode = 'P0002';
  end if;
  insert into public.seller_subscriptions (seller_profile_id, plan_id, status, starts_at, ends_at)
  values (p_seller_profile_id, p_plan_id, 'active', p_starts_at, p_ends_at)
  returning * into v_sub;
  return v_sub;
end;
$$;

create or replace function public.admin_cancel_subscription(p_subscription_id uuid, p_reason text)
returns public.seller_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.seller_subscriptions;
begin
  if auth.uid() is null or not public.current_user_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select * into v_sub from public.seller_subscriptions where id = p_subscription_id for update;
  if v_sub.id is null then
    raise exception 'Subscription not found' using errcode = 'P0002';
  end if;
  if v_sub.status = 'cancelled' then
    return v_sub;
  end if;
  update public.seller_subscriptions
     set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid()
   where id = v_sub.id
   returning * into v_sub;
  return v_sub;
end;
$$;

revoke all on function public.admin_assign_subscription(uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.admin_cancel_subscription(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_assign_subscription(uuid, uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_cancel_subscription(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Premium theme support: font_family on shops
-- ----------------------------------------------------------------------------
alter table public.shops
  add column if not exists font_family text not null default 'manrope';

alter table public.shops
  add constraint shops_font_family_allowed
  check (font_family in ('manrope','dm-sans','inter','playfair')) not valid;
alter table public.shops validate constraint shops_font_family_allowed;

grant update (font_family) on table public.shops to authenticated;

-- ----------------------------------------------------------------------------
-- 4. Quota enforcement: active product count vs plan limit
-- ----------------------------------------------------------------------------
-- Simpler, robust quota check trigger on products
create or replace function public.enforce_product_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_count integer;
  v_owner uuid;
begin
  select owner_id into v_owner from public.shops where id = new.shop_id;
  -- resolve active subscription limit
  select coalesce(sp.product_limit, 10) into v_limit
    from public.seller_subscriptions ss
    join public.subscription_plans sp on sp.id = ss.plan_id
    join public.seller_profiles prof on prof.id = ss.seller_profile_id
   where prof.user_id = v_owner
     and ss.status = 'active'
     and (ss.ends_at is null or ss.ends_at > now())
   order by ss.created_at desc
   limit 1;
  if v_limit is null then v_limit := 10; end if;

  perform pg_advisory_xact_lock(hashtext('product_quota:' || new.shop_id::text));
  select count(*) into v_count from public.products where shop_id = new.shop_id;
  if v_count >= v_limit then
    raise exception 'Product quota exceeded (limit %)', v_limit using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger products_enforce_quota
  before insert on public.products
  for each row execute function public.enforce_product_quota();


-- ----------------------------------------------------------------------------
-- 5. Sponsored listings
-- ----------------------------------------------------------------------------
create table public.sponsored_listings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  title text not null,
  requested_start timestamptz not null,
  requested_end timestamptz not null,
  status text not null default 'pending',
  admin_note text,
  approved_by uuid references auth.users (id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint sponsored_listings_title_length check (char_length(btrim(title)) between 3 and 120),
  constraint sponsored_listings_dates_check check (requested_end > requested_start),
  constraint sponsored_listings_status_check check (status in ('pending','approved','rejected','expired','cancelled'))
);

create index sponsored_listings_shop_idx on public.sponsored_listings (shop_id, created_at desc);
create index sponsored_listings_status_idx on public.sponsored_listings (status);

create trigger sponsored_listings_set_updated_at
  before update on public.sponsored_listings
  for each row execute function public.set_updated_at();

alter table public.sponsored_listings enable row level security;

create policy "Sponsored: seller read own" on public.sponsored_listings
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

create policy "Sponsored: admin read all" on public.sponsored_listings
  for select to authenticated
  using (public.current_user_is_admin());

create policy "Sponsored: seller insert own" on public.sponsored_listings
  for insert to authenticated
  with check (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

create policy "Sponsored: admin update" on public.sponsored_listings
  for update to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

grant select, insert on public.sponsored_listings to authenticated;
grant update on public.sponsored_listings to authenticated;

create or replace function public.request_sponsored_listing(
  p_shop_id uuid,
  p_product_id uuid,
  p_title text,
  p_requested_start timestamptz,
  p_requested_end timestamptz
)
returns public.sponsored_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sponsored_listings;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.current_user_can_manage_shop(p_shop_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_requested_end <= p_requested_start then
    raise exception 'Invalid date range' using errcode = '22023';
  end if;
  insert into public.sponsored_listings (shop_id, product_id, title, requested_start, requested_end, status)
  values (p_shop_id, p_product_id, btrim(p_title), p_requested_start, p_requested_end, 'pending')
  returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.admin_review_sponsored(
  p_id uuid,
  p_status text,
  p_admin_note text
)
returns public.sponsored_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sponsored_listings;
begin
  if auth.uid() is null or not public.current_user_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('approved','rejected') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  update public.sponsored_listings
     set status = p_status,
         admin_note = nullif(btrim(p_admin_note), ''),
         approved_by = case when p_status = 'approved' then auth.uid() else null end,
         approved_at = case when p_status = 'approved' then now() else null end
   where id = p_id
   returning * into v_row;
  if v_row.id is null then
    raise exception 'Sponsored listing not found' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;

revoke all on function public.request_sponsored_listing(uuid, uuid, text, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.admin_review_sponsored(uuid, text, text) from public, anon, authenticated;
grant execute on function public.request_sponsored_listing(uuid, uuid, text, timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_review_sponsored(uuid, text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. Analytics events (real, minimal)
-- ----------------------------------------------------------------------------
create table public.shop_visits (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  visitor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index shop_visits_shop_idx on public.shop_visits (shop_id, created_at desc);

create table public.product_views (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  shop_id uuid not null references public.shops (id) on delete cascade,
  visitor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index product_views_product_idx on public.product_views (product_id, created_at desc);
create index product_views_shop_idx on public.product_views (shop_id, created_at desc);

alter table public.shop_visits enable row level security;
alter table public.product_views enable row level security;

create policy "Shop visits: seller read own" on public.shop_visits
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

create policy "Shop visits: admin read all" on public.shop_visits
  for select to authenticated
  using (public.current_user_is_admin());

create policy "Product views: seller read own" on public.product_views
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

create policy "Product views: admin read all" on public.product_views
  for select to authenticated
  using (public.current_user_is_admin());

grant select on public.shop_visits to authenticated;
grant select on public.product_views to authenticated;

create or replace function public.record_shop_visit(p_shop_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.shops where id = p_shop_id) then
    return;
  end if;
  insert into public.shop_visits (shop_id, visitor_id) values (p_shop_id, auth.uid());
end;
$$;

create or replace function public.record_product_view(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
begin
  select shop_id into v_shop_id from public.products where id = p_product_id and status = 'published';
  if v_shop_id is null then return; end if;
  insert into public.product_views (product_id, shop_id, visitor_id) values (p_product_id, v_shop_id, auth.uid());
end;
$$;

revoke all on function public.record_shop_visit(uuid) from public, anon, authenticated;
revoke all on function public.record_product_view(uuid) from public, anon, authenticated;
grant execute on function public.record_shop_visit(uuid) to anon, authenticated;
grant execute on function public.record_product_view(uuid) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 7. Commission records (idempotent per order)
-- ----------------------------------------------------------------------------
create table public.commission_records (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete restrict,
  shop_id uuid not null references public.shops (id) on delete restrict,
  gross_amount_rwf integer not null,
  commission_rate_bp integer not null,
  commission_amount_rwf integer not null,
  seller_earning_rwf integer not null,
  status text not null default 'pending',
  reversed_at timestamptz,
  reversal_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint commission_records_gross_non_negative check (gross_amount_rwf >= 0),
  constraint commission_records_amounts_non_negative check (commission_amount_rwf >= 0 and seller_earning_rwf >= 0),
  constraint commission_records_status_check check (status in ('pending','confirmed','reversed'))
);

create index commission_records_shop_idx on public.commission_records (shop_id, created_at desc);

create trigger commission_records_set_updated_at
  before update on public.commission_records
  for each row execute function public.set_updated_at();

alter table public.commission_records enable row level security;

create policy "Commissions: seller read own" on public.commission_records
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

create policy "Commissions: admin read all" on public.commission_records
  for select to authenticated
  using (public.current_user_is_admin());

grant select on public.commission_records to authenticated;

create or replace function public.record_commission_for_order(p_order_id uuid)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_rate integer;
  v_gross integer;
  v_comm integer;
  v_rec public.commission_records;
begin
  select * into v_order from public.orders where id = p_order_id;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.status not in ('delivered'::public.order_status) then
    raise exception 'Commission only for delivered orders' using errcode = 'P0001';
  end if;
  -- idempotent: return existing
  select * into v_rec from public.commission_records where order_id = p_order_id;
  if v_rec.id is not null then
    return v_rec;
  end if;
  -- rate from active subscription or default 500
  select coalesce(sp.commission_rate_bp, 500) into v_rate
    from public.seller_subscriptions ss
    join public.subscription_plans sp on sp.id = ss.plan_id
    join public.seller_profiles prof on prof.id = ss.seller_profile_id
    join public.shops s on s.owner_id = prof.user_id
   where s.id = v_order.shop_id
     and ss.status = 'active'
     and (ss.ends_at is null or ss.ends_at > now())
   order by ss.created_at desc
   limit 1;
  if v_rate is null then v_rate := 500; end if;
  v_gross := v_order.total_rwf;
  v_comm := (v_gross * v_rate) / 10000;
  insert into public.commission_records (order_id, shop_id, gross_amount_rwf, commission_rate_bp, commission_amount_rwf, seller_earning_rwf, status)
  values (p_order_id, v_order.shop_id, v_gross, v_rate, v_comm, v_gross - v_comm, 'pending')
  returning * into v_rec;
  return v_rec;
end;
$$;

create or replace function public.reverse_commission(p_order_id uuid, p_reason text)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rec public.commission_records;
begin
  if auth.uid() is null or not public.current_user_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  select * into v_rec from public.commission_records where order_id = p_order_id for update;
  if v_rec.id is null then
    raise exception 'Commission record not found' using errcode = 'P0002';
  end if;
  if v_rec.status = 'reversed' then
    return v_rec;
  end if;
  update public.commission_records
     set status = 'reversed', reversed_at = now(), reversal_reason = nullif(btrim(p_reason), '')
   where id = v_rec.id
   returning * into v_rec;
  return v_rec;
end;
$$;

revoke all on function public.record_commission_for_order(uuid) from public, anon, authenticated;
revoke all on function public.reverse_commission(uuid, text) from public, anon, authenticated;
grant execute on function public.record_commission_for_order(uuid) to authenticated;
grant execute on function public.reverse_commission(uuid, text) to authenticated;
