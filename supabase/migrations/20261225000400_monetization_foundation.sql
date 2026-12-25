-- ============================================================================
-- Weitrade monetization foundation
-- Mandatory seller subscriptions with USD-cent pricing, quotas, expiration,
-- renewal, payment records and paused listings.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Versioned subscription plans
-- ----------------------------------------------------------------------------
alter table public.subscription_plans
  add column if not exists price_cents integer not null default 0,
  add column if not exists currency text not null default 'USD',
  add column if not exists duration_days integer,
  add column if not exists shop_limit integer not null default 1,
  add column if not exists version integer not null default 1,
  add column if not exists is_current boolean not null default true,
  add column if not exists superseded_by uuid references public.subscription_plans (id) on delete set null,
  add column if not exists effective_from timestamptz not null default now(),
  add column if not exists effective_to timestamptz,
  add column if not exists premium_customization boolean not null default false,
  add column if not exists advanced_analytics boolean not null default false,
  add column if not exists sponsored_listing_eligibility boolean not null default false,
  add column if not exists international_selling text not null default 'basic',
  add column if not exists priority_support boolean not null default false;

alter table public.subscription_plans
  drop constraint if exists subscription_plans_international_selling_check;
alter table public.subscription_plans
  add constraint subscription_plans_international_selling_check
  check (international_selling in ('basic', 'full'));

alter table public.subscription_plans
  drop constraint if exists subscription_plans_billing_interval;
alter table public.subscription_plans
  drop constraint if exists subscription_plans_billing_interval_check;
alter table public.subscription_plans
  add constraint subscription_plans_billing_interval_check
  check (billing_interval in ('daily', 'weekly', 'monthly', 'yearly', 'one_time'));

-- Seed the approved startup plans. Existing plans are retained for sellers who
-- already paid for them; only the new current plans are shown in the catalogue.
insert into public.subscription_plans (
  code, name, description, price_cents, currency, duration_days, billing_interval,
  product_limit, shop_limit, theme_tier, premium_customization, advanced_analytics,
  sponsored_listing_eligibility, international_selling, priority_support,
  commission_rate_bp, is_active, is_current, version
)
values
  ('daily', 'Daily', '24 hours of selling with basic tools.', 99, 'USD', 1, 'daily', 5, 1, 'standard', false, false, false, 'basic', false, 500, true, true, 1),
  ('weekly', 'Weekly', 'Seven days of selling with basic tools.', 290, 'USD', 7, 'weekly', 20, 1, 'standard', false, false, false, 'basic', false, 500, true, true, 1),
  ('monthly', 'Monthly', 'Thirty days with premium customization and analytics.', 400, 'USD', 30, 'monthly', 50, 2, 'premium', true, true, true, 'full', false, 500, true, true, 1),
  ('yearly', 'Yearly', 'Best value: 365 days with priority support.', 999, 'USD', 365, 'yearly', 300, 3, 'premium', true, true, true, 'full', true, 500, true, true, 1)
on conflict (code) do update
set name = excluded.name,
    description = excluded.description,
    price_cents = excluded.price_cents,
    currency = excluded.currency,
    duration_days = excluded.duration_days,
    billing_interval = excluded.billing_interval,
    product_limit = excluded.product_limit,
    shop_limit = excluded.shop_limit,
    theme_tier = excluded.theme_tier,
    premium_customization = excluded.premium_customization,
    advanced_analytics = excluded.advanced_analytics,
    sponsored_listing_eligibility = excluded.sponsored_listing_eligibility,
    international_selling = excluded.international_selling,
    priority_support = excluded.priority_support,
    commission_rate_bp = excluded.commission_rate_bp,
    is_active = true,
    is_current = true,
    version = excluded.version,
    updated_at = now();

update public.subscription_plans
set is_current = false
where code not in ('daily', 'weekly', 'monthly', 'yearly');

