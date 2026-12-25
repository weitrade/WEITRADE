-- ============================================================================
-- Stripe webhook hardening, failed payments, and scheduler support
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Read payment details for verified webhook processing
-- ----------------------------------------------------------------------------
create or replace function public.get_subscription_payment_for_webhook(
  p_payment_id uuid,
  p_webhook_secret text
)
returns table (
  id uuid,
  seller_profile_id uuid,
  amount_cents integer,
  currency text,
  status text,
  provider text,
  provider_reference text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text := public.get_payment_webhook_secret();
begin
  if v_secret is null or v_secret = '' or v_secret <> p_webhook_secret then
    raise exception 'Webhook secret mismatch' using errcode = '42501';
  end if;

  return query
  select sp.id,
         sp.seller_profile_id,
         sp.amount_cents,
         sp.currency,
         sp.status,
         sp.provider,
         sp.provider_reference
    from public.subscription_payments sp
   where sp.id = p_payment_id;
end;
$$;

revoke all on function public.get_subscription_payment_for_webhook(uuid, text) from public, anon, authenticated;
grant execute on function public.get_subscription_payment_for_webhook(uuid, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Mark failed payments from verified provider events
-- ----------------------------------------------------------------------------
create or replace function public.mark_subscription_payment_failed(
  p_payment_id uuid,
  p_reason text,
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
  v_reason text := nullif(btrim(p_reason), '');
begin
  if v_secret is null or v_secret = '' or v_secret <> p_webhook_secret then
    raise exception 'Webhook secret mismatch' using errcode = '42501';
  end if;

  select * into v_payment
    from public.subscription_payments
   where id = p_payment_id
   for update;

  if v_payment.id is null then
    raise exception 'Payment not found' using errcode = 'P0002';
  end if;

  if v_payment.status in ('succeeded', 'refunded', 'partially_refunded') then
    return v_payment;
  end if;

  update public.subscription_payments
     set status = 'failed',
         failure_reason = coalesce(v_reason, failure_reason, 'Payment failed')
   where id = v_payment.id
   returning * into v_payment;

  insert into public.subscription_events (subscription_id, seller_profile_id, event_type, metadata)
  values (v_payment.subscription_id, v_payment.seller_profile_id, 'payment_failed',
          jsonb_build_object('payment_id', v_payment.id, 'reason', coalesce(v_reason, 'Payment failed')));

  return v_payment;
end;
$$;

revoke all on function public.mark_subscription_payment_failed(uuid, text, text) from public, anon, authenticated;
grant execute on function public.mark_subscription_payment_failed(uuid, text, text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Secret-protected subscription expiry for schedulers
-- ----------------------------------------------------------------------------
create or replace function public.expire_seller_subscriptions_secure(
  p_webhook_secret text
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text := public.get_payment_webhook_secret();
  v_count integer;
begin
  if v_secret is null or v_secret = '' or v_secret <> p_webhook_secret then
    raise exception 'Webhook secret mismatch' using errcode = '42501';
  end if;

  select public.expire_seller_subscriptions() into v_count;
  return v_count;
end;
$$;

revoke all on function public.expire_seller_subscriptions_secure(text) from public, anon, authenticated;
grant execute on function public.expire_seller_subscriptions_secure(text) to anon, authenticated;
