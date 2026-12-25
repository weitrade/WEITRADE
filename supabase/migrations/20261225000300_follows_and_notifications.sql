-- Stage 5: shop and seller follows, follower notifications and public counts.
--
-- A signed-in customer can follow a public shop or an approved seller. Follows
-- are owner-only for writes; shop managers can read their shop's follows for
-- aggregate counts, and approved sellers can read their own follower count.
-- Public follower counts are exposed only through SECURITY DEFINER RPCs that
-- hide follower identities.

-- ----------------------------------------------------------------------------
-- Shop follows
-- ----------------------------------------------------------------------------
create table public.shop_follows (
  id uuid primary key default gen_random_uuid(),
  follower_id text not null,
  shop_id uuid not null references public.shops (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint shop_follows_follower_shop_key unique (follower_id, shop_id)
);

create index shop_follows_follower_idx
  on public.shop_follows (follower_id, created_at desc);
create index shop_follows_shop_idx
  on public.shop_follows (shop_id, created_at desc);

alter table public.shop_follows enable row level security;

create policy "Shop follows: follower can read own"
  on public.shop_follows for select to authenticated
  using (follower_id = (select public.current_app_user_id()));

create policy "Shop follows: shop manager can read"
  on public.shop_follows for select to authenticated
  using (public.current_user_can_manage_shop(shop_id));

create policy "Shop follows: follower can follow a public shop"
  on public.shop_follows for insert to authenticated
  with check (
    follower_id = (select public.current_app_user_id())
    and exists (
      select 1
      from public.shops s
      where s.id = shop_id
        and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
    )
  );

create policy "Shop follows: follower can unfollow"
  on public.shop_follows for delete to authenticated
  using (follower_id = (select public.current_app_user_id()));

revoke all on table public.shop_follows from public, anon, authenticated;
grant select, insert, delete on table public.shop_follows to authenticated;
grant all on table public.shop_follows to service_role;

-- ----------------------------------------------------------------------------
-- Seller follows
-- ----------------------------------------------------------------------------
create table public.seller_follows (
  id uuid primary key default gen_random_uuid(),
  follower_id text not null,
  seller_id text not null references public.seller_profiles (user_id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint seller_follows_follower_seller_key unique (follower_id, seller_id)
);

create index seller_follows_follower_idx
  on public.seller_follows (follower_id, created_at desc);
create index seller_follows_seller_idx
  on public.seller_follows (seller_id, created_at desc);

alter table public.seller_follows enable row level security;

create policy "Seller follows: follower can read own"
  on public.seller_follows for select to authenticated
  using (follower_id = (select public.current_app_user_id()));

create policy "Seller follows: seller can read own followers"
  on public.seller_follows for select to authenticated
  using (seller_id = (select public.current_app_user_id()));

create policy "Seller follows: follower can follow an approved seller"
  on public.seller_follows for insert to authenticated
  with check (
    follower_id = (select public.current_app_user_id())
    and exists (
      select 1
      from public.seller_profiles sp
      where sp.user_id = seller_id
        and sp.seller_status = 'approved'::public.seller_status
    )
  );

create policy "Seller follows: follower can unfollow"
  on public.seller_follows for delete to authenticated
  using (follower_id = (select public.current_app_user_id()));

revoke all on table public.seller_follows from public, anon, authenticated;
grant select, insert, delete on table public.seller_follows to authenticated;
grant all on table public.seller_follows to service_role;

-- ----------------------------------------------------------------------------
-- Public follower counts and seller summary
-- ----------------------------------------------------------------------------
create or replace function public.public_shop_follow_count(p_shop_id uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint
  from public.shop_follows sf
  join public.shops s on s.id = sf.shop_id
  where sf.shop_id = p_shop_id
    and s.status in ('approved'::public.shop_status, 'active'::public.shop_status);
$$;

create or replace function public.public_seller_follow_count(p_seller_id text)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint
  from public.seller_follows sf
  join public.seller_profiles sp on sp.user_id = sf.seller_id
  where sf.seller_id = p_seller_id
    and sp.seller_status = 'approved'::public.seller_status;
$$;

create or replace function public.public_shop_seller(p_shop_id uuid)
returns table (seller_id text, business_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select sp.user_id, sp.business_name
  from public.shops s
  join public.seller_profiles sp on sp.user_id = s.owner_id
  where s.id = p_shop_id
    and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
    and sp.seller_status = 'approved'::public.seller_status
  limit 1;
$$;

create or replace function public.public_seller_summary(p_seller_id text)
returns table (seller_id text, business_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select sp.user_id, sp.business_name
  from public.seller_profiles sp
  where sp.user_id = p_seller_id
    and sp.seller_status = 'approved'::public.seller_status
  limit 1;
$$;

revoke all on function public.public_shop_follow_count(uuid) from public;
revoke all on function public.public_seller_follow_count(text) from public;
revoke all on function public.public_shop_seller(uuid) from public;
revoke all on function public.public_seller_summary(text) from public;
grant execute on function public.public_shop_follow_count(uuid) to anon, authenticated;
grant execute on function public.public_seller_follow_count(text) to anon, authenticated;
grant execute on function public.public_shop_seller(uuid) to anon, authenticated;
grant execute on function public.public_seller_summary(text) to anon, authenticated;

-- ----------------------------------------------------------------------------
-- Notification triggers for follows
-- ----------------------------------------------------------------------------
create or replace function public.notify_on_new_shop_follower()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient text;
  v_shop_name text;
begin
  select s.name into v_shop_name
  from public.shops s
  where s.id = new.shop_id;

  for v_recipient in
    select sm.user_id
    from public.shop_members sm
    where sm.shop_id = new.shop_id
      and sm.member_role in ('owner'::public.shop_member_role, 'manager'::public.shop_member_role)
      and sm.user_id <> new.follower_id
  loop
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (
      v_recipient,
      'new_follower',
      'New shop follower',
      'Someone started following ' || coalesce(v_shop_name, 'your shop') || '.',
      '/seller/followers',
      'shop',
      new.shop_id,
      'shop_follower:' || new.id::text || ':' || v_recipient
    )
    on conflict (dedup_key) do nothing;
  end loop;

  return new;
end;
$$;

create trigger shop_follows_notify_on_insert
  after insert on public.shop_follows
  for each row execute function public.notify_on_new_shop_follower();

create or replace function public.notify_on_new_seller_follower()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.follower_id <> new.seller_id then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (
      new.seller_id,
      'new_follower',
      'New follower',
      'You have a new follower on Weitrade.',
      '/seller/followers',
      'seller_profile',
      null,
      'seller_follower:' || new.id::text || ':' || new.seller_id
    )
    on conflict (dedup_key) do nothing;
  end if;

  return new;
end;
$$;

create trigger seller_follows_notify_on_insert
  after insert on public.seller_follows
  for each row execute function public.notify_on_new_seller_follower();

-- ----------------------------------------------------------------------------
-- Notify followers when a product becomes published
-- ----------------------------------------------------------------------------
create or replace function public.notify_followers_on_product_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shops%rowtype;
  v_recipient text;
begin
  if new.status <> 'published'::public.product_status then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'published'::public.product_status then
    return new;
  end if;

  select * into v_shop
  from public.shops s
  where s.id = new.shop_id;

  if v_shop.id is null
     or v_shop.status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
    return new;
  end if;

  for v_recipient in
    select sf.follower_id
    from public.shop_follows sf
    where sf.shop_id = new.shop_id
      and sf.follower_id <> new.created_by
  loop
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (
      v_recipient,
      'new_product',
      'New product from a shop you follow',
      new.name || ' is now available from ' || v_shop.name || '.',
      '/products/' || new.id,
      'product',
      new.id,
      'new_product:' || new.id::text || ':' || v_recipient
    )
    on conflict (dedup_key) do nothing;
  end loop;

  if exists (
    select 1
    from public.seller_profiles sp
    where sp.user_id = v_shop.owner_id
      and sp.seller_status = 'approved'::public.seller_status
  ) then
    for v_recipient in
      select srf.follower_id
      from public.seller_follows srf
      where srf.seller_id = v_shop.owner_id
        and srf.follower_id <> new.created_by
        and not exists (
          select 1
          from public.shop_follows sf
          where sf.shop_id = new.shop_id
            and sf.follower_id = srf.follower_id
        )
    loop
      insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
      values (
        v_recipient,
        'new_product',
        'New product from a seller you follow',
        new.name || ' is now available from ' || v_shop.name || '.',
        '/products/' || new.id,
        'product',
        new.id,
        'new_product:' || new.id::text || ':' || v_recipient
      )
      on conflict (dedup_key) do nothing;
    end loop;
  end if;

  return new;
end;
$$;

create trigger products_notify_followers_on_publish
  after insert or update of status on public.products
  for each row execute function public.notify_followers_on_product_published();

-- Lock down trigger functions.
revoke all on function public.notify_on_new_shop_follower() from public, anon, authenticated;
revoke all on function public.notify_on_new_seller_follower() from public, anon, authenticated;
revoke all on function public.notify_followers_on_product_published() from public, anon, authenticated;

comment on table public.shop_follows is 'Customers following a public shop. Follower identities are owner-only.';
comment on table public.seller_follows is 'Customers following an approved seller. Follower identities are owner/seller-only.';