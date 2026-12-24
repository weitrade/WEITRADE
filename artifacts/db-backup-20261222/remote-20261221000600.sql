-- ============================================================================
-- Weitrade PHASE 4 + PHASE 5 INTEGRATION
-- Applies AFTER 20261221000500_phase5_subscriptions_and_growth.sql
-- ============================================================================

-- Snapshot columns for historical accuracy.
alter table public.commission_records
  add column if not exists product_category text,
  add column if not exists commission_rule_id uuid
;
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'commission_records_commission_rule_id_fkey'
  ) then
    alter table public.commission_records
      add constraint commission_records_commission_rule_id_fkey
      foreign key (commission_rule_id) references public.commission_rules (id) on delete set null;
  end if;
end $$
;
-- Foreign keys to Phase 4 (nullable for backward compatibility).
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'commission_records_order_reference_fkey'
  ) then
    alter table public.commission_records
      add constraint commission_records_order_reference_fkey
      foreign key (order_reference) references public.orders (id) on delete set null;
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'commission_records_order_item_reference_fkey'
  ) then
    alter table public.commission_records
      add constraint commission_records_order_item_reference_fkey
      foreign key (order_item_reference) references public.order_items (id) on delete set null;
  end if;
end $$
;
-- Idempotency: one commission record per order item.
create unique index if not exists commission_records_order_item_unique
  on public.commission_records (order_item_reference)
  where order_item_reference is not null
;
-- Replace calculate_commission with an idempotent, snapshotting version.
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
  v_existing public.commission_records;
begin
  -- Idempotency: return existing record for this order item.
  if p_order_item_reference is not null then
    select * into v_existing
    from public.commission_records
    where order_item_reference = p_order_item_reference;
    if v_existing.id is not null then
      return v_existing;
    end if;
  end if;

  if auth.uid() is not null and not public.current_user_is_aal2_admin()
     and not public.current_user_can_manage_shop_growth(p_shop_id) then
    raise exception 'Not authorized to calculate commissions' using errcode = '42501';
  end if;

  if p_sale_amount_rwf is null or p_sale_amount_rwf < 1 or p_sale_amount_rwf > 1000000000 then
    raise exception 'Sale amount must be between 1 and 1000000000' using errcode = 'P0001';
  end if;

  if p_seller_user_id is not null then
    v_seller := p_seller_user_id;
  else
    select s.owner_id into v_seller from public.shops s where s.id = p_shop_id;
  end if;
  if v_seller is null then
    raise exception 'Shop not found' using errcode = 'P0002';
  end if;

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
    sale_amount_rwf, commission_rate_basis_points, commission_amount_rwf, status,
    product_category, commission_rule_id
  ) values (
    p_shop_id, v_seller, p_product_id, p_order_reference, p_order_item_reference,
    p_sale_amount_rwf, v_rate, v_amount, 'calculated',
    p_category, v_rule.id
  )
  returning * into v_row;

  return v_row;
exception
  when unique_violation then
    if p_order_item_reference is not null then
      select * into v_existing
      from public.commission_records
      where order_item_reference = p_order_item_reference;
      if v_existing.id is not null then
        return v_existing;
      end if;
    end if;
    raise;
end;
$$
;
-- Trigger: calculate commissions when a fulfilment becomes delivered.
create or replace function public.calculate_commissions_on_delivery()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item record;
  v_category text;
begin
  if new.status = 'delivered'::public.order_status
     and old.status is distinct from 'delivered'::public.order_status then
    for v_item in
      select oi.id, oi.shop_id, oi.product_id, oi.line_total_rwf
      from public.order_items oi
      where oi.fulfilment_id = new.id
      order by oi.id
    loop
      select p.category into v_category
      from public.products p
      where p.id = v_item.product_id;

      perform public.calculate_commission(
        v_item.shop_id,
        v_item.line_total_rwf,
        v_category,
        v_item.product_id,
        new.order_id,
        v_item.id,
        null
      );
    end loop;
  end if;
  return new;
end;
$$
;
create trigger order_fulfilment_delivered_commission
  after update of status on public.order_fulfilments
  for each row execute function public.calculate_commissions_on_delivery()
;
-- Sales aggregate for sellers (delivered orders only).
create or replace function public.get_shop_sales_summary(
  p_shop_id uuid,
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns table (
  total_orders bigint,
  total_revenue_rwf bigint,
  total_units bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    count(distinct oful.id)::bigint,
    coalesce(sum(oi.line_total_rwf), 0)::bigint,
    coalesce(sum(oi.quantity), 0)::bigint
  from public.order_fulfilments oful
  join public.order_items oi on oi.fulfilment_id = oful.id
  where oful.shop_id = p_shop_id
    and oful.status = 'delivered'::public.order_status
    and (p_from is null or oful.created_at >= p_from)
    and (p_to is null or oful.created_at <= p_to)
    and (
      public.current_user_is_shop_member(p_shop_id)
      or public.current_user_is_aal2_admin()
    );
$$
;
-- Grants
revoke all on function public.calculate_commissions_on_delivery() from public, anon, authenticated
;
revoke all on function public.get_shop_sales_summary(uuid, timestamptz, timestamptz) from public, anon
;
grant execute on function public.get_shop_sales_summary(uuid, timestamptz, timestamptz) to authenticated, service_role