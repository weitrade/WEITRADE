-- ============================================================================
-- Weitrade PHASE 5 subscriptions, growth tools and commission foundations
-- Applies AFTER 20261221000200_phase3_product_assets_storage.sql (and Phase 4
-- when available). Additive only.
--
-- Phase 4 order tables are NOT referenced here so this migration can apply
-- independently. Commission records store order references as plain uuids and
-- resolve them against Phase 4 at integration time.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enumerated types
-- ----------------------------------------------------------------------------
create type public.billing_period as enum ('monthly', 'yearly', 'one_time')
;
create type public.subscription_status as enum ('pending', 'active', 'cancelled', 'expired')
;
create type public.theme_tier as enum ('standard', 'premium')
;
create type public.sponsored_listing_status as enum ('draft', 'pending_review', 'active', 'paused', 'expired', 'rejected')
;
create type public.commission_status as enum ('calculated', 'pending', 'finalized', 'reversed')
;
create type public.analytics_event_type as enum ('shop_view', 'product_view', 'product_click', 'add_to_cart', 'sponsored_click')
;
-- ----------------------------------------------------------------------------
-- Product upload packages
-- ----------------------------------------------------------------------------
create table public.product_upload_packages (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  max_products integer not null default 25,
  max_images_per_product integer not null default 8,
  price_rwf integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint product_upload_packages_code_format check (code ~ '^[a-z0-9][a-z0-9_-]{1,48}$'),
  constraint product_upload_packages_name_length check (char_length(btrim(name)) between 2 and 80),
  constraint product_upload_packages_limits check (max_products between 0 and 100000 and max_images_per_product between 1 and 50),
  constraint product_upload_packages_price_range check (price_rwf between 0 and 1000000000)
)
;
create trigger product_upload_packages_set_updated_at
  before update on public.product_upload_packages
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Subscription plans
-- ----------------------------------------------------------------------------
create table public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  price_rwf integer not null default 0,
  billing_period public.billing_period not null default 'monthly',
  product_upload_package_id uuid references public.product_upload_packages (id) on delete set null,
  product_upload_limit integer not null default 25,
  sponsored_listing_quota integer not null default 0,
  premium_themes_included boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint subscription_plans_code_format check (code ~ '^[a-z0-9][a-z0-9_-]{1,48}$'),
  constraint subscription_plans_name_length check (char_length(btrim(name)) between 2 and 80),
  constraint subscription_plans_price_range check (price_rwf between 0 and 1000000000),
  constraint subscription_plans_upload_limit check (product_upload_limit between 0 and 1000000),
  constraint subscription_plans_sponsored_quota check (sponsored_listing_quota between 0 and 100000)
)
;
create trigger subscription_plans_set_updated_at
  before update on public.subscription_plans
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Seller subscriptions (no payment is recorded; default pending)
-- ----------------------------------------------------------------------------
create table public.seller_subscriptions (
  id uuid primary key default gen_random_uuid(),
  seller_profile_id uuid not null references public.seller_profiles (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  status public.subscription_status not null default 'pending',
  started_at timestamptz,
  ends_at timestamptz,
  cancelled_at timestamptz,
  cancellation_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint seller_subscriptions_cancellation_reason_length
    check (cancellation_reason is null or char_length(btrim(cancellation_reason)) between 5 and 500),
  constraint seller_subscriptions_cancellation_state_consistent
    check (
      (status = 'cancelled' and cancelled_at is not null and cancellation_reason is not null)
      or (status <> 'cancelled' and cancelled_at is null and cancellation_reason is null)
    )
)
;
create index seller_subscriptions_seller_idx on public.seller_subscriptions (seller_profile_id, created_at desc)
;
create index seller_subscriptions_status_idx on public.seller_subscriptions (status)
;
create unique index seller_subscriptions_one_active
  on public.seller_subscriptions (seller_profile_id)
  where status in ('pending', 'active')
;
create trigger seller_subscriptions_set_updated_at
  before update on public.seller_subscriptions
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Seller product quotas (explicit upload package entitlements)
-- ----------------------------------------------------------------------------
create table public.seller_product_quotas (
  id uuid primary key default gen_random_uuid(),
  seller_profile_id uuid not null references public.seller_profiles (id) on delete cascade,
  package_id uuid not null references public.product_upload_packages (id) on delete restrict,
  status public.subscription_status not null default 'pending',
  granted_at timestamptz,
  expires_at timestamptz,
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
)
;
create index seller_product_quotas_seller_idx on public.seller_product_quotas (seller_profile_id, created_at desc)
;
create unique index seller_product_quotas_one_active
  on public.seller_product_quotas (seller_profile_id)
  where status in ('pending', 'active')
;
create trigger seller_product_quotas_set_updated_at
  before update on public.seller_product_quotas
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Storefront themes
-- ----------------------------------------------------------------------------
create table public.storefront_themes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text,
  tier public.theme_tier not null default 'standard',
  css_variables jsonb not null default '{}'::jsonb,
  preview_image_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint storefront_themes_code_format check (code ~ '^[a-z0-9][a-z0-9_-]{1,48}$'),
  constraint storefront_themes_name_length check (char_length(btrim(name)) between 2 and 80),
  constraint storefront_themes_css_object check (jsonb_typeof(css_variables) = 'object')
)
;
create trigger storefront_themes_set_updated_at
  before update on public.storefront_themes
  for each row execute function public.set_updated_at()
