-- A webhook event is only a duplicate once an earlier delivery finished processing.
-- Previously any redelivery was flagged 'duplicate', so a delivery that failed
-- after being recorded could never be retried and the subscription stayed inactive.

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
  on conflict (provider, event_id) do nothing
  returning * into v_event;

  if v_event.id is not null then
    return v_event;
  end if;

  select * into v_event
    from public.subscription_payment_events
   where provider = p_provider and event_id = p_event_id
   for update;

  if v_event.processing_status = 'processed' then
    -- Report the redelivery without overwriting the stored 'processed' state.
    v_event.processing_status := 'duplicate';
    return v_event;
  end if;

  update public.subscription_payment_events
     set processing_status = 'received',
         error_message = null,
         received_at = now()
   where id = v_event.id
   returning * into v_event;

  return v_event;
end;
$$;

revoke all on function public.record_subscription_payment_event(text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.record_subscription_payment_event(text, text, text, jsonb, text) to anon, authenticated;

create or replace function public.complete_subscription_payment_event(
  p_provider text,
  p_event_id text,
  p_status text,
  p_error_message text,
  p_webhook_secret text
)
returns void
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
  if p_status not in ('processed', 'failed') then
    raise exception 'Invalid processing status' using errcode = '22023';
  end if;

  update public.subscription_payment_events
     set processing_status = p_status,
         error_message = case when p_status = 'failed' then left(p_error_message, 500) else null end,
         processed_at = now()
   where provider = p_provider and event_id = p_event_id;
end;
$$;

revoke all on function public.complete_subscription_payment_event(text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.complete_subscription_payment_event(text, text, text, text, text) to anon, authenticated;
