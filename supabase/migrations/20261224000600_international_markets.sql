-- Existing *_rwf integer fields hold minor units. Never re-denominate an existing shop.
alter table public.shops add column currency text not null default 'RWF'
 check(currency in ('RWF','USD','EUR','GBP','KES','UGX','TZS','BIF','CDF','NGN','GHS','ZAR','ETB','EGP','XOF','XAF','MAD','INR','PKR','BDT','CNY','JPY','KRW','AED','SAR','KWD','CAD','AUD','NZD','BRL','MXN','CHF','SGD','HKD','SEK','NOK','DKK','PLN','TRY','IDR','PHP','MYR','THB','VND'));
grant insert(currency) on public.shops to authenticated;
grant select(currency) on public.shops to anon,authenticated;
alter table public.products add column currency text not null default 'RWF';
alter table public.orders add column currency text not null default 'RWF';
alter table public.commission_records add column currency text not null default 'RWF';
grant select(currency) on public.products to anon,authenticated;
grant select(currency) on public.orders, public.commission_records to authenticated;

create function public.snapshot_market_currency() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if tg_op='UPDATE' then
   if new.currency is distinct from old.currency then raise exception 'Currency is immutable'; end if;
 elsif tg_table_name='commission_records' then
   select currency into strict new.currency from public.orders where id=new.order_id;
 else
   select currency into strict new.currency from public.shops where id=new.shop_id;
 end if;
 return new;
end $$;
revoke all on function public.snapshot_market_currency() from public,anon,authenticated;
create trigger lock_currency before update of currency on public.shops for each row execute function public.snapshot_market_currency();
create trigger snapshot_currency before insert or update of currency on public.products for each row execute function public.snapshot_market_currency();
create trigger snapshot_currency before insert or update of currency on public.orders for each row execute function public.snapshot_market_currency();
create trigger snapshot_currency before insert or update of currency on public.commission_records for each row execute function public.snapshot_market_currency();

alter table public.seller_profiles add column preferred_currency text not null default 'RWF' check(preferred_currency in ('RWF','USD','EUR','GBP','KES','UGX','TZS','BIF','CDF','NGN','GHS','ZAR','ETB','EGP','XOF','XAF','MAD','INR','PKR','BDT','CNY','JPY','KRW','AED','SAR','KWD','CAD','AUD','NZD','BRL','MXN','CHF','SGD','HKD','SEK','NOK','DKK','PLN','TRY','IDR','PHP','MYR','THB','VND'));
grant select(preferred_currency),insert(preferred_currency),update(preferred_currency) on public.seller_profiles to authenticated;

-- A checkout key identifies a basket. The RPC locks that key, returns all prior
-- orders on retries and creates exactly one order for each distinct shop.
alter table public.orders
  drop constraint orders_customer_idempotency_unique,
  add constraint orders_customer_checkout_shop_unique
    unique(customer_id, idempotency_key, shop_id);