;
create table public.shop_storefront_themes (
  shop_id uuid primary key references public.shops (id) on delete cascade,
  theme_id uuid not null references public.storefront_themes (id) on delete restrict,
  customized_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
)
;
create trigger shop_storefront_themes_set_updated_at
  before update on public.shop_storefront_themes
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Sponsored product listings
-- ----------------------------------------------------------------------------
create table public.sponsored_listings (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  seller_user_id uuid not null references auth.users (id) on delete cascade,
  placement text not null default 'search',
  status public.sponsored_listing_status not null default 'draft',
  priority integer not null default 0,
  starts_at timestamptz,
  ends_at timestamptz,
  review_note text,
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sponsored_listings_placement_allowed check (placement in ('search', 'category', 'homepage', 'shop')),
  constraint sponsored_listings_priority_range check (priority between 0 and 1000),
  constraint sponsored_listings_review_note_length check (review_note is null or char_length(btrim(review_note)) between 5 and 500),
  constraint sponsored_listings_date_range check (ends_at is null or starts_at is null or ends_at > starts_at)
)
;
create index sponsored_listings_shop_idx on public.sponsored_listings (shop_id, status)
;
create index sponsored_listings_product_idx on public.sponsored_listings (product_id)
;
create index sponsored_listings_active_idx on public.sponsored_listings (status, starts_at, ends_at)
;
create trigger sponsored_listings_set_updated_at
  before update on public.sponsored_listings
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Seller analytics events (collection only; no PII beyond hashed visitor)
-- ----------------------------------------------------------------------------
create table public.seller_analytics_events (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  event_type public.analytics_event_type not null,
  visitor_hash text,
  metadata jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  constraint seller_analytics_events_metadata_object check (jsonb_typeof(metadata) = 'object'),
  constraint seller_analytics_events_visitor_hash_length check (visitor_hash is null or char_length(visitor_hash) between 8 and 128)
)
;
create index seller_analytics_events_shop_time_idx on public.seller_analytics_events (shop_id, occurred_at desc)
;
create index seller_analytics_events_type_idx on public.seller_analytics_events (shop_id, event_type, occurred_at desc)
;
-- ----------------------------------------------------------------------------
-- Commission rules and records
-- ----------------------------------------------------------------------------
create table public.commission_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  scope text not null default 'global',
  category text,
  shop_id uuid references public.shops (id) on delete cascade,
  rate_basis_points integer not null default 500,
  min_sale_rwf integer not null default 0,
  max_sale_rwf integer,
  min_commission_rwf integer not null default 0,
  is_active boolean not null default true,
  effective_from timestamptz not null default now(),
  effective_to timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint commission_rules_scope_allowed check (scope in ('global', 'category', 'shop')),
  constraint commission_rules_name_length check (char_length(btrim(name)) between 2 and 80),
  constraint commission_rules_rate_range check (rate_basis_points between 0 and 10000),
  constraint commission_rules_sale_bounds check (min_sale_rwf >= 0 and (max_sale_rwf is null or max_sale_rwf >= min_sale_rwf)),
  constraint commission_rules_min_commission check (min_commission_rwf >= 0),
  constraint commission_rules_effective_range check (effective_to is null or effective_to > effective_from)
)
;
create trigger commission_rules_set_updated_at
  before update on public.commission_rules
  for each row execute function public.set_updated_at()
;
create table public.commission_records (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete restrict,
  seller_user_id uuid not null references auth.users (id) on delete restrict,
  product_id uuid references public.products (id) on delete set null,
  order_reference uuid,
  order_item_reference uuid,
  sale_amount_rwf integer not null,
  commission_rate_basis_points integer not null,
  commission_amount_rwf integer not null,
  status public.commission_status not null default 'calculated',
  calculated_at timestamptz not null default now(),
  finalized_at timestamptz,
  reversed_at timestamptz,
  reversal_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint commission_records_sale_amount_range check (sale_amount_rwf between 1 and 1000000000),
  constraint commission_records_rate_range check (commission_rate_basis_points between 0 and 10000),
  constraint commission_records_commission_amount_range check (commission_amount_rwf between 0 and 1000000000),
  constraint commission_records_reversal_reason_length check (reversal_reason is null or char_length(btrim(reversal_reason)) between 5 and 500),
  constraint commission_records_finalized_state check (
    (status = 'finalized' and finalized_at is not null)
    or (status <> 'finalized' and finalized_at is null)
  ),
  constraint commission_records_reversed_state check (
    (status = 'reversed' and reversed_at is not null and reversal_reason is not null)
    or (status <> 'reversed' and reversed_at is null and reversal_reason is null)
  )
)
;
create index commission_records_shop_idx on public.commission_records (shop_id, created_at desc)
;
create index commission_records_status_idx on public.commission_records (status, calculated_at desc)
;
create trigger commission_records_set_updated_at
  before update on public.commission_records
  for each row execute function public.set_updated_at()
;
-- ----------------------------------------------------------------------------
-- Self-scoped helpers
-- ----------------------------------------------------------------------------
create or replace function public.current_user_can_manage_shop_growth(p_shop_id uuid)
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
      select 1 from public.seller_profiles sp
      where sp.user_id = auth.uid() and sp.seller_status = 'approved'::public.seller_status
    )
    and public.current_user_can_manage_shop(p_shop_id)
    and exists (
      select 1 from public.shops s
      where s.id = p_shop_id
        and s.status not in ('suspended'::public.shop_status, 'closed'::public.shop_status)
    );
$$
;
revoke all on function public.current_user_can_manage_shop_growth(uuid) from public, anon
;
grant execute on function public.current_user_can_manage_shop_growth(uuid) to authenticated, service_role
;
-- ----------------------------------------------------------------------------
-- Row Level Security
-- ----------------------------------------------------------------------------
alter table public.product_upload_packages enable row level security
;
alter table public.subscription_plans enable row level security
;
alter table public.seller_subscriptions enable row level security
;
alter table public.seller_product_quotas enable row level security
;
alter table public.storefront_themes enable row level security
;
alter table public.shop_storefront_themes enable row level security
;
alter table public.sponsored_listings enable row level security
;
alter table public.seller_analytics_events enable row level security
;
alter table public.commission_rules enable row level security
;
alter table public.commission_records enable row level security
;
-- Catalogue-like tables: public read active
create policy "Product upload packages: public read active"
  on public.product_upload_packages for select to anon, authenticated
  using (is_active = true)
;
create policy "Subscription plans: public read active"
  on public.subscription_plans for select to anon, authenticated
  using (is_active = true)
;
create policy "Storefront themes: public read active"
  on public.storefront_themes for select to anon, authenticated
  using (is_active = true)
;
-- seller_subscriptions
create policy "Seller subscriptions: owner reads own"
  on public.seller_subscriptions for select to authenticated
  using (
    exists (
      select 1 from public.seller_profiles sp
      where sp.id = seller_subscriptions.seller_profile_id
        and sp.user_id = auth.uid()
    )
  )
;
create policy "Seller subscriptions: AAL2 admin reads all"
  on public.seller_subscriptions for select to authenticated
  using (public.current_user_is_aal2_admin())
;
-- seller_product_quotas
create policy "Seller product quotas: owner reads own"
  on public.seller_product_quotas for select to authenticated
  using (
    exists (
      select 1 from public.seller_profiles sp
      where sp.id = seller_product_quotas.seller_profile_id
        and sp.user_id = auth.uid()
    )
  )
;
create policy "Seller product quotas: AAL2 admin reads all"
  on public.seller_product_quotas for select to authenticated
  using (public.current_user_is_aal2_admin())
