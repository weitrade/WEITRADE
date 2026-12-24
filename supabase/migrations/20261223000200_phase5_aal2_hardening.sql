-- ============================================================================
-- Weitrade PHASE 5 (Stage 2) hardening: MFA (AAL2) for admin business RPCs
-- and admin-only RLS branches on Phase 5 tables; guard analytics recording.
-- Applies AFTER 20261223000100_phase5_seller_business.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Admin business RPCs must require an AAL2 session (not just admin role).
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
  if auth.uid() is null or not public.current_user_is_aal2_admin() then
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
  if auth.uid() is null or not public.current_user_is_aal2_admin() then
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
  if auth.uid() is null or not public.current_user_is_aal2_admin() then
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

create or replace function public.reverse_commission(p_order_id uuid, p_reason text)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_rec public.commission_records;
begin
  if auth.uid() is null or not public.current_user_is_aal2_admin() then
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

revoke all on function public.admin_assign_subscription(uuid, uuid, timestamptz, timestamptz) from public, anon, authenticated;
revoke all on function public.admin_cancel_subscription(uuid, text) from public, anon, authenticated;
revoke all on function public.admin_review_sponsored(uuid, text, text) from public, anon, authenticated;
revoke all on function public.reverse_commission(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_assign_subscription(uuid, uuid, timestamptz, timestamptz) to authenticated;
grant execute on function public.admin_cancel_subscription(uuid, text) to authenticated;
grant execute on function public.admin_review_sponsored(uuid, text, text) to authenticated;
grant execute on function public.reverse_commission(uuid, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Admin-only RLS branches on Phase 5 tables require AAL2.
-- ----------------------------------------------------------------------------
drop policy if exists "Subscription plans: admin read all" on public.subscription_plans;
create policy "Subscription plans: admin read all" on public.subscription_plans
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Subscription plans: admin insert" on public.subscription_plans;
create policy "Subscription plans: admin insert" on public.subscription_plans
  for insert to authenticated
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Subscription plans: admin update" on public.subscription_plans;
create policy "Subscription plans: admin update" on public.subscription_plans
  for update to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Subscription plans: admin delete" on public.subscription_plans;
create policy "Subscription plans: admin delete" on public.subscription_plans
  for delete to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Seller subscriptions: admin read" on public.seller_subscriptions;
create policy "Seller subscriptions: admin read" on public.seller_subscriptions
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Sponsored: admin read all" on public.sponsored_listings;
create policy "Sponsored: admin read all" on public.sponsored_listings
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Sponsored: admin update" on public.sponsored_listings;
create policy "Sponsored: admin update" on public.sponsored_listings
  for update to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Shop visits: admin read all" on public.shop_visits;
create policy "Shop visits: admin read all" on public.shop_visits
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Product views: admin read all" on public.product_views;
create policy "Product views: admin read all" on public.product_views
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Commissions: admin read all" on public.commission_records;
create policy "Commissions: admin read all" on public.commission_records
  for select to authenticated
  using (public.current_user_is_aal2_admin());

-- ----------------------------------------------------------------------------
-- 3. Analytics recording guard: only record visits/views for public shops/products.
-- ----------------------------------------------------------------------------
create or replace function public.record_shop_visit(p_shop_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.shops
    where id = p_shop_id and status in ('approved','active')
  ) then
    return;
  end if;
  insert into public.shop_visits (shop_id, visitor_id) values (p_shop_id, auth.uid());
end;
$$;

-- record_product_view already restricts to published products.
