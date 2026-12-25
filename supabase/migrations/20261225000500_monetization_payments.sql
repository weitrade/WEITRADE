-- ============================================================================
-- Weitrade monetization payment lifecycle
-- Seller-created pending payments, webhook-safe activation, refunds and
-- cancellation hardening. No provider SDK is required; the app maps any
-- configured provider into these records.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Cancelled subscriptions pause published listings
-- ----------------------------------------------------------------------------
create or replace function public.admin_cancel_subscription(
  p_subscription_id uuid,
  p_reason text
)
returns public.seller_subscriptions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.seller_subscriptions;
  v_reason text := nullif(btrim(p_reason), '');
  v_owner text;
begin
  if auth.uid() is null or not public.current_user_is_aal2_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'Cancellation reason must be 5 to 500 characters' using errcode = '22023';
  end if;

  select * into v_sub from public.seller_subscriptions where id = p_subscription_id for update;
  if v_sub.id is null then
    raise exception 'Subscription not found' using errcode = 'P0002';
  end if;
  if v_sub.status = 'cancelled' then
    return v_sub;
  end if;

  update public.seller_subscriptions
     set status = 'cancelled',
         cancelled_at = now(),
         cancelled_by = public.current_app_user_id()
   where id = v_sub.id
   returning * into v_sub;

  select sp.user_id into v_owner
    from public.seller_profiles sp
   where sp.id = v_sub.seller_profile_id;
  update public.products p
     set subscription_paused = true
   where p.status = 'published'
     and p.subscription_paused = false
     and exists (
       select 1 from public.shops s
       where s.id = p.shop_id and s.owner_id = v_owner
     );

  insert into public.subscription_events (subscription_id, seller_profile_id, event_type, actor_id, metadata)
  values (v_sub.id, v_sub.seller_profile_id, 'cancelled_by_admin', public.current_app_user_id(), jsonb_build_object('reason', v_reason));

  return v_sub;
end;
$$;