;
-- shop_storefront_themes
create policy "Shop storefront themes: members read"
  on public.shop_storefront_themes for select to authenticated
  using (public.current_user_is_shop_member(shop_id))
;
create policy "Shop storefront themes: members manage"
  on public.shop_storefront_themes for all to authenticated
  using (public.current_user_can_manage_shop_growth(shop_id))
  with check (public.current_user_can_manage_shop_growth(shop_id))
;
create policy "Shop storefront themes: AAL2 admin reads all"
  on public.shop_storefront_themes for select to authenticated
  using (public.current_user_is_aal2_admin())
;
-- sponsored_listings
create policy "Sponsored listings: public reads active"
  on public.sponsored_listings for select to anon, authenticated
  using (
    status = 'active'::public.sponsored_listing_status
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or ends_at > now())
  )
;
create policy "Sponsored listings: seller manages own shop"
  on public.sponsored_listings for all to authenticated
  using (public.current_user_can_manage_shop_growth(shop_id))
  with check (public.current_user_can_manage_shop_growth(shop_id) and seller_user_id = auth.uid())
;
create policy "Sponsored listings: AAL2 admin reads all"
  on public.sponsored_listings for select to authenticated
  using (public.current_user_is_aal2_admin())
;
-- seller_analytics_events
create policy "Seller analytics events: anon/auth can insert for active shops"
  on public.seller_analytics_events for insert to anon, authenticated
  with check (
    exists (
      select 1 from public.shops s
      where s.id = seller_analytics_events.shop_id
        and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
    )
  )
;
create policy "Seller analytics events: shop members read"
  on public.seller_analytics_events for select to authenticated
  using (public.current_user_is_shop_member(shop_id))
;
create policy "Seller analytics events: AAL2 admin reads all"
  on public.seller_analytics_events for select to authenticated
  using (public.current_user_is_aal2_admin())
;
-- commission_rules: public read active (for transparency)
create policy "Commission rules: public read active"
  on public.commission_rules for select to anon, authenticated
  using (is_active = true)
;
create policy "Commission rules: AAL2 admin manages"
  on public.commission_rules for all to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin())
;
-- commission_records
create policy "Commission records: seller reads own"
  on public.commission_records for select to authenticated
  using (seller_user_id = auth.uid())
;
create policy "Commission records: AAL2 admin reads all"
  on public.commission_records for select to authenticated
  using (public.current_user_is_aal2_admin())
;
-- ----------------------------------------------------------------------------
-- Grants
-- ----------------------------------------------------------------------------
revoke all on table public.product_upload_packages from public, anon, authenticated
;
revoke all on table public.subscription_plans from public, anon, authenticated
;
revoke all on table public.seller_subscriptions from public, anon, authenticated
;
revoke all on table public.seller_product_quotas from public, anon, authenticated
;
revoke all on table public.storefront_themes from public, anon, authenticated
;
revoke all on table public.shop_storefront_themes from public, anon, authenticated
;
revoke all on table public.sponsored_listings from public, anon, authenticated
;
revoke all on table public.seller_analytics_events from public, anon, authenticated
;
revoke all on table public.commission_rules from public, anon, authenticated
;
revoke all on table public.commission_records from public, anon, authenticated
;
grant select on table public.product_upload_packages to anon, authenticated
;
grant select on table public.subscription_plans to anon, authenticated
;
grant select on table public.storefront_themes to anon, authenticated
;
grant select on table public.commission_rules to anon, authenticated
;
grant select on table public.seller_subscriptions to authenticated
;
grant select on table public.seller_product_quotas to authenticated
;
grant select on table public.shop_storefront_themes to authenticated
;
grant select on table public.sponsored_listings to authenticated
;
grant select on table public.seller_analytics_events to authenticated
;
grant select on table public.commission_records to authenticated
;
grant all on table public.product_upload_packages to service_role
;
grant all on table public.subscription_plans to service_role
;
grant all on table public.seller_subscriptions to service_role
;
grant all on table public.seller_product_quotas to service_role
;
grant all on table public.storefront_themes to service_role
;
grant all on table public.shop_storefront_themes to service_role
;
grant all on table public.sponsored_listings to service_role
;
grant all on table public.seller_analytics_events to service_role
;
grant all on table public.commission_rules to service_role
;
grant all on table public.commission_records to service_role
;
-- ----------------------------------------------------------------------------
-- RPCs
-- ----------------------------------------------------------------------------

-- Request a subscription (creates pending row; never marks active).
create or replace function public.request_subscription(p_plan_id uuid)
returns public.seller_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_seller_profile_id uuid;
  v_plan public.subscription_plans;
  v_row public.seller_subscriptions;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_plan_id is null then
    raise exception 'Plan is required' using errcode = 'P0001';
  end if;

  select sp.id into v_seller_profile_id
  from public.seller_profiles sp
  where sp.user_id = v_user_id and sp.seller_status = 'approved'::public.seller_status;

  if v_seller_profile_id is null then
    raise exception 'An approved seller profile is required' using errcode = '42501';
  end if;

  select * into v_plan from public.subscription_plans where id = p_plan_id and is_active = true;
  if v_plan.id is null then
    raise exception 'Plan not found or inactive' using errcode = 'P0002';
  end if;

  insert into public.seller_subscriptions (seller_profile_id, plan_id, status)
  values (v_seller_profile_id, p_plan_id, 'pending')
  returning * into v_row;

  return v_row;
end;
$$
;
-- Cancel own pending/active subscription.
create or replace function public.cancel_subscription(p_subscription_id uuid, p_reason text)
returns public.seller_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_row public.seller_subscriptions;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required' using errcode = '22023';
  end if;

  select ss.* into v_row
  from public.seller_subscriptions ss
  join public.seller_profiles sp on sp.id = ss.seller_profile_id
  where ss.id = p_subscription_id and sp.user_id = v_user_id
  for update;

  if v_row.id is null then
    raise exception 'Subscription not found' using errcode = 'P0002';
  end if;
  if v_row.status not in ('pending', 'active') then
    raise exception 'Only pending or active subscriptions can be cancelled' using errcode = 'P0001';
  end if;

  update public.seller_subscriptions
  set status = 'cancelled',
      cancelled_at = now(),
      cancellation_reason = v_reason
  where id = p_subscription_id
  returning * into v_row;

  return v_row;
end;
$$
;
-- Admin status change (AAL2).
create or replace function public.admin_set_subscription_status(p_subscription_id uuid, p_status public.subscription_status, p_reason text)
returns public.seller_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_row public.seller_subscriptions;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can change subscription status' using errcode = '42501';
  end if;
  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions' using errcode = '42501';
  end if;
  if p_status is null then
    raise exception 'Status is required' using errcode = 'P0001';
  end if;
  if p_status in ('cancelled') and (v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500) then
    raise exception 'A reason between 5 and 500 characters is required' using errcode = '22023';
  end if;

  select * into v_row from public.seller_subscriptions where id = p_subscription_id for update;
  if v_row.id is null then
    raise exception 'Subscription not found' using errcode = 'P0002';
  end if;

  update public.seller_subscriptions
  set status = p_status,
      cancelled_at = case when p_status = 'cancelled' then now() else null end,
      cancellation_reason = case when p_status = 'cancelled' then v_reason else null end
  where id = p_subscription_id
  returning * into v_row;

  return v_row;
end;
$$
;
-- Request a product upload package entitlement.
create or replace function public.request_product_quota(p_package_id uuid)
returns public.seller_product_quotas
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_seller_profile_id uuid;
  v_pkg public.product_upload_packages;
  v_row public.seller_product_quotas;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_package_id is null then
    raise exception 'Package is required' using errcode = 'P0001';
  end if;

  select sp.id into v_seller_profile_id
  from public.seller_profiles sp
  where sp.user_id = v_user_id and sp.seller_status = 'approved'::public.seller_status;

  if v_seller_profile_id is null then
    raise exception 'An approved seller profile is required' using errcode = '42501';
  end if;

  select * into v_pkg from public.product_upload_packages where id = p_package_id and is_active = true;
  if v_pkg.id is null then
    raise exception 'Package not found or inactive' using errcode = 'P0002';
  end if;

  insert into public.seller_product_quotas (seller_profile_id, package_id, status)
  values (v_seller_profile_id, p_package_id, 'pending')
  returning * into v_row;

  return v_row;
