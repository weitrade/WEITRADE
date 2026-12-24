-- Run after prepare.sql and trusted parameterized inserts. Never infer a link from email.
create schema weitrade_cutover;
revoke all on schema weitrade_cutover from public, anon, authenticated, service_role;
create table weitrade_cutover.links (
  legacy uuid primary key, clerk_id text not null unique, was_admin boolean not null
);
create table weitrade_cutover.state (prior bytea not null, mapped bytea);
revoke all on all tables in schema weitrade_cutover from public, anon, authenticated, service_role;
alter table weitrade_cutover.links enable row level security;
alter table weitrade_cutover.state enable row level security;

-- No callable privileged endpoint. Only the migration owner runs these routines.
create function weitrade_cutover.digest_rows() returns bytea
language plpgsql security invoker set search_path = '' as $$
declare t text; part text; result text := '';
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname='public' order by 1 loop
    execute format('select string_agg(h, '''' order by h) from
      (select encode(sha256(convert_to(to_jsonb(x)::text,''UTF8'')),''hex'') h from public.%I x) s',t)
      into part;
    result := result || t || ':' || coalesce(part,'') || '|';
  end loop;
  return sha256(convert_to(result,'UTF8'));
end $$;

create function weitrade_cutover.rekey(backwards boolean) returns void
language plpgsql security invoker set search_path = '' as $$
declare col text; t text; c text; src text; dst text; invalid boolean;
begin
  src := case when backwards then 'clerk_id' else 'legacy' end;
  dst := case when backwards then 'legacy' else 'clerk_id' end;
  -- Historical audit and review rows remain append-only. Resolve their original
  -- actor IDs through the private journal. Never rewrite their JSON payloads.
  foreach col in array array[
    'profiles.id','user_roles.user_id','user_roles.granted_by',
    'seller_profiles.user_id','seller_profiles.reviewed_by','shops.owner_id',
    'shop_members.user_id','products.created_by','products.suspended_by',
    'product_images.uploaded_by','product_favourites.user_id','product_views.visitor_id',
    'carts.user_id','orders.customer_id','orders.cancelled_by',
    'conversations.customer_id','conversation_messages.sender_id',
    'notifications.recipient_id','seller_subscriptions.cancelled_by',
    'shop_visits.visitor_id','sponsored_listings.approved_by'
  ] loop
    t := split_part(col,'.',1);
    c := split_part(col,'.',2);
    execute format('select exists(select from public.%I x where x.%I is not null
      and not exists(select from weitrade_cutover.links l where l.%I::text=x.%I))',t,c,src,c)
      into invalid;
    if invalid then raise exception 'Unmapped or conflicting identity in %',col; end if;
    if exists(select from pg_catalog.pg_trigger where tgrelid=format('public.%I',t)::regclass
              and not tgisinternal and tgenabled <> 'O') then
      raise exception 'Unexpected trigger state on %',t;
    end if;
    -- Exclusive lock throughout. Suppress business side effects only during the
    -- identifier substitution. Internal FK triggers and RLS stay enabled.
    execute format('alter table public.%I disable trigger user',t);
    execute format('update public.%I x set %I=l.%I::text from weitrade_cutover.links l
                    where x.%I=l.%I::text',t,c,dst,c,src);
    execute format('alter table public.%I enable trigger user',t);
  end loop;
  if exists(select from weitrade_cutover.links l where
    l.was_admin is distinct from exists(select from public.user_roles r
      where r.role='admin' and r.user_id=case when backwards then l.legacy::text else l.clerk_id end))
    then raise exception 'Admin mismatch'; end if;
end $$;
revoke all on all functions in schema weitrade_cutover from public, anon, authenticated, service_role;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname='public' order by 1 loop
    execute format('lock table public.%I in access exclusive mode',t);
  end loop;
  if exists(select from storage.objects where bucket_id in ('shop-assets','product-assets'))
     or exists(select from public.product_images) then
    raise exception 'Media requires a separate verified object migration';
  end if;
  if exists(select from public.profiles p full join pg_temp.approved_links a on p.id=a.legacy::text
    full join auth.users u on u.id=a.legacy
    where p.id is null or a.legacy is null or u.email_confirmed_at is null
       or lower(btrim(u.email)) is distinct from a.verified_email
       or lower(btrim(p.email)) is distinct from a.verified_email
       or a.admin_mfa_verified is distinct from exists(
         select from public.user_roles r where r.user_id=p.id and r.role='admin'))
    or not exists(select from pg_temp.approved_links where admin_mfa_verified)
    then raise exception 'Incomplete identity or admin approval'; end if;
  insert into weitrade_cutover.links select legacy,clerk_id,admin_mfa_verified from pg_temp.approved_links;
  insert into weitrade_cutover.state(prior) select weitrade_cutover.digest_rows();
  perform weitrade_cutover.rekey(false);
end $$;
alter table public.profiles add constraint cutover_clerk_only
  check (id ~ '^user_[A-Za-z0-9]{8,64}$' and lower(btrim(email)) <> 'user@weitrade.rw');
create unique index cutover_profile_email on public.profiles(lower(btrim(email)));
update weitrade_cutover.state set mapped=weitrade_cutover.digest_rows();
-- Explicit COMMIT or ROLLBACK by operator after verification.
