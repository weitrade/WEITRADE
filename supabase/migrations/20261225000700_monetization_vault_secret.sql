-- ----------------------------------------------------------------------------
-- Secure internal webhook secret retrieval from Supabase Vault
-- ----------------------------------------------------------------------------
create or replace function public.get_payment_webhook_secret()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text;
begin
  select decrypted_secret
    into v_secret
    from vault.decrypted_secrets
   where name = 'payment_webhook_secret'
   limit 1;
  return v_secret;
end;
$$;

revoke all on function public.get_payment_webhook_secret() from public, anon, authenticated;
-- Intentionally no execute grants: only the database owner and SECURITY DEFINER
-- payment functions owned by the same role may call this helper.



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
  v_secret text := public.get_payment_webhook_secret();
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
  v_secret text := public.get_payment_webhook_secret();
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
  v_configured_secret text := public.get_payment_webhook_secret();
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