end;
$$
;
-- Set shop storefront theme (premium gating enforced in app; DB records choice).
create or replace function public.set_shop_storefront_theme(p_shop_id uuid, p_theme_id uuid)
returns public.shop_storefront_themes
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_theme public.storefront_themes;
  v_row public.shop_storefront_themes;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.current_user_can_manage_shop_growth(p_shop_id) then
    raise exception 'Not authorized to manage this shop' using errcode = '42501';
  end if;

  select * into v_theme from public.storefront_themes where id = p_theme_id and is_active = true;
  if v_theme.id is null then
    raise exception 'Theme not found or inactive' using errcode = 'P0002';
  end if;

  insert into public.shop_storefront_themes (shop_id, theme_id, customized_by, updated_at)
  values (p_shop_id, p_theme_id, v_user_id, now())
  on conflict (shop_id) do update
    set theme_id = excluded.theme_id,
        customized_by = excluded.customized_by,
        updated_at = now()
  returning * into v_row;

  return v_row;
end;
$$
;
-- Create sponsored listing (seller).
create or replace function public.create_sponsored_listing(p_shop_id uuid, p_product_id uuid, p_placement text default 'search', p_starts_at timestamptz default null, p_ends_at timestamptz default null)
returns public.sponsored_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_row public.sponsored_listings;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.current_user_can_manage_shop_growth(p_shop_id) then
    raise exception 'Not authorized to manage this shop' using errcode = '42501';
  end if;
  if not exists (select 1 from public.products p where p.id = p_product_id and p.shop_id = p_shop_id) then
    raise exception 'Product does not belong to this shop' using errcode = 'P0001';
  end if;

  insert into public.sponsored_listings (shop_id, product_id, seller_user_id, placement, status, starts_at, ends_at)
  values (p_shop_id, p_product_id, v_user_id, coalesce(p_placement, 'search'), 'draft', p_starts_at, p_ends_at)
  returning * into v_row;

  return v_row;
end;
$$
;
-- Admin review sponsored listing.
create or replace function public.admin_review_sponsored_listing(p_listing_id uuid, p_status public.sponsored_listing_status, p_note text default null)
returns public.sponsored_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_row public.sponsored_listings;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can review sponsored listings' using errcode = '42501';
  end if;
  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions' using errcode = '42501';
  end if;
  if p_status not in ('active', 'rejected', 'paused') then
    raise exception 'Invalid review status' using errcode = 'P0001';
  end if;
  if p_status = 'rejected' and (v_note is null or char_length(v_note) < 5 or char_length(v_note) > 500) then
    raise exception 'A reason between 5 and 500 characters is required' using errcode = '22023';
  end if;

  select * into v_row from public.sponsored_listings where id = p_listing_id for update;
  if v_row.id is null then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;

  update public.sponsored_listings
  set status = p_status,
      review_note = case when p_status = 'rejected' then v_note else review_note end,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  where id = p_listing_id
  returning * into v_row;

  return v_row;
end;
$$
;
-- Record analytics event (also allowed via direct insert policy).
create or replace function public.record_analytics_event(p_shop_id uuid, p_event_type public.analytics_event_type, p_product_id uuid default null, p_visitor_hash text default null, p_metadata jsonb default '{}'::jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.shops s where s.id = p_shop_id and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)) then
    raise exception 'Shop not available' using errcode = 'P0001';
  end if;
  if p_metadata is null or jsonb_typeof(p_metadata) <> 'object' then
    raise exception 'Metadata must be an object' using errcode = 'P0001';
  end if;

  insert into public.seller_analytics_events (shop_id, product_id, event_type, visitor_hash, metadata)
  values (p_shop_id, p_product_id, p_event_type, p_visitor_hash, p_metadata)
  returning id into v_id;

  return v_id;
