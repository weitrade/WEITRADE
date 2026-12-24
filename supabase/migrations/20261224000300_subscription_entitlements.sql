-- Resolve the shop owner's plan, never a manager's personal subscription.
-- No matching plan means Manrope, no sponsored placements and 10 products per shop.
create function public.effective_seller_plan(p_owner text)
returns public.subscription_plans
language sql stable security invoker set search_path = ''
as $$
  select p.* from public.seller_profiles s
  join public.seller_subscriptions sub on sub.seller_profile_id = s.id
  join public.subscription_plans p on p.id = sub.plan_id
  where s.user_id = p_owner and sub.status = 'active' and p.is_active
    and sub.starts_at <= now() and (sub.ends_at is null or sub.ends_at > now())
  order by sub.created_at desc, sub.id desc limit 1
$$;
revoke all on function public.effective_seller_plan(text) from public, anon, authenticated;

-- No shop ID resolves the caller's own plan for the new-shop form.
create function public.shop_entitlements(p_shop_id uuid)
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
    select count(*) into v_used from public.products where shop_id = p_shop_id;
  end if;
  v_plan := public.effective_seller_plan(v_owner);
  return jsonb_build_object('name', coalesce(v_plan.name, 'Free'),
    'premium', coalesce(v_plan.theme_tier = 'premium', false),
    'sponsored', coalesce(v_plan.sponsored_allowed, false),
    'limit', coalesce(v_plan.product_limit, 10), 'used', v_used);
end;
$$;
revoke all on function public.shop_entitlements(uuid) from public, anon;
grant execute on function public.shop_entitlements(uuid) to authenticated;

-- Resolve expired customizations without exposing subscription details or erasing saved fonts.
create function public.storefront_font(p_shop_id uuid)
returns text
language sql stable security definer set search_path = ''
as $$
  select case when (public.effective_seller_plan(owner_id)).theme_tier = 'premium'
    then font_family else 'manrope' end
  from public.shops where id = p_shop_id and status in ('approved','active')
$$;
revoke all on function public.storefront_font(uuid) from public;
grant execute on function public.storefront_font(uuid) to anon, authenticated;

create function public.check_storefront_font()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.font_family <> 'manrope' and
    (public.effective_seller_plan(new.owner_id)).theme_tier is distinct from 'premium' then
    raise exception 'Premium plan required for custom fonts' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.check_storefront_font() from public, anon, authenticated;
create trigger shops_check_font before insert or update of font_family, owner_id on public.shops
for each row execute function public.check_storefront_font();
-- The shop form includes font_family on creation as well as updates.
grant insert (font_family) on public.shops to authenticated;

-- Serialize competing inserts for the same shop before counting all existing rows.
create or replace function public.enforce_product_quota()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_owner text;
  v_limit integer;
begin
  select owner_id into strict v_owner from public.shops where id = new.shop_id for no key update;
  v_limit := coalesce((public.effective_seller_plan(v_owner)).product_limit, 10);
  if (select count(*) from public.products where shop_id = new.shop_id) >= v_limit then
    raise exception 'Product quota exceeded' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_product_quota() from public, anon, authenticated;

-- Requests and decisions must use the existing management/AAL2 checked RPCs.
revoke insert, update on public.sponsored_listings from authenticated, anon, public;
create function public.check_sponsored_entitlement()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_owner text;
begin
  if new.status in ('pending','approved') then
    select owner_id into strict v_owner from public.shops where id = new.shop_id;
    if (public.effective_seller_plan(v_owner)).sponsored_allowed is not true then
      raise exception 'Plan does not allow sponsored listings' using errcode = '42501';
    end if;
    if new.product_id is not null and not exists (
      select 1 from public.products where id = new.product_id and shop_id = new.shop_id
    ) then
      raise exception 'Product must belong to the sponsored shop' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.check_sponsored_entitlement() from public, anon, authenticated;
create trigger sponsored_check_plan before insert or update of status, shop_id, product_id
on public.sponsored_listings for each row execute function public.check_sponsored_entitlement();