-- ----------------------------------------------------------------------------
-- 2. Seller subscription usage and lifecycle columns
-- ----------------------------------------------------------------------------
alter table public.seller_subscriptions
  add column if not exists product_uploads_used integer not null default 0,
  add column if not exists shop_creations_used integer not null default 0,
  add column if not exists renewal_of uuid references public.seller_subscriptions (id) on delete set null,
  add column if not exists auto_renew boolean not null default false,
  add column if not exists paused_listings_restored boolean not null default false;

alter table public.seller_subscriptions
  drop constraint if exists seller_subscriptions_status_check;
alter table public.seller_subscriptions
  add constraint seller_subscriptions_status_check
  check (status in ('pending', 'active', 'expired', 'cancelled', 'past_due', 'paused'));

-- ----------------------------------------------------------------------------
-- 3. Product upload idempotency and subscription-paused listings
-- ----------------------------------------------------------------------------
alter table public.products
  add column if not exists upload_request_id uuid not null default gen_random_uuid(),
  add column if not exists subscription_paused boolean not null default false;

create unique index if not exists products_upload_request_id_uidx
  on public.products (upload_request_id);

-- ----------------------------------------------------------------------------
-- 4. Payment records and webhook idempotency
-- ----------------------------------------------------------------------------
create table if not exists public.subscription_payments (
  id uuid primary key default gen_random_uuid(),
  seller_profile_id uuid not null references public.seller_profiles (id) on delete cascade,
  subscription_id uuid references public.seller_subscriptions (id) on delete set null,
  plan_id uuid not null references public.subscription_plans (id) on delete restrict,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  status text not null default 'pending'
    check (status in ('pending', 'succeeded', 'failed', 'refunded', 'partially_refunded', 'cancelled')),
  provider text not null default 'manual',
  provider_reference text,
  idempotency_key text not null unique,
  failure_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  failed_at timestamptz,
  refunded_at timestamptz,
  refund_amount_cents integer not null default 0 check (refund_amount_cents >= 0)
);

create index if not exists subscription_payments_seller_idx
  on public.subscription_payments (seller_profile_id, created_at desc);
create index if not exists subscription_payments_status_idx
  on public.subscription_payments (status);

alter table public.subscription_payments enable row level security;

create policy "Subscription payments: owner read" on public.subscription_payments
  for select to authenticated
  using (public.current_user_owns_seller_profile(seller_profile_id));
create policy "Subscription payments: admin read" on public.subscription_payments
  for select to authenticated
  using (public.current_user_is_admin());
create policy "Subscription payments: admin update" on public.subscription_payments
  for update to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

grant select on public.subscription_payments to authenticated;

create table if not exists public.subscription_payment_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  event_type text,
  payload jsonb not null default '{}'::jsonb,
  processing_status text not null default 'received'
    check (processing_status in ('received', 'processed', 'failed', 'duplicate')),
  error_message text,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  unique (provider, event_id)
);

alter table public.subscription_payment_events enable row level security;
create policy "Subscription payment events: admin read" on public.subscription_payment_events
  for select to authenticated
  using (public.current_user_is_admin());