end;
$$
;
-- Analytics summary for a shop (seller/admin).
create or replace function public.get_seller_analytics_summary(p_shop_id uuid, p_from timestamptz default null, p_to timestamptz default null)
returns table (event_type public.analytics_event_type, event_count bigint, first_event timestamptz, last_event timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select e.event_type, count(*)::bigint, min(e.occurred_at), max(e.occurred_at)
  from public.seller_analytics_events e
  where e.shop_id = p_shop_id
    and (p_from is null or e.occurred_at >= p_from)
    and (p_to is null or e.occurred_at <= p_to)
    and (
      public.current_user_is_shop_member(e.shop_id)
      or public.current_user_is_aal2_admin()
    )
  group by e.event_type
  order by e.event_type;
$$
;
-- Calculate commission record (system/admin/service).
create or replace function public.calculate_commission(
  p_shop_id uuid,
  p_sale_amount_rwf integer,
  p_category text default null,
  p_product_id uuid default null,
  p_order_reference uuid default null,
  p_order_item_reference uuid default null,
  p_seller_user_id uuid default null
)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rate integer := 500;
  v_rule public.commission_rules;
  v_seller uuid;
  v_amount integer;
  v_row public.commission_records;
begin
  if auth.uid() is not null and not public.current_user_is_aal2_admin() and not public.current_user_can_manage_shop_growth(p_shop_id) then
    -- allow service_role (auth.uid null) and admins/managers
    if auth.uid() is not null then
      raise exception 'Not authorized to calculate commissions' using errcode = '42501';
    end if;
  end if;

  if p_sale_amount_rwf is null or p_sale_amount_rwf < 1 or p_sale_amount_rwf > 1000000000 then
    raise exception 'Sale amount must be between 1 and 1000000000' using errcode = 'P0001';
  end if;

  -- Resolve seller user id.
  if p_seller_user_id is not null then
    v_seller := p_seller_user_id;
  else
    select s.owner_id into v_seller from public.shops s where s.id = p_shop_id;
  end if;
  if v_seller is null then
    raise exception 'Shop not found' using errcode = 'P0002';
  end if;

  -- Pick best matching active rule.
  select * into v_rule
  from public.commission_rules r
  where r.is_active = true
    and (r.effective_from is null or r.effective_from <= now())
    and (r.effective_to is null or r.effective_to > now())
    and (r.min_sale_rwf is null or p_sale_amount_rwf >= r.min_sale_rwf)
    and (r.max_sale_rwf is null or p_sale_amount_rwf <= r.max_sale_rwf)
    and (
      (r.scope = 'shop' and r.shop_id = p_shop_id)
      or (r.scope = 'category' and r.category = p_category)
      or (r.scope = 'global')
    )
  order by
    case r.scope when 'shop' then 0 when 'category' then 1 else 2 end,
    r.effective_from desc
  limit 1;

  if v_rule.id is not null then
    v_rate := v_rule.rate_basis_points;
  end if;

  v_amount := (p_sale_amount_rwf::bigint * v_rate::bigint / 10000)::integer;
  if v_amount < 0 then v_amount := 0; end if;

  insert into public.commission_records (
    shop_id, seller_user_id, product_id, order_reference, order_item_reference,
    sale_amount_rwf, commission_rate_basis_points, commission_amount_rwf, status
  ) values (
    p_shop_id, v_seller, p_product_id, p_order_reference, p_order_item_reference,
    p_sale_amount_rwf, v_rate, v_amount, 'calculated'
  )
  returning * into v_row;

  return v_row;
end;
$$
;
create or replace function public.admin_finalize_commission(p_record_id uuid, p_reason text default null)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.commission_records;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can finalize commissions' using errcode = '42501';
  end if;
  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions' using errcode = '42501';
  end if;

  select * into v_row from public.commission_records where id = p_record_id for update;
  if v_row.id is null then
    raise exception 'Commission record not found' using errcode = 'P0002';
  end if;
  if v_row.status not in ('calculated', 'pending') then
    raise exception 'Only calculated or pending commissions can be finalized' using errcode = 'P0001';
  end if;

  update public.commission_records
  set status = 'finalized', finalized_at = now()
  where id = p_record_id
  returning * into v_row;

  return v_row;
end;
$$
;
create or replace function public.admin_reverse_commission(p_record_id uuid, p_reason text)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_row public.commission_records;
begin
  if not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can reverse commissions' using errcode = '42501';
  end if;
  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required' using errcode = '22023';
  end if;

  select * into v_row from public.commission_records where id = p_record_id for update;
  if v_row.id is null then
    raise exception 'Commission record not found' using errcode = 'P0002';
  end if;
  if v_row.status = 'reversed' then
    raise exception 'Commission already reversed' using errcode = 'P0001';
  end if;

  update public.commission_records
  set status = 'reversed',
      reversed_at = now(),
      reversal_reason = v_reason
  where id = p_record_id
  returning * into v_row;

  return v_row;
end;
$$
;
-- Premium theme eligibility helper.
create or replace function public.seller_can_use_premium_theme(p_user_id uuid, p_theme_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1 from public.storefront_themes t
      where t.id = p_theme_id and t.tier = 'standard'::public.theme_tier
    )
    or exists (
      select 1
      from public.seller_subscriptions ss
      join public.subscription_plans sp on sp.id = ss.plan_id
      join public.seller_profiles prof on prof.id = ss.seller_profile_id
      where prof.user_id = p_user_id
        and ss.status in ('pending', 'active')
        and sp.premium_themes_included = true
    );
$$
;
-- Product upload limit helper.
create or replace function public.seller_product_count(p_shop_id uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.products where shop_id = p_shop_id;
$$
;
create or replace function public.seller_can_add_product(p_shop_id uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_limit integer := 25;
  v_count integer;
  v_owner uuid;
begin
  select s.owner_id into v_owner from public.shops s where s.id = p_shop_id;
  if v_owner is null then
    return false;
  end if;

  select coalesce(sp.product_upload_limit, 25) into v_limit
  from public.seller_subscriptions ss
  join public.subscription_plans sp on sp.id = ss.plan_id
  join public.seller_profiles prof on prof.id = ss.seller_profile_id
  where prof.user_id = v_owner
    and ss.status in ('pending', 'active')
  order by ss.created_at desc
  limit 1;

  -- fallback to default plan limit if none
  if v_limit is null then
    v_limit := 25;
  end if;

  select public.seller_product_count(p_shop_id) into v_count;
  return v_count < v_limit;
end;
$$
;
-- Grants for RPCs
revoke all on function public.request_subscription(uuid) from public, anon
;
revoke all on function public.cancel_subscription(uuid, text) from public, anon
;
revoke all on function public.admin_set_subscription_status(uuid, public.subscription_status, text) from public, anon
;
revoke all on function public.request_product_quota(uuid) from public, anon
;
revoke all on function public.set_shop_storefront_theme(uuid, uuid) from public, anon
;
revoke all on function public.create_sponsored_listing(uuid, uuid, text, timestamptz, timestamptz) from public, anon
;
revoke all on function public.admin_review_sponsored_listing(uuid, public.sponsored_listing_status, text) from public, anon
;
revoke all on function public.record_analytics_event(uuid, public.analytics_event_type, uuid, text, jsonb) from public, anon
;
revoke all on function public.get_seller_analytics_summary(uuid, timestamptz, timestamptz) from public, anon
;
revoke all on function public.calculate_commission(uuid, integer, text, uuid, uuid, uuid, uuid) from public, anon
;
revoke all on function public.admin_finalize_commission(uuid, text) from public, anon
;
revoke all on function public.admin_reverse_commission(uuid, text) from public, anon
;
revoke all on function public.seller_can_use_premium_theme(uuid, uuid) from public, anon
;
revoke all on function public.seller_product_count(uuid) from public, anon
;
revoke all on function public.seller_can_add_product(uuid) from public, anon
;
grant execute on function public.request_subscription(uuid) to authenticated, service_role
;
grant execute on function public.cancel_subscription(uuid, text) to authenticated, service_role
;
grant execute on function public.admin_set_subscription_status(uuid, public.subscription_status, text) to authenticated, service_role
;
grant execute on function public.request_product_quota(uuid) to authenticated, service_role
;
grant execute on function public.set_shop_storefront_theme(uuid, uuid) to authenticated, service_role
;
grant execute on function public.create_sponsored_listing(uuid, uuid, text, timestamptz, timestamptz) to authenticated, service_role
;
grant execute on function public.admin_review_sponsored_listing(uuid, public.sponsored_listing_status, text) to authenticated, service_role
;
grant execute on function public.record_analytics_event(uuid, public.analytics_event_type, uuid, text, jsonb) to anon, authenticated, service_role
;
grant execute on function public.get_seller_analytics_summary(uuid, timestamptz, timestamptz) to authenticated, service_role
;
grant execute on function public.calculate_commission(uuid, integer, text, uuid, uuid, uuid, uuid) to authenticated, service_role
;
grant execute on function public.admin_finalize_commission(uuid, text) to authenticated, service_role
;
grant execute on function public.admin_reverse_commission(uuid, text) to authenticated, service_role
;
grant execute on function public.seller_can_use_premium_theme(uuid, uuid) to authenticated, service_role
;
grant execute on function public.seller_product_count(uuid) to authenticated, service_role
;
grant execute on function public.seller_can_add_product(uuid) to authenticated, service_role