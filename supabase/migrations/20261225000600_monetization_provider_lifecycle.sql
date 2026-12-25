-- ============================================================================
-- Provider-neutral payment lifecycle helpers
-- ============================================================================

create or replace function public.attach_subscription_payment_provider(
  p_payment_id uuid,
  p_provider text,
  p_provider_reference text
)
returns public.subscription_payments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user text := public.current_app_user_id();
  v_payment public.subscription_payments;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_provider not in ('manual', 'stripe') then
    raise exception 'Unsupported payment provider' using errcode = '22023';
  end if;
  select * into v_payment
    from public.subscription_payments
   where id = p_payment_id
     and seller_profile_id in (select id from public.seller_profiles where user_id = v_user)
     and status = 'pending'
   for update;
  if v_payment.id is null then
    raise exception 'Pending payment not found' using errcode = 'P0002';
  end if;
  update public.subscription_payments
     set provider = p_provider,
         provider_reference = nullif(btrim(p_provider_reference), '')
   where id = v_payment.id
   returning * into v_payment;
  return v_payment;
end;
$$;

revoke all on function public.attach_subscription_payment_provider(uuid, text, text) from public, anon, authenticated;
grant execute on function public.attach_subscription_payment_provider(uuid, text, text) to authenticated;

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
  v_max_used integer;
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
  if v_payment.subscription_id is not null then
    select * into v_sub from public.seller_subscriptions where id = v_payment.subscription_id;
    if v_sub.id is not null then
      return v_sub;
    end if;
  end if;

  select * into v_plan from public.subscription_plans where id = v_payment.plan_id;
  select coalesce(max(ss.product_uploads_used), 0) into v_max_used
    from public.seller_profiles sp
    left join public.seller_subscriptions ss on ss.seller_profile_id = sp.id
   where sp.id = v_payment.seller_profile_id;

  insert into public.seller_subscriptions (
    seller_profile_id, plan_id, status, starts_at, ends_at, product_uploads_used, renewal_of
  )
  values (
    v_payment.seller_profile_id,
    v_payment.plan_id,
    'active',
    now(),
    case when v_plan.duration_days is null then null else now() + (v_plan.duration_days || ' days')::interval end,
    v_max_used,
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
grant execute on function public.activate_subscription_from_payment(uuid, text) to anon, authenticated;