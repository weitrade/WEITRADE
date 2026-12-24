-- Flat rates per shop/order in the shop's minor units. Null means quote separately.
alter table public.shops
 add column domestic_fee integer check(domestic_fee between 0 and 1000000000),
 add column international_fee integer check(international_fee between 0 and 1000000000),
 add column international_enabled boolean not null default true,
 add column store_layout text not null default 'classic' check(store_layout in ('classic','compact','gallery')),
 add column announcement text not null default '' check(char_length(announcement)<=120);
grant select(domestic_fee,international_fee,international_enabled,store_layout,announcement) on public.shops to anon,authenticated;
grant insert(domestic_fee,international_fee,international_enabled,store_layout,announcement),
 update(domestic_fee,international_fee,international_enabled,store_layout,announcement) on public.shops to authenticated;

create function public.check_shop_display() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (new.store_layout <> 'classic' or new.announcement <> '') and
   (public.effective_seller_plan(new.owner_id)).theme_tier is distinct from 'premium'
 then raise exception 'Premium plan required for custom display'; end if;
 return new;
end $$;
revoke all on function public.check_shop_display() from public,anon,authenticated;
create trigger shop_display_check before insert or update of store_layout,announcement,owner_id on public.shops
 for each row execute function public.check_shop_display();

create function public.custom_display_active(p_shop_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.shops s where s.id=p_shop_id and s.status in ('approved','active')
 and (public.effective_seller_plan(s.owner_id)).theme_tier='premium')
$$;
revoke all on function public.custom_display_active(uuid) from public,anon,authenticated;
grant execute on function public.custom_display_active(uuid) to anon,authenticated;

alter table public.orders add column shipping_fee integer check(shipping_fee>=0);
grant select(shipping_fee) on public.orders to authenticated;
create function public.set_order_shipping() returns trigger language plpgsql security invoker set search_path='' as $$
declare merchant record; destination text;
begin
 select country,domestic_fee,international_fee,international_enabled into strict merchant from public.shops where id=new.shop_id;
 destination:=substring(new.delivery_address from '^\[([A-Z]{2})\] ');
 if destination is null and (merchant.domestic_fee is not null or merchant.international_fee is not null or not merchant.international_enabled)
 then raise exception 'Delivery country required'; end if;
 if destination is distinct from merchant.country and not merchant.international_enabled then raise exception 'Destination unavailable'; end if;
 new.shipping_fee:=case when destination=merchant.country then merchant.domestic_fee else merchant.international_fee end;
 new.total_rwf:=new.subtotal_rwf+coalesce(new.shipping_fee,0);
 return new;
end $$;
revoke all on function public.set_order_shipping() from public,anon,authenticated;
create trigger shipping_snapshot before insert on public.orders for each row execute function public.set_order_shipping();

-- Compare the displayed costs with the authoritative snapshot within the checkout transaction.
create function public.checkout_quoted(p_idempotency_key uuid,p_contact_name text,p_contact_email text,p_contact_phone text,
 p_delivery_address text,p_delivery_notes text,p_quotes jsonb) returns setof public.orders
language plpgsql security invoker set search_path='' as $$
declare purchase public.orders; actual jsonb:='{}';
begin
 for purchase in select * from public.checkout(p_idempotency_key,p_contact_name,p_contact_email,p_contact_phone,p_delivery_address,p_delivery_notes)
 loop
 actual:=actual||jsonb_build_object(purchase.shop_id::text,jsonb_build_array(purchase.subtotal_rwf,purchase.shipping_fee));
 return next purchase;
 end loop;
 if actual is distinct from p_quotes then raise exception 'Delivery quote changed'; end if;
end $$;
revoke all on function public.checkout_quoted(uuid,text,text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.checkout_quoted(uuid,text,text,text,text,text,jsonb) to authenticated;
