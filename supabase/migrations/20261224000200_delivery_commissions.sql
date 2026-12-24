-- Only the trigger and the authorized retry RPC may supply an order snapshot.
-- Keep existing amounts and reversals immutable across retries and plan changes.
create function public.write_delivery_commission(p_order public.orders)
returns public.commission_records
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_record public.commission_records;
  v_rate integer;
  v_amount integer;
begin
  if p_order.status is distinct from 'delivered'::public.order_status then
    raise exception 'Commission only for delivered orders' using errcode = 'P0001';
  end if;

  select * into v_record from public.commission_records where order_id = p_order.id;
  if found then return v_record; end if;

  select plan.commission_rate_bp into v_rate
  from public.shops shop
  join public.seller_profiles seller on seller.user_id = shop.owner_id
  join public.seller_subscriptions sub on sub.seller_profile_id = seller.id
  join public.subscription_plans plan on plan.id = sub.plan_id
  where shop.id = p_order.shop_id and sub.status = 'active'
    and sub.starts_at <= now() and (sub.ends_at is null or sub.ends_at > now())
  order by sub.created_at desc, sub.id desc
  limit 1;

  v_rate := coalesce(v_rate, 500);
  -- Multiply in bigint before truncating to whole RWF.
  v_amount := (p_order.total_rwf::bigint * v_rate) / 10000;
  insert into public.commission_records
    (order_id, shop_id, gross_amount_rwf, commission_rate_bp,
     commission_amount_rwf, seller_earning_rwf, status)
  values
    (p_order.id, p_order.shop_id, p_order.total_rwf, v_rate,
     v_amount, p_order.total_rwf - v_amount, 'pending')
  on conflict (order_id) do nothing
  returning * into v_record;

  if not found then
    select * into strict v_record from public.commission_records where order_id = p_order.id;
  end if;
  return v_record;
end;
$$;
revoke all on function public.write_delivery_commission(public.orders)
  from public, anon, authenticated, service_role;

-- Scope both inserts and reads of existing records before disclosing any order state.
create or replace function public.record_commission_for_order(p_order_id uuid)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders
  where id = p_order_id and public.current_app_user_id() is not null
    and (public.current_user_can_manage_shop(shop_id) or public.current_user_is_aal2_admin())
  for update;
  if not found then
    raise exception 'Commission access denied' using errcode = '42501';
  end if;
  return public.write_delivery_commission(v_order);
end;
$$;
revoke all on function public.record_commission_for_order(uuid) from public, anon, authenticated;
grant execute on function public.record_commission_for_order(uuid) to authenticated;

-- A failed ledger write must roll back delivery too. No client-side second request.
create function public.record_delivery_commission()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or old.status is distinct from new.status then
    perform public.write_delivery_commission(new);
  end if;
  return new;
end;
$$;
revoke all on function public.record_delivery_commission() from public, anon, authenticated, service_role;

create trigger orders_record_delivery_commission
after insert or update of status on public.orders
for each row when (new.status = 'delivered'::public.order_status)
execute function public.record_delivery_commission();
