-- Public storefront best-seller ranking.
--
-- Returns only published product ids and their total non-cancelled units sold
-- for a public (approved or active) shop. No buyer, order or price details are
-- exposed, so the storefront can show real best sellers without weakening RLS
-- on orders or order_items.
create or replace function public.public_shop_best_sellers(
  p_shop_id uuid,
  p_limit integer default 4
)
returns table (product_id uuid, units_sold bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select oi.product_id, sum(oi.quantity)::bigint as units_sold
  from public.order_items oi
  join public.orders o on o.id = oi.order_id
  join public.products p on p.id = oi.product_id
  join public.shops s on s.id = p.shop_id
  where p.shop_id = p_shop_id
    and s.id = p_shop_id
    and s.status in ('approved', 'active')
    and p.status = 'published'
    and o.shop_id = p_shop_id
    and o.status <> 'cancelled'
    and oi.product_id is not null
  group by oi.product_id
  having sum(oi.quantity) > 0
  order by sum(oi.quantity) desc, oi.product_id asc
  limit least(greatest(coalesce(p_limit, 4), 1), 12);
$$;

revoke all on function public.public_shop_best_sellers(uuid, integer) from public;
grant execute on function public.public_shop_best_sellers(uuid, integer) to anon, authenticated;