revoke all on function public.admin_cancel_subscription(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_cancel_subscription(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Seller-created pending payment records
-- ----------------------------------------------------------------------------
create or replace function public.create_subscription_payment(
  p_plan_id uuid,
  p_idempotency_key text
)
returns public.subscription_payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user text := public.current_app_user_id();
  v_profile_id uuid;
  v_plan public.subscription_plans;
  v_payment public.subscription_payments;
  v_key text := nullif(btrim(p_idempotency_key), '');
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if v_key is null then
    raise exception 'Idempotency key is required' using errcode = '22023';
  end if;

  select id into v_profile_id
    from public.seller_profiles
   where user_id = v_user
   limit 1;
  if v_profile_id is null then
    raise exception 'Seller profile not found' using errcode = 'P0002';
  end if;

  select * into v_plan
    from public.subscription_plans
   where id = p_plan_id
     and is_active = true
     and is_current = true;
  if v_plan.id is null then
    raise exception 'Plan not found or inactive' using errcode = 'P0002';
  end if;

  insert into public.subscription_payments (
    seller_profile_id, plan_id, amount_cents, currency, status, provider, idempotency_key
  )
  values (
    v_profile_id, v_plan.id, v_plan.price_cents, v_plan.currency, 'pending', 'manual', v_key
  )
  on conflict (idempotency_key) do nothing
  returning * into v_payment;

  if v_payment.id is null then
    select * into v_payment
      from public.subscription_payments
     where idempotency_key = v_key;
  end if;

  insert into public.subscription_events (seller_profile_id, event_type, actor_id, metadata)
  values (v_profile_id, 'payment_created', v_user, jsonb_build_object('payment_id', v_payment.id, 'plan_code', v_plan.code));

  return v_payment;
end;
$$;

revoke all on function public.create_subscription_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.create_subscription_payment(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 3. Webhook-safe payment status and activation
-- ----------------------------------------------------------------------------
create or replace function public.mark_subscription_payment_succeeded(
  p_payment_id uuid,
  p_provider_reference text,
  p_webhook_secret text
)
returns public.subscription_payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.subscription_payments;
  v_secret text := current_setting('app.payment_webhook_secret', true);
begin
  if v_secret is null or v_secret = '' or v_secret <> p_webhook_secret then
    raise exception 'Webhook secret mismatch' using errcode = '42501';
  end if;

  select * into v_payment from public.subscription_payments where id = p_payment_id for update;
  if v_payment.id is null then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if v_payment.status = 'succeeded' then
    if p_provider_reference is not null and p_provider_reference <> '' then
      update public.subscription_payments
         set provider_reference = coalesce(provider_reference, p_provider_reference)
       where id = v_payment.id
       returning * into v_payment;
    end if;
    return v_payment;
  end if;
  if v_payment.status not in ('pending', 'failed') then
    raise exception 'Payment cannot be marked succeeded' using errcode = 'P0001';
  end if;

  update public.subscription_payments
     set status = 'succeeded',
         provider_reference = coalesce(nullif(btrim(p_provider_reference), ''), provider_reference),
         paid_at = now(),
         failure_reason = null
   where id = v_payment.id
   returning * into v_payment;

  return v_payment;
end;
$$;

revoke all on function public.mark_subscription_payment_succeeded(uuid, text, text) from public, anon, authenticated;
grant execute on function public.mark_subscription_payment_succeeded(uuid, text, text) to anon, authenticated;

create or replace function public.record_subscription_payment_event(
  p_provider text,
  p_event_id text,
  p_event_type text,
  p_payload jsonb,
  p_webhook_secret text
)
returns public.subscription_payment_events
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_event public.subscription_payment_events;
  v_secret text := current_setting('app.payment_webhook_secret', true);
begin
  if v_secret is null or v_secret = '' or v_secret <> p_webhook_secret then
    raise exception 'Webhook secret mismatch' using errcode = '42501';
  end if;
  insert into public.subscription_payment_events (provider, event_id, event_type, payload, processing_status)
  values (p_provider, p_event_id, p_event_type, coalesce(p_payload, '{}'::jsonb), 'received')
  on conflict (provider, event_id) do update
    set processing_status = 'duplicate'
  returning * into v_event;
  return v_event;
end;
$$;

revoke all on function public.record_subscription_payment_event(text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.record_subscription_payment_event(text, text, text, jsonb, text) to anon, authenticated;

-- activate already exists; make it webhook-callable without a user session.
revoke all on function public.activate_subscription_from_payment(uuid, text) from public, anon, authenticated;
grant execute on function public.activate_subscription_from_payment(uuid, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. Admin refunds
-- ----------------------------------------------------------------------------
create or replace function public.admin_refund_payment(
  p_payment_id uuid,
  p_refund_amount_cents integer,
  p_reason text
)
returns public.subscription_payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.subscription_payments;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if auth.uid() is null or not public.current_user_is_aal2_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'Refund reason must be 5 to 500 characters' using errcode = '22023';
  end if;
  if p_refund_amount_cents < 0 then
    raise exception 'Refund amount must be non-negative' using errcode = '22023';
  end if;

  select * into v_payment from public.subscription_payments where id = p_payment_id for update;
  if v_payment.id is null then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;
  if v_payment.status not in ('succeeded', 'partially_refunded') then
    raise exception 'Only succeeded payments can be refunded' using errcode = 'P0001';
  end if;
  if p_refund_amount_cents > v_payment.amount_cents - v_payment.refund_amount_cents then
    raise exception 'Refund exceeds available amount' using errcode = 'P0001';
  end if;

  update public.subscription_payments
     set refund_amount_cents = refund_amount_cents + p_refund_amount_cents,
         status = case
           when refund_amount_cents + p_refund_amount_cents >= amount_cents then 'refunded'
           else 'partially_refunded'
         end,
         refunded_at = now()
   where id = v_payment.id
   returning * into v_payment;

  insert into public.subscription_events (subscription_id, seller_profile_id, event_type, actor_id, metadata)
  values (v_payment.subscription_id, v_payment.seller_profile_id, 'payment_refunded', public.current_app_user_id(), jsonb_build_object('payment_id', v_payment.id, 'amount_cents', p_refund_amount_cents, 'reason', v_reason));

  return v_payment;
end;
$$;

revoke all on function public.admin_refund_payment(uuid, integer, text) from public, anon, authenticated;
grant execute on function public.admin_refund_payment(uuid, integer, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Expiry pausing should also mark subscription expired events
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

revoke all on function public.expire_seller_subscriptions() from public, anon, authenticated;
grant execute on function public.expire_seller_subscriptions() to authenticated;

-- ----------------------------------------------------------------------------
-- 6. High-water product quota across renewals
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
  v_max_used integer;
  v_product_count integer;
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
    v_used := 0;
  end if;

  select count(*) into v_product_count
    from public.products pr
    join public.shops sh on sh.id = pr.shop_id
   where sh.owner_id::text = v_owner;

  select coalesce(max(ss.product_uploads_used), 0) into v_max_used
    from public.seller_profiles sp
    left join public.seller_subscriptions ss on ss.seller_profile_id = sp.id
   where sp.user_id = v_owner;

  if v_product_count > v_used then
    v_used := v_product_count;
  end if;
  if v_max_used > v_used then
    v_used := v_max_used;
  end if;

  if v_used >= v_limit then
    raise exception 'Product quota exceeded' using errcode = 'P0001';
  end if;

  update public.seller_subscriptions
     set product_uploads_used = v_used + 1
   where id = v_subscription_id;

  return new;
end;
$$;

drop trigger if exists products_enforce_quota on public.products;
create trigger products_enforce_quota
  before insert on public.products
  for each row execute function public.enforce_product_quota();

create or replace function public.shop_entitlements(p_shop_id uuid)
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_owner text := public.current_app_user_id();
  v_plan public.subscription_plans;
  v_used bigint := 0;
  v_max_used bigint := 0;
begin
  if v_owner is null or (p_shop_id is not null and not
    (public.current_user_can_manage_shop(p_shop_id) or public.current_user_is_aal2_admin())) then
    raise exception 'Shop access denied' using errcode = '42501';
  end if;
  if p_shop_id is not null then
    select owner_id into strict v_owner from public.shops where id = p_shop_id;
  end if;
  select coalesce(max(ss.product_uploads_used), 0) into v_max_used
    from public.seller_profiles sp
    left join public.seller_subscriptions ss on ss.seller_profile_id = sp.id
   where sp.user_id = v_owner;
  select greatest(
    coalesce((select ss.product_uploads_used from public.seller_subscriptions ss join public.seller_profiles sp on sp.id=ss.seller_profile_id where sp.user_id=v_owner and ss.status='active' and ss.starts_at<=now() and (ss.ends_at is null or ss.ends_at>now()) order by ss.created_at desc limit 1),0),
    (select count(*) from public.products pr join public.shops sh on sh.id=pr.shop_id where sh.owner_id::text=v_owner),
    v_max_used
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