create table if not exists public.subscription_events (
  id uuid primary key default gen_random_uuid(),
  subscription_id uuid references public.seller_subscriptions (id) on delete cascade,
  seller_profile_id uuid references public.seller_profiles (id) on delete cascade,
  event_type text not null,
  actor_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.subscription_events enable row level security;
create policy "Subscription events: owner read" on public.subscription_events
  for select to authenticated
  using (seller_profile_id is not null and public.current_user_owns_seller_profile(seller_profile_id));
create policy "Subscription events: admin read" on public.subscription_events
  for select to authenticated
  using (public.current_user_is_admin());

-- ----------------------------------------------------------------------------
-- 5. Entitlement helper
-- ----------------------------------------------------------------------------
create or replace function public.effective_seller_plan(p_owner text)
returns public.subscription_plans
language sql stable security invoker set search_path = ''
as $$
  select p.* from public.seller_profiles s
  join public.seller_subscriptions sub on sub.seller_profile_id = s.id
  join public.subscription_plans p on p.id = sub.plan_id
  where s.user_id = p_owner
    and sub.status = 'active'
    and sub.starts_at <= now()
    and (sub.ends_at is null or sub.ends_at > now())
    and p.is_active
  order by sub.created_at desc, sub.id desc limit 1
$$;

-- ----------------------------------------------------------------------------
-- 6. Product quota: consumed once per insert, across all shops owned by seller
-- ----------------------------------------------------------------------------
create or replace function public.enforce_product_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner text;
  v_subscription_id uuid;
  v_limit integer;
  v_used integer;
begin
  if new.shop_id is not null then
    select owner_id into v_owner from public.shops where id = new.shop_id;
    if v_owner is distinct from public.current_app_user_id() then
      return new;
    end if;
  end if;
  select owner_id into strict v_owner from public.shops where id = new.shop_id for no key update;
  select ss.id, coalesce(p.product_limit, 0), coalesce(ss.product_uploads_used, 0)
    into v_subscription_id, v_limit, v_used
    from public.seller_profiles sp
    left join public.seller_subscriptions ss
      on ss.seller_profile_id = sp.id
     and ss.status = 'active'
     and ss.starts_at <= now()
     and (ss.ends_at is null or ss.ends_at > now())
    left join public.subscription_plans p on p.id = ss.plan_id and p.is_active
   where sp.user_id = v_owner
   order by ss.created_at desc nulls last, ss.id desc nulls last
   limit 1;

  if v_subscription_id is null then
    v_limit := 0;
  end if;

  -- Existing products always count, even if an upload counter was reset. Deleted
  -- products cannot push the consumed counter below its historical high water mark.
  begin
    declare
      v_product_count integer;
    begin
      select count(*) into v_product_count
        from public.products pr
        join public.shops sh on sh.id = pr.shop_id
       where sh.owner_id::text = v_owner;
      if v_product_count > v_used then
        v_used := v_product_count;
      end if;
    end;
  end;

  if v_used >= v_limit then
    raise exception 'Product quota exceeded' using errcode = 'P0001';
  end if;

  update public.seller_subscriptions
     set product_uploads_used = product_uploads_used + 1
   where id = v_subscription_id;

  return new;
end;
$$;

drop trigger if exists products_enforce_quota on public.products;
create trigger products_enforce_quota
  before insert on public.products
  for each row execute function public.enforce_product_quota();

-- ----------------------------------------------------------------------------
-- 7. Shop quota
-- ----------------------------------------------------------------------------
create or replace function public.enforce_shop_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_used integer;
  v_subscription_id uuid;
begin
  if new.owner_id::text is distinct from public.current_app_user_id() then
    return new;
  end if;
  select ss.id, coalesce(p.shop_limit, 1), count(s.id)
    into v_subscription_id, v_limit, v_used
    from public.seller_profiles sp
    left join public.seller_subscriptions ss
      on ss.seller_profile_id = sp.id
     and ss.status = 'active'
     and ss.starts_at <= now()
     and (ss.ends_at is null or ss.ends_at > now())
    left join public.subscription_plans p on p.id = ss.plan_id and p.is_active
    left join public.shops s on s.owner_id::text = sp.user_id
   where sp.user_id = new.owner_id::text
   group by ss.id, p.shop_limit
   order by ss.created_at desc nulls last, ss.id desc nulls last
   limit 1;

  if v_subscription_id is null then
    v_limit := 10;
  end if;

  if v_used >= v_limit then
    raise exception 'Shop quota exceeded' using errcode = 'P0001';
  end if;

  if v_subscription_id is not null then
    update public.seller_subscriptions
       set shop_creations_used = shop_creations_used + 1
     where id = v_subscription_id;
  end if;

  return new;
end;
$$;

drop trigger if exists shops_enforce_quota on public.shops;
create trigger shops_enforce_quota
  before insert on public.shops
  for each row execute function public.enforce_shop_quota();

-- ----------------------------------------------------------------------------
-- 8. Expiration pausing and renewal restoration
-- ----------------------------------------------------------------------------
create or replace function public.expire_seller_subscriptions()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
begin
  with expired as (
    update public.seller_subscriptions
       set status = 'expired'
     where status = 'active'
       and ends_at is not null
       and ends_at <= now()
     returning id, seller_profile_id
  )
  select count(*) into v_count from expired;

  update public.products p
     set subscription_paused = true
   where p.status = 'published'
     and p.subscription_paused = false
     and exists (
       select 1 from public.shops s
       join public.seller_profiles sp on sp.user_id = s.owner_id
       join public.seller_subscriptions ss on ss.seller_profile_id = sp.id
       where s.id = p.shop_id
         and ss.status = 'expired'
     );

  return v_count;
end;
$$;

create or replace function public.restore_paused_listings(p_subscription_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner text;
  v_count integer := 0;
begin
  select sp.user_id into v_owner
    from public.seller_subscriptions ss
    join public.seller_profiles sp on sp.id = ss.seller_profile_id
   where ss.id = p_subscription_id;

  update public.products p
     set subscription_paused = false
   where p.subscription_paused = true
     and p.status = 'published'
     and exists (
       select 1 from public.shops s
       where s.id = p.shop_id and s.owner_id = v_owner
     );

  get diagnostics v_count = row_count;
  update public.seller_subscriptions
     set paused_listings_restored = true
   where id = p_subscription_id;
  return v_count;
end;
$$;

-- ----------------------------------------------------------------------------
-- 9. Payment activation (test/admin controlled; verified webhooks call this)
-- ----------------------------------------------------------------------------
create or replace function public.activate_subscription_from_payment(
  p_payment_id uuid,
  p_webhook_secret text
)
returns public.seller_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.subscription_payments;
  v_plan public.subscription_plans;
  v_sub public.seller_subscriptions;
  v_configured_secret text := current_setting('app.payment_webhook_secret', true);
begin
  if v_configured_secret is null or v_configured_secret = '' or v_configured_secret <> p_webhook_secret then
    raise exception 'Webhook secret mismatch' using errcode = '42501';
  end if;

  select * into v_payment from public.subscription_payments where id = p_payment_id for update;
  if v_payment.id is null then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if v_payment.status <> 'succeeded' then
    raise exception 'Payment is not succeeded' using errcode = 'P0001';
  end if;

  select * into v_plan from public.subscription_plans where id = v_payment.plan_id;
  insert into public.seller_subscriptions (
    seller_profile_id, plan_id, status, starts_at, ends_at, renewal_of
  )
  values (
    v_payment.seller_profile_id,
    v_payment.plan_id,
    'active',
    now(),
    case when v_plan.duration_days is null then null else now() + (v_plan.duration_days || ' days')::interval end,
    (select id from public.seller_subscriptions where seller_profile_id = v_payment.seller_profile_id order by created_at desc limit 1)
  )
  returning * into v_sub;

  update public.subscription_payments
     set subscription_id = v_sub.id
   where id = v_payment.id;

  insert into public.subscription_events (subscription_id, seller_profile_id, event_type, metadata)
  values (v_sub.id, v_payment.seller_profile_id, 'activated_from_payment', jsonb_build_object('payment_id', v_payment.id));

  perform public.restore_paused_listings(v_sub.id);
  return v_sub;
end;
$$;

revoke all on function public.activate_subscription_from_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.activate_subscription_from_payment(uuid, text) to authenticated;

-- Admin/test assignment should use the approved plan duration when no end date is supplied.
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
  v_plan public.subscription_plans;
  v_ends_at timestamptz := p_ends_at;
begin
  if auth.uid() is null or not public.current_user_is_aal2_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.seller_profiles where id = p_seller_profile_id) then
    raise exception 'Seller profile not found' using errcode = 'P0002';
  end if;
  select * into v_plan from public.subscription_plans where id = p_plan_id and is_active = true;
  if v_plan.id is null then
    raise exception 'Plan not found or inactive' using errcode = 'P0002';
  end if;
  if v_ends_at is null and v_plan.duration_days is not null then
    v_ends_at := p_starts_at + (v_plan.duration_days || ' days')::interval;
  end if;
  insert into public.seller_subscriptions (seller_profile_id, plan_id, status, starts_at, ends_at)
  values (p_seller_profile_id, p_plan_id, 'active', p_starts_at, v_ends_at)
  returning * into v_sub;
  insert into public.subscription_events (subscription_id, seller_profile_id, event_type, metadata)
  values (v_sub.id, p_seller_profile_id, 'assigned_by_admin', jsonb_build_object('plan_code', v_plan.code));
  return v_sub;
end;
$$;

revoke all on function public.admin_assign_subscription(uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_assign_subscription(uuid, uuid, timestamptz, timestamptz) to authenticated;

-- ----------------------------------------------------------------------------
-- 10. Subscription expiry reminder helper
-- ----------------------------------------------------------------------------
create or replace function public.subscription_expiry_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer := 0;
begin
  insert into public.notifications (user_id, type, title, body, link)
  select sp.user_id, 'subscription_expiring', 'Subscription expiring soon',
         'Your ' || pl.name || ' subscription expires on ' || to_char(ss.ends_at, 'YYYY-MM-DD') || '.',
         '/seller/subscriptions'
    from public.seller_subscriptions ss
    join public.seller_profiles sp on sp.id = ss.seller_profile_id
    join public.subscription_plans pl on pl.id = ss.plan_id
   where ss.status = 'active'
     and ss.ends_at is not null
     and ss.ends_at between now() and now() + interval '3 days'
     and not exists (
       select 1 from public.notifications n
       where n.user_id = sp.user_id
         and n.type = 'subscription_expiring'
         and n.created_at > now() - interval '1 day'
     );
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.subscription_expiry_reminders() from public, anon, authenticated;
grant execute on function public.subscription_expiry_reminders() to authenticated;

create or replace function public.shop_entitlements(p_shop_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_owner text := public.current_app_user_id();
  v_plan public.subscription_plans;
  v_used bigint := 0;
begin
  if v_owner is null or (p_shop_id is not null and not
    (public.current_user_can_manage_shop(p_shop_id) or public.current_user_is_aal2_admin())) then
    raise exception 'Shop access denied' using errcode = '42501';
  end if;
  if p_shop_id is not null then
    select owner_id into strict v_owner from public.shops where id = p_shop_id;
  end if;
  select greatest(
    coalesce((select ss.product_uploads_used from public.seller_subscriptions ss join public.seller_profiles sp on sp.id=ss.seller_profile_id where sp.user_id=v_owner and ss.status='active' and ss.starts_at<=now() and (ss.ends_at is null or ss.ends_at>now()) order by ss.created_at desc limit 1),0),
    (select count(*) from public.products pr join public.shops sh on sh.id=pr.shop_id where sh.owner_id::text=v_owner and pr.subscription_paused=false)
  ) into v_used;
  v_plan := public.effective_seller_plan(v_owner);
  return jsonb_build_object('name', coalesce(v_plan.name, 'Free'),
    'premium', (coalesce(v_plan.premium_customization, false) or v_plan.theme_tier = 'premium'),
    'sponsored', (coalesce(v_plan.sponsored_listing_eligibility, false) or coalesce(v_plan.sponsored_allowed, false)),
    'analytics', coalesce(v_plan.advanced_analytics, false),
    'international', coalesce(v_plan.international_selling, 'basic'),
    'prioritySupport', coalesce(v_plan.priority_support, false),
    'limit', coalesce(v_plan.product_limit, 0),
    'shopLimit', coalesce(v_plan.shop_limit, 10),
    'used', v_used);
end;
$$;
revoke all on function public.shop_entitlements(uuid) from public, anon;
grant execute on function public.shop_entitlements(uuid) to authenticated;
