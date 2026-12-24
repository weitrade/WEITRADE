-- ============================================================================
-- Weitrade Clerk authentication identity migration
-- Applies AFTER 20261223000400_stage4_notification_recipients.sql
--
-- Switches database ownership of accounts from Supabase Auth UUIDs to Clerk
-- user ids (text, for example "user_2abc..."). Clerk is the only identity
-- provider; Supabase trusts Clerk session tokens through native third-party
-- auth, so the JWT "sub" claim is the Clerk user id.
--
-- What this migration does
--   1. Adds public.current_app_user_id() reading the JWT "sub" claim (and the
--      legacy request.jwt.claim.sub setting used by local database tests).
--   2. Drops ALL row level policies on public tables and every foreign key to
--      auth.users, then converts the user-id columns from uuid to text.
--   3. Re-creates all helper functions, RPCs and policies against text user ids
--      and current_app_user_id(). Admin MFA checks now accept Clerk's "fva"
--      claim (second factor verification age >= 0) in addition to "aal2".
--   4. Adds ensure_current_user_profile(), called by the app after Clerk sign
--      in, so Clerk users get a profile and the default customer role without
--      relying on the auth.users trigger.
--   5. Re-applies the storage policies for the uploader's own folder using
--      the Clerk user id.
--
-- Existing rows keep their old UUID strings as text. Accounts that sign in
-- through Clerk get Clerk ids; link old rows to Clerk user ids separately if
-- you need to carry old seed data across.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Current user helper (Clerk "sub" claim; text id)
-- ----------------------------------------------------------------------------
create or replace function public.current_app_user_id()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(
    coalesce(
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'),
      current_setting('request.jwt.claim.sub', true)
    ),
    ''
  );
$$;

revoke all on function public.current_app_user_id() from public, anon;
grant execute on function public.current_app_user_id() to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Drop existing public policies and convert user columns to text
-- ----------------------------------------------------------------------------
-- The product image path trigger lists uploaded_by in its UPDATE OF columns.
drop trigger if exists product_images_validate_path on public.product_images;

do $clerk$
declare
  r record;
  c record;
begin
  for r in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;

  for c in
    select con.conname, rel.relname, att.attname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    join pg_attribute att on att.attrelid = rel.oid and att.attnum = any(con.conkey)
    where con.contype = 'f'
      and nsp.nspname = 'public'
      and con.confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.%I drop constraint %I', c.relname, c.conname);
    execute format(
      'alter table public.%I alter column %I type text using %I::text',
      c.relname,
      c.attname,
      c.attname
    );
  end loop;
end
$clerk$;

-- Audit rows for user_role events store the text user id in entity_id.
alter table public.audit_logs alter column entity_id type text using entity_id::text;

-- ----------------------------------------------------------------------------
-- Product image paths now start with the Clerk uploader id.
-- ----------------------------------------------------------------------------
alter table public.product_images drop constraint if exists product_images_path_format;
alter table public.product_images
  add constraint product_images_path_format
  check (
    object_path ~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|user_[A-Za-z0-9]{8,64})/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$'
  );

-- ----------------------------------------------------------------------------
-- 3. Drop superseded uuid-signature helper/RPC overloads
-- ----------------------------------------------------------------------------
drop function if exists public.is_admin(uuid);
drop function if exists public.has_role(uuid, public.app_role);
drop function if exists public.is_shop_member(uuid, uuid);
drop function if exists public.can_manage_shop(uuid, uuid);
drop function if exists public.admin_set_user_role(uuid, public.app_role, boolean, text);

-- ----------------------------------------------------------------------------
-- 4. Re-create all functions against text user ids
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
begin
  v_full_name := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), '');

  if v_full_name is null or char_length(v_full_name) < 2 then
    v_full_name := coalesce(
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Customer'
    );
  end if;

  v_full_name := left(v_full_name, 120);

  insert into public.profiles (id, email, full_name)
  values (new.id::text, coalesce(new.email, ''), v_full_name);

  -- Every account starts as a customer. Never trust a role from sign-up metadata.
  insert into public.user_roles (user_id, role)
  values (new.id, 'customer'::public.app_role)
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

create or replace function public.handle_user_email_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = coalesce(new.email, '')
  where id = new.id::text;

  return new;
end;
$$;

create or replace function public.add_shop_owner_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.shop_members (shop_id, user_id, member_role)
  values (new.id, new.owner_id, 'owner'::public.shop_member_role);
  return new;
end;
$$;

create or replace function public.guard_shop_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner text;
begin
  if tg_op = 'DELETE' then
    if old.member_role = 'owner'::public.shop_member_role then
      raise exception 'The shop owner membership cannot be removed'
        using errcode = '23514';
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.member_role = 'owner'::public.shop_member_role then
    if new.member_role is distinct from old.member_role
      or new.user_id is distinct from old.user_id
      or new.shop_id is distinct from old.shop_id then
      raise exception 'The shop owner membership cannot be changed'
        using errcode = '23514';
    end if;
  end if;

  if new.member_role = 'owner'::public.shop_member_role then
    select s.owner_id
    into v_owner
    from public.shops s
    where s.id = new.shop_id;

    if v_owner is distinct from new.user_id then
      raise exception 'Only the shop owner can hold the owner member role'
        using errcode = '23514';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.audit_shop_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (
      public.current_app_user_id(),
      'shop.status_changed',
      'shop',
      new.id,
      jsonb_build_object('from', old.status::text, 'to', new.status::text)
    );
  end if;

  return new;
end;
$$;

create or replace function public.sync_seller_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.seller_status = 'approved'::public.seller_status then
    insert into public.user_roles (user_id, role, granted_by)
    values (new.user_id, 'seller'::public.app_role, public.current_app_user_id())
    on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles
    where user_id = new.user_id
      and role = 'seller'::public.app_role;
  end if;

  return new;
end;
$$;

create or replace function public.audit_seller_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.seller_status is distinct from old.seller_status then
    insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (
      public.current_app_user_id(),
      'seller.status_changed',
      'seller_profile',
      new.id,
      jsonb_build_object('from', old.seller_status::text, 'to', new.seller_status::text)
    );
  end if;

  return new;
end;
$$;

create or replace function public.is_admin(p_user_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = p_user_id
      and ur.role = 'admin'::public.app_role
  );
$$;

create or replace function public.has_role(p_user_id text, p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = p_user_id
      and ur.role = p_role
  );
$$;

create or replace function public.is_shop_member(p_shop_id uuid, p_user_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shops s
    where s.id = p_shop_id
      and s.owner_id = p_user_id
  )
  or exists (
    select 1
    from public.shop_members m
    where m.shop_id = p_shop_id
      and m.user_id = p_user_id
  );
$$;

create or replace function public.can_manage_shop(p_shop_id uuid, p_user_id text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shops s
    where s.id = p_shop_id
      and s.owner_id = p_user_id
  )
  or exists (
    select 1
    from public.shop_members m
    where m.shop_id = p_shop_id
      and m.user_id = p_user_id
      and m.member_role = 'manager'::public.shop_member_role
  );
$$;

create or replace function public.guard_user_role_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor text := public.current_app_user_id();
begin
  if v_actor is not null and not public.is_admin(v_actor) then
    raise exception 'Only administrators can change user roles'
      using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  if tg_op = 'INSERT' and v_actor is not null then
    new.granted_by := v_actor;
  end if;

  return new;
end;
$$;

create or replace function public.submit_shop_for_review(p_shop_id uuid)
returns public.shops
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shops;
  v_status public.shop_status;
begin
  if public.current_app_user_id() is null
    or not public.can_manage_shop(p_shop_id, public.current_app_user_id()) then
    raise exception 'Not authorized to submit this shop'
      using errcode = '42501';
  end if;

  select s.status
  into v_status
  from public.shops s
  where s.id = p_shop_id
  for update;

  if v_status is null then
    raise exception 'Not authorized to submit this shop'
      using errcode = '42501';
  end if;

  if v_status not in (
    'draft'::public.shop_status,
    'changes_requested'::public.shop_status
  ) then
    raise exception 'Only draft or changes-requested shops can be submitted for review'
      using errcode = 'P0001';
  end if;

  update public.shops
  set status = 'pending_review'::public.shop_status
  where id = p_shop_id
  returning * into v_shop;

  return v_shop;
end;
$$;

create or replace function public.admin_set_shop_status(
  p_shop_id uuid,
  p_status public.shop_status
)
returns public.shops
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shops;
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change shop status'
      using errcode = '42501';
  end if;

  update public.shops
  set status = p_status
  where id = p_shop_id
  returning * into v_shop;

  if not found then
    raise exception 'Shop not found'
      using errcode = 'P0002';
  end if;

  return v_shop;
end;
$$;

create or replace function public.admin_set_seller_status(
  p_seller_profile_id uuid,
  p_status public.seller_status
)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change seller status'
      using errcode = '42501';
  end if;

  update public.seller_profiles
  set seller_status = p_status,
      reviewed_at = now(),
      reviewed_by = public.current_app_user_id()
  where id = p_seller_profile_id
  returning * into v_profile;

  if not found then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  return v_profile;
end;
$$;

create or replace function public.current_user_is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = public.current_app_user_id()
      and ur.role = 'admin'::public.app_role
  );
$$;

create or replace function public.current_user_has_role(p_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles ur
    where ur.user_id = public.current_app_user_id()
      and ur.role = p_role
  );
$$;

create or replace function public.current_user_is_shop_member(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shops s
    where s.id = p_shop_id
      and s.owner_id = public.current_app_user_id()
  )
  or exists (
    select 1
    from public.shop_members m
    where m.shop_id = p_shop_id
      and m.user_id = public.current_app_user_id()
  );
$$;

create or replace function public.current_user_can_manage_shop(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.shops s
    where s.id = p_shop_id
      and s.owner_id = public.current_app_user_id()
  )
  or exists (
    select 1
    from public.shop_members m
    where m.shop_id = p_shop_id
      and m.user_id = public.current_app_user_id()
      and m.member_role = 'manager'::public.shop_member_role
  );
$$;

create or replace function public.shop_slug_available(
  p_slug text,
  p_exclude_shop_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_slug is not null
    and char_length(p_slug) between 3 and 48
    and p_slug = lower(p_slug)
    and p_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and not exists (
      select 1
      from public.shops s
      where s.slug = p_slug
        and (p_exclude_shop_id is null or s.id <> p_exclude_shop_id)
    );
$$;

create or replace function public.submit_shop_for_review(p_shop_id uuid)
returns public.shops
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shops;
  v_status public.shop_status;
begin
  if public.current_app_user_id() is null
    or not public.can_manage_shop(p_shop_id, public.current_app_user_id()) then
    raise exception 'Not authorized to submit this shop'
      using errcode = '42501';
  end if;

  select s.status
  into v_status
  from public.shops s
  where s.id = p_shop_id
  for update;

  if v_status is null then
    raise exception 'Not authorized to submit this shop'
      using errcode = '42501';
  end if;

  if v_status not in (
    'draft'::public.shop_status,
    'changes_requested'::public.shop_status,
    'rejected'::public.shop_status
  ) then
    raise exception 'Only draft, changes-requested or rejected shops can be submitted for review'
      using errcode = 'P0001';
  end if;

  update public.shops
  set status = 'pending_review'::public.shop_status,
      submitted_at = now(),
      reviewed_at = null
  where id = p_shop_id
  returning * into v_shop;

  return v_shop;
end;
$$;

create or replace function public.admin_set_shop_status(
  p_shop_id uuid,
  p_status public.shop_status,
  p_note text
)
returns public.shops
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shops;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change shop status'
      using errcode = '42501';
  end if;

  if p_status not in (
    'approved'::public.shop_status,
    'active'::public.shop_status,
    'rejected'::public.shop_status,
    'changes_requested'::public.shop_status,
    'suspended'::public.shop_status,
    'closed'::public.shop_status
  ) then
    raise exception 'This status cannot be set through moderation review'
      using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Review note must be 500 characters or fewer'
      using errcode = '22023';
  end if;

  if p_status in (
    'rejected'::public.shop_status,
    'changes_requested'::public.shop_status
  ) and v_note is null then
    raise exception 'A reason is required when rejecting a shop or requesting changes'
      using errcode = '22023';
  end if;

  update public.shops
  set status = p_status,
      reviewed_at = now()
  where id = p_shop_id
  returning * into v_shop;

  if v_shop.id is null then
    raise exception 'Shop not found'
      using errcode = 'P0002';
  end if;

  insert into public.shop_review_notes (shop_id, status, note, created_by)
  values (p_shop_id, p_status, v_note, public.current_app_user_id());

  return v_shop;
end;
$$;

create or replace function public.current_user_owns_seller_profile(p_seller_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.seller_profiles sp
    where sp.id = p_seller_profile_id
      and sp.user_id = public.current_app_user_id()
  );
$$;

create or replace function public.resubmit_seller_application(p_seller_profile_id uuid)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_user_id text;
  v_status public.seller_status;
begin
  if public.current_app_user_id() is null then
    raise exception 'Sign in to resubmit your application'
      using errcode = '42501';
  end if;

  select sp.user_id, sp.seller_status
  into v_user_id, v_status
  from public.seller_profiles sp
  where sp.id = p_seller_profile_id
  for update;

  if v_user_id is null or v_user_id <> public.current_app_user_id() then
    raise exception 'Not authorized to resubmit this application'
      using errcode = '42501';
  end if;

  if v_status <> 'rejected'::public.seller_status then
    raise exception 'Only rejected applications can be resubmitted'
      using errcode = 'P0001';
  end if;

  update public.seller_profiles
  set seller_status = 'pending'::public.seller_status,
      reviewed_at = null,
      reviewed_by = null
  where id = p_seller_profile_id
  returning * into v_profile;

  return v_profile;
end;
$$;

create or replace function public.admin_set_seller_status(
  p_seller_profile_id uuid,
  p_status public.seller_status,
  p_note text
)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change seller status'
      using errcode = '42501';
  end if;

  if p_status not in (
    'approved'::public.seller_status,
    'rejected'::public.seller_status,
    'suspended'::public.seller_status
  ) then
    raise exception 'This status cannot be set through seller moderation'
      using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Review note must be 500 characters or fewer'
      using errcode = '22023';
  end if;

  if p_status in (
    'rejected'::public.seller_status,
    'suspended'::public.seller_status
  ) and v_note is null then
    raise exception 'A reason is required when rejecting or suspending a seller'
      using errcode = '22023';
  end if;

  update public.seller_profiles
  set seller_status = p_status,
      reviewed_at = now(),
      reviewed_by = public.current_app_user_id()
  where id = p_seller_profile_id
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  insert into public.seller_review_notes (seller_profile_id, status, note, created_by)
  values (p_seller_profile_id, p_status, v_note, public.current_app_user_id());

  return v_profile;
end;
$$;

create or replace function public.shop_slug_available(
  p_slug text,
  p_exclude_shop_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    p_slug is not null
    and char_length(p_slug) between 3 and 48
    and p_slug = lower(p_slug)
    and p_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    and not exists (
      select 1
      from public.shops s
      where s.slug = p_slug
        and (p_exclude_shop_id is null or s.id <> p_exclude_shop_id)
    )
    and not exists (
      select 1
      from public.seller_profiles sp
      where sp.shop_slug = p_slug
        and (
          p_exclude_shop_id is null
          or sp.user_id is distinct from (
            select s.owner_id
            from public.shops s
            where s.id = p_exclude_shop_id
          )
        )
    );
$$;

create or replace function public.submit_seller_application(p_seller_profile_id uuid)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_user_id text;
  v_status public.seller_status;
begin
  if public.current_app_user_id() is null then
    raise exception 'Sign in to submit your application'
      using errcode = '42501';
  end if;

  select sp.user_id, sp.seller_status
  into v_user_id, v_status
  from public.seller_profiles sp
  where sp.id = p_seller_profile_id
  for update;

  if v_user_id is null or v_user_id <> public.current_app_user_id() then
    raise exception 'Not authorized to submit this application'
      using errcode = '42501';
  end if;

  if v_status not in (
    'draft'::public.seller_status,
    'changes_requested'::public.seller_status,
    'rejected'::public.seller_status
  ) then
    raise exception 'Only draft, changes-requested or rejected applications can be submitted'
      using errcode = 'P0001';
  end if;

  update public.seller_profiles
  set seller_status = 'pending'::public.seller_status,
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null
  where id = p_seller_profile_id
    and owner_full_name is not null
    and char_length(btrim(owner_full_name)) between 2 and 120
    and business_name is not null
    and business_category is not null
    and business_description is not null
    and business_email is not null
    and business_phone is not null
    and business_address is not null
    and address_description is not null
    and province is not null
    and district is not null
    and sector is not null
    and city is not null
    and business_type is not null
    and operating_status is not null
    and shop_name is not null
    and shop_slug is not null
    and shop_description is not null
    and shop_contact_email is not null
    and shop_contact_phone is not null
    and terms_accepted_at is not null
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Complete every required application section and accept the terms before submitting'
      using errcode = '23514';
  end if;

  return v_profile;
end;
$$;

create or replace function public.resubmit_seller_application(p_seller_profile_id uuid)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_user_id text;
  v_status public.seller_status;
begin
  if public.current_app_user_id() is null then
    raise exception 'Sign in to resubmit your application'
      using errcode = '42501';
  end if;

  select sp.user_id, sp.seller_status
  into v_user_id, v_status
  from public.seller_profiles sp
  where sp.id = p_seller_profile_id
  for update;

  if v_user_id is null or v_user_id <> public.current_app_user_id() then
    raise exception 'Not authorized to resubmit this application'
      using errcode = '42501';
  end if;

  if v_status not in (
    'rejected'::public.seller_status,
    'changes_requested'::public.seller_status
  ) then
    raise exception 'Only rejected or changes-requested applications can be resubmitted'
      using errcode = 'P0001';
  end if;

  update public.seller_profiles
  set seller_status = 'pending'::public.seller_status,
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null
  where id = p_seller_profile_id
  returning * into v_profile;

  return v_profile;
end;
$$;

create or replace function public.admin_set_seller_status(
  p_seller_profile_id uuid,
  p_status public.seller_status,
  p_note text
)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change seller status'
      using errcode = '42501';
  end if;

  if p_status not in (
    'approved'::public.seller_status,
    'rejected'::public.seller_status,
    'suspended'::public.seller_status,
    'changes_requested'::public.seller_status
  ) then
    raise exception 'This status cannot be set through seller moderation'
      using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Review note must be 500 characters or fewer'
      using errcode = '22023';
  end if;

  if p_status in (
    'rejected'::public.seller_status,
    'suspended'::public.seller_status,
    'changes_requested'::public.seller_status
  ) and v_note is null then
    raise exception 'A reason is required when rejecting, requesting changes or suspending a seller'
      using errcode = '22023';
  end if;

  update public.seller_profiles
  set seller_status = p_status,
      reviewed_at = now(),
      reviewed_by = public.current_app_user_id()
  where id = p_seller_profile_id
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  insert into public.seller_review_notes (seller_profile_id, status, note, created_by)
  values (p_seller_profile_id, p_status, v_note, public.current_app_user_id());

  return v_profile;
end;
$$;

create or replace function public.current_session_is_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal',
    ''
  ) = 'aal2';
$$;

create or replace function public.audit_shop_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(current_setting('app.reason', true), '')), '');
  v_correlation uuid := nullif(current_setting('app.correlation_id', true), '')::uuid;
begin
  if new.status is distinct from old.status then
    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata,
      correlation_id, reason, previous_state, new_state
    )
    values (
      public.current_app_user_id(),
      'shop.status_changed',
      'shop',
      new.id,
      jsonb_build_object('from', old.status::text, 'to', new.status::text),
      coalesce(v_correlation, gen_random_uuid()),
      left(v_reason, 500),
      jsonb_build_object('status', old.status::text),
      jsonb_build_object('status', new.status::text)
    );
  end if;

  return new;
end;
$$;

create or replace function public.audit_seller_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(current_setting('app.reason', true), '')), '');
  v_correlation uuid := nullif(current_setting('app.correlation_id', true), '')::uuid;
begin
  if new.seller_status is distinct from old.seller_status then
    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata,
      correlation_id, reason, previous_state, new_state
    )
    values (
      public.current_app_user_id(),
      'seller.status_changed',
      'seller_profile',
      new.id,
      jsonb_build_object('from', old.seller_status::text, 'to', new.seller_status::text),
      coalesce(v_correlation, gen_random_uuid()),
      left(v_reason, 500),
      jsonb_build_object('status', old.seller_status::text),
      jsonb_build_object('status', new.seller_status::text)
    );
  end if;

  return new;
end;
$$;

create or replace function public.admin_set_shop_status(
  p_shop_id uuid,
  p_status public.shop_status
)
returns public.shops
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shops;
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change shop status'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', '', true);

  update public.shops
  set status = p_status
  where id = p_shop_id
  returning * into v_shop;

  if v_shop.id is null then
    raise exception 'Shop not found'
      using errcode = 'P0002';
  end if;

  return v_shop;
end;
$$;

create or replace function public.admin_set_shop_status(
  p_shop_id uuid,
  p_status public.shop_status,
  p_note text
)
returns public.shops
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop public.shops;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change shop status'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  if p_status not in (
    'approved'::public.shop_status,
    'active'::public.shop_status,
    'rejected'::public.shop_status,
    'changes_requested'::public.shop_status,
    'suspended'::public.shop_status,
    'closed'::public.shop_status
  ) then
    raise exception 'This status cannot be set through moderation review'
      using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Review note must be 500 characters or fewer'
      using errcode = '22023';
  end if;

  if p_status in (
    'rejected'::public.shop_status,
    'changes_requested'::public.shop_status,
    'suspended'::public.shop_status
  ) and v_note is null then
    raise exception 'A reason is required when rejecting a shop, requesting changes or suspending it'
      using errcode = '22023';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', coalesce(v_note, ''), true);

  update public.shops
  set status = p_status,
      reviewed_at = now()
  where id = p_shop_id
  returning * into v_shop;

  if v_shop.id is null then
    raise exception 'Shop not found'
      using errcode = 'P0002';
  end if;

  insert into public.shop_review_notes (shop_id, status, note, created_by)
  values (p_shop_id, p_status, v_note, public.current_app_user_id());

  perform set_config('app.reason', '', true);

  return v_shop;
end;
$$;

create or replace function public.admin_set_seller_status(
  p_seller_profile_id uuid,
  p_status public.seller_status
)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change seller status'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', '', true);

  update public.seller_profiles
  set seller_status = p_status,
      reviewed_at = now(),
      reviewed_by = public.current_app_user_id()
  where id = p_seller_profile_id
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  return v_profile;
end;
$$;

create or replace function public.admin_set_seller_status(
  p_seller_profile_id uuid,
  p_status public.seller_status,
  p_note text
)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change seller status'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  if p_status not in (
    'approved'::public.seller_status,
    'rejected'::public.seller_status,
    'suspended'::public.seller_status,
    'changes_requested'::public.seller_status
  ) then
    raise exception 'This status cannot be set through seller moderation'
      using errcode = '22023';
  end if;

  if v_note is not null and char_length(v_note) > 500 then
    raise exception 'Review note must be 500 characters or fewer'
      using errcode = '22023';
  end if;

  if p_status in (
    'rejected'::public.seller_status,
    'suspended'::public.seller_status,
    'changes_requested'::public.seller_status
  ) and v_note is null then
    raise exception 'A reason is required when rejecting, requesting changes or suspending a seller'
      using errcode = '22023';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', coalesce(v_note, ''), true);

  update public.seller_profiles
  set seller_status = p_status,
      reviewed_at = now(),
      reviewed_by = public.current_app_user_id()
  where id = p_seller_profile_id
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  insert into public.seller_review_notes (seller_profile_id, status, note, created_by)
  values (p_seller_profile_id, p_status, v_note, public.current_app_user_id());

  perform set_config('app.reason', '', true);

  return v_profile;
end;
$$;

create or replace function public.current_user_is_aal2_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.current_app_user_id() is not null
    and public.is_admin(public.current_app_user_id())
    and public.current_session_is_aal2();
$$;

create or replace function public.sync_seller_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.seller_status = 'approved'::public.seller_status then
    insert into public.user_roles (user_id, role, granted_by)
    values (new.user_id, 'seller'::public.app_role, public.current_app_user_id())
    on conflict (user_id, role) do nothing;
  elsif tg_op = 'UPDATE' and old.seller_status = 'approved'::public.seller_status then
    -- Only remove the seller role; customer and admin roles are preserved.
    delete from public.user_roles
    where user_id = new.user_id
      and role = 'seller'::public.app_role;
  end if;

  return new;
end;
$$;

create or replace function public.guard_user_role_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor text := public.current_app_user_id();
  v_admin_count bigint;
begin
  if v_actor is not null then
    if not public.is_admin(v_actor) then
      raise exception 'Only administrators can change user roles'
        using errcode = '42501';
    end if;

    if not public.current_session_is_aal2() then
      raise exception 'Multi-factor authentication (AAL2) is required to change user roles'
        using errcode = '42501';
    end if;
  end if;

  if tg_op = 'DELETE' then
    if v_actor is not null and old.role = 'admin'::public.app_role then
      if old.user_id = v_actor then
        raise exception 'Administrators cannot remove their own admin role'
          using errcode = '42501';
      end if;

      select count(*) into v_admin_count
      from public.user_roles ur
      where ur.role = 'admin'::public.app_role;

      if v_admin_count <= 1 then
        raise exception 'The last administrator account cannot be removed'
          using errcode = '23514';
      end if;
    end if;
    return old;
  end if;

  if tg_op = 'UPDATE' and old.role = 'admin'::public.app_role and new.role <> 'admin'::public.app_role then
    if v_actor is not null and old.user_id = v_actor then
      raise exception 'Administrators cannot downgrade their own admin role'
        using errcode = '42501';
    end if;

    select count(*) into v_admin_count
    from public.user_roles ur
    where ur.role = 'admin'::public.app_role;

    if v_admin_count <= 1 then
      raise exception 'The last administrator account cannot be downgraded'
        using errcode = '23514';
    end if;
  end if;

  if tg_op = 'INSERT' and v_actor is not null then
    new.granted_by := v_actor;
  end if;

  return new;
end;
$$;

create or replace function public.audit_user_role_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(current_setting('app.reason', true), '')), '');
  v_correlation uuid := nullif(current_setting('app.correlation_id', true), '')::uuid;
begin
  if tg_op = 'INSERT' then
    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata,
      correlation_id, reason, previous_state, new_state
    )
    values (
      public.current_app_user_id(),
      'role.granted',
      'user_role',
      new.user_id,
      jsonb_build_object('role', new.role::text, 'user_id', new.user_id::text),
      coalesce(v_correlation, gen_random_uuid()),
      left(v_reason, 500),
      null,
      jsonb_build_object('role', new.role::text, 'user_id', new.user_id::text)
    );
    return new;
  end if;

  if tg_op = 'UPDATE' and (new.role is distinct from old.role or new.user_id is distinct from old.user_id) then
    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata,
      correlation_id, reason, previous_state, new_state
    )
    values (
      public.current_app_user_id(),
      'role.updated',
      'user_role',
      new.user_id,
      jsonb_build_object('from', old.role::text, 'to', new.role::text, 'user_id', new.user_id::text),
      coalesce(v_correlation, gen_random_uuid()),
      left(v_reason, 500),
      jsonb_build_object('role', old.role::text, 'user_id', old.user_id::text),
      jsonb_build_object('role', new.role::text, 'user_id', new.user_id::text)
    );
    return new;
  end if;

  if tg_op = 'DELETE' then
    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata,
      correlation_id, reason, previous_state, new_state
    )
    values (
      public.current_app_user_id(),
      'role.revoked',
      'user_role',
      old.user_id,
      jsonb_build_object('role', old.role::text, 'user_id', old.user_id::text),
      coalesce(v_correlation, gen_random_uuid()),
      left(v_reason, 500),
      jsonb_build_object('role', old.role::text, 'user_id', old.user_id::text),
      null
    );
    return old;
  end if;

  return coalesce(new, old);
end;
$$;

create or replace function public.admin_set_user_role(
  p_user_id text,
  p_role public.app_role,
  p_enabled boolean,
  p_reason text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can change user roles'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required to change user roles'
      using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required for role changes'
      using errcode = '22023';
  end if;

  if p_role = 'seller'::public.app_role then
    raise exception 'Seller role is managed through seller application review'
      using errcode = '22023';
  end if;

  if not exists (select 1 from public.profiles p where p.id = p_user_id) then
    raise exception 'User account not found'
      using errcode = 'P0002';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', v_reason, true);

  if p_enabled then
    insert into public.user_roles (user_id, role, granted_by)
    values (p_user_id, p_role, public.current_app_user_id())
    on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles
    where user_id = p_user_id
      and role = p_role;
  end if;

  perform set_config('app.reason', '', true);
  return true;
end;
$$;

create or replace function public.resubmit_seller_application(p_seller_profile_id uuid)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_user_id text;
  v_status public.seller_status;
begin
  if public.current_app_user_id() is null then
    raise exception 'Sign in to resubmit your application'
      using errcode = '42501';
  end if;

  select sp.user_id, sp.seller_status
  into v_user_id, v_status
  from public.seller_profiles sp
  where sp.id = p_seller_profile_id
  for update;

  if v_user_id is null or v_user_id <> public.current_app_user_id() then
    raise exception 'Not authorized to resubmit this application'
      using errcode = '42501';
  end if;

  if v_status not in (
    'rejected'::public.seller_status,
    'changes_requested'::public.seller_status
  ) then
    raise exception 'Only rejected or changes-requested applications can be resubmitted'
      using errcode = 'P0001';
  end if;

  update public.seller_profiles
  set seller_status = 'pending'::public.seller_status,
      submitted_at = now(),
      reviewed_at = null,
      reviewed_by = null
  where id = p_seller_profile_id
    and owner_full_name is not null
    and char_length(btrim(owner_full_name)) between 2 and 120
    and business_name is not null
    and char_length(btrim(business_name)) between 2 and 120
    and business_email is not null
    and business_phone is not null
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Complete your name, business name, email and phone before resubmitting'
      using errcode = '23514';
  end if;

  return v_profile;
end;
$$;

create or replace function public.set_product_created_by()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.current_app_user_id() is not null then
    new.created_by := public.current_app_user_id();
  end if;
  return new;
end;
$$;

create or replace function public.is_valid_product_asset_path(p_object_path text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    p_object_path is not null
    and p_object_path ~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|user_[A-Za-z0-9]{8,64})/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|jpg|webp)$';
$$;

create or replace function public.validate_product_image_path()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
begin
  if tg_op = 'INSERT' then
    new.uploaded_by := coalesce(public.current_app_user_id(), new.uploaded_by);
  end if;

  if not public.is_valid_product_asset_path(new.object_path) then
    raise exception 'Product image path has an invalid format'
      using errcode = '23514';
  end if;

  if new.uploaded_by is null then
    raise exception 'Product image must record an uploader'
      using errcode = '23514';
  end if;

  if split_part(new.object_path, '/', 1) <> new.uploaded_by::text then
    raise exception 'Product image path must start with the uploader id'
      using errcode = '23514';
  end if;

  select p.shop_id
  into v_shop_id
  from public.products p
  where p.id = new.product_id;

  if v_shop_id is null then
    raise exception 'Product not found'
      using errcode = 'P0002';
  end if;

  if split_part(new.object_path, '/', 2) <> v_shop_id::text then
    raise exception 'Product image path does not match the product shop'
      using errcode = '23514';
  end if;

  if split_part(new.object_path, '/', 3) <> new.product_id::text then
    raise exception 'Product image path does not match the product'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

create or replace function public.guard_published_product_image_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.product_status;
  v_remaining bigint;
begin
  select p.status
  into v_status
  from public.products p
  where p.id = old.product_id
  for update;

  if v_status = 'published'::public.product_status then
    select count(*)
    into v_remaining
    from public.product_images pi
    where pi.product_id = old.product_id
      and pi.id <> old.id;

    if v_remaining = 0 then
      raise exception 'A published product must keep at least one image. Archive it before removing the last image.'
        using errcode = '23514';
    end if;
  end if;

  return old;
end;
$$;

create or replace function public.current_user_can_manage_shop_products(p_shop_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    public.current_app_user_id() is not null
    and public.current_user_has_role('seller'::public.app_role)
    and exists (
      select 1
      from public.seller_profiles sp
      where sp.user_id = public.current_app_user_id()
        and sp.seller_status = 'approved'::public.seller_status
    )
    and public.current_user_can_manage_shop(p_shop_id)
    and exists (
      select 1
      from public.shops s
      where s.id = p_shop_id
        and s.status not in (
          'suspended'::public.shop_status,
          'closed'::public.shop_status
        )
    );
$$;

create or replace function public.product_asset_is_public(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.product_images pi
    join public.products p on p.id = pi.product_id
    join public.shops s on s.id = p.shop_id
    where pi.object_path = p_object_name
      and p.status = 'published'::public.product_status
      and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
  );
$$;

create or replace function public.current_user_can_view_product_asset(p_object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.product_images pi
    join public.products p on p.id = pi.product_id
    where pi.object_path = p_object_name
      and (
        public.current_user_is_shop_member(p.shop_id)
        or public.current_user_is_aal2_admin()
      )
  );
$$;

create or replace function public.current_user_can_upload_product_asset(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid text := public.current_app_user_id()::text;
begin
  if public.current_app_user_id() is null then
    return false;
  end if;

  if not public.is_valid_product_asset_path(p_object_name) then
    return false;
  end if;

  if split_part(p_object_name, '/', 1) <> v_uid then
    return false;
  end if;

  if split_part(p_object_name, '/', 3) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     or split_part(p_object_name, '/', 2) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;

  return exists (
    select 1
    from public.products p
    where p.id = split_part(p_object_name, '/', 3)::uuid
      and p.shop_id = split_part(p_object_name, '/', 2)::uuid
      and p.status <> 'suspended'::public.product_status
      and public.current_user_can_manage_shop_products(p.shop_id)
  );
end;
$$;

create or replace function public.current_user_can_delete_product_asset(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.current_app_user_id() is null then
    return false;
  end if;

  if not public.is_valid_product_asset_path(p_object_name) then
    return false;
  end if;

  return exists (
    select 1
    from public.products p
    where p.id = split_part(p_object_name, '/', 3)::uuid
      and p.shop_id = split_part(p_object_name, '/', 2)::uuid
      and p.status <> 'suspended'::public.product_status
      and public.current_user_can_manage_shop_products(p.shop_id)
  );
end;
$$;

create or replace function public.audit_product_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.audit_logs (
    actor_id, action, entity_type, entity_id, metadata,
    correlation_id, reason, previous_state, new_state
  )
  values (
    public.current_app_user_id(),
    'product.created',
    'product',
    new.id,
    jsonb_build_object(
      'shop_id', new.shop_id::text,
      'status', new.status::text,
      'name', new.name,
      'category', new.category,
      'price_rwf', new.price_rwf,
      'stock_quantity', new.stock_quantity
    ),
    gen_random_uuid(),
    null,
    null,
    jsonb_build_object(
      'status', new.status::text,
      'shop_id', new.shop_id::text,
      'price_rwf', new.price_rwf,
      'stock_quantity', new.stock_quantity
    )
  );

  return new;
end;
$$;

create or replace function public.audit_product_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(current_setting('app.reason', true), '')), '');
  v_correlation uuid := nullif(current_setting('app.correlation_id', true), '')::uuid;
  v_action text;
begin
  if new.status is distinct from old.status then
    if old.status = 'suspended'::public.product_status
      and new.status <> 'suspended'::public.product_status then
      v_action := 'product.restored';
    elsif new.status = 'published'::public.product_status then
      v_action := 'product.published';
    elsif new.status = 'archived'::public.product_status then
      v_action := 'product.archived';
    elsif new.status = 'suspended'::public.product_status then
      v_action := 'product.suspended';
    else
      v_action := 'product.status_changed';
    end if;

    insert into public.audit_logs (
      actor_id, action, entity_type, entity_id, metadata,
      correlation_id, reason, previous_state, new_state
    )
    values (
      public.current_app_user_id(),
      v_action,
      'product',
      new.id,
      jsonb_build_object(
        'shop_id', new.shop_id::text,
        'from', old.status::text,
        'to', new.status::text
      ),
      coalesce(v_correlation, gen_random_uuid()),
      left(v_reason, 500),
      jsonb_build_object(
        'status', old.status::text,
        'shop_id', old.shop_id::text,
        'price_rwf', old.price_rwf,
        'stock_quantity', old.stock_quantity
      ),
      jsonb_build_object(
        'status', new.status::text,
        'shop_id', new.shop_id::text,
        'price_rwf', new.price_rwf,
        'stock_quantity', new.stock_quantity
      )
    );
  end if;

  return new;
end;
$$;

create or replace function public.publish_product(p_product_id uuid)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_shop_status public.shop_status;
begin
  if public.current_app_user_id() is null then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null
    or not public.current_user_can_manage_shop_products(v_product.shop_id) then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  if v_product.status = 'suspended'::public.product_status then
    raise exception 'Suspended products cannot be changed by sellers'
      using errcode = 'P0001';
  end if;

  if v_product.status not in (
    'draft'::public.product_status,
    'archived'::public.product_status
  ) then
    raise exception 'Only draft or archived products can be published'
      using errcode = 'P0001';
  end if;

  select s.status
  into v_shop_status
  from public.shops s
  where s.id = v_product.shop_id;

  if v_shop_status not in (
    'approved'::public.shop_status,
    'active'::public.shop_status
  ) then
    raise exception 'Products can only be published for approved or active shops'
      using errcode = 'P0001';
  end if;

  if char_length(btrim(v_product.name)) < 2 then
    raise exception 'Add a product name before publishing'
      using errcode = '23514';
  end if;

  if v_product.description is null
    or char_length(btrim(v_product.description)) < 20 then
    raise exception 'Add a product description of at least 20 characters before publishing'
      using errcode = '23514';
  end if;

  if v_product.price_rwf <= 0 then
    raise exception 'Set a price in RWF greater than zero before publishing'
      using errcode = '23514';
  end if;

  if not exists (
    select 1
    from public.product_images pi
    where pi.product_id = p_product_id
  ) then
    raise exception 'Add at least one product image before publishing'
      using errcode = '23514';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', '', true);

  update public.products
  set status = 'published'::public.product_status,
      published_at = now(),
      archived_at = null
  where id = p_product_id
  returning * into v_product;

  return v_product;
end;
$$;

create or replace function public.archive_product(p_product_id uuid)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
begin
  if public.current_app_user_id() is null then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null
    or not public.current_user_can_manage_shop_products(v_product.shop_id) then
    raise exception 'Not authorized to manage this product'
      using errcode = '42501';
  end if;

  if v_product.status = 'suspended'::public.product_status then
    raise exception 'Suspended products cannot be changed by sellers'
      using errcode = 'P0001';
  end if;

  if v_product.status not in (
    'draft'::public.product_status,
    'published'::public.product_status
  ) then
    raise exception 'Only draft or published products can be archived'
      using errcode = 'P0001';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', '', true);

  update public.products
  set status = 'archived'::public.product_status,
      archived_at = now()
  where id = p_product_id
  returning * into v_product;

  return v_product;
end;
$$;

create or replace function public.admin_suspend_product(
  p_product_id uuid,
  p_reason text
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can suspend products'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required to suspend a product'
      using errcode = '22023';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null then
    raise exception 'Product not found'
      using errcode = 'P0002';
  end if;

  if v_product.status = 'suspended'::public.product_status then
    raise exception 'Product is already suspended'
      using errcode = 'P0001';
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', v_reason, true);

  update public.products
  set status = 'suspended'::public.product_status,
      suspended_from_status = v_product.status,
      suspended_at = now(),
      suspended_by = public.current_app_user_id(),
      suspension_reason = v_reason
  where id = p_product_id
  returning * into v_product;

  perform set_config('app.reason', '', true);

  return v_product;
end;
$$;

create or replace function public.admin_restore_product(
  p_product_id uuid,
  p_reason text
)
returns public.products
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_product public.products;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_target public.product_status;
  v_shop_status public.shop_status;
begin
  if not public.is_admin(public.current_app_user_id()) then
    raise exception 'Only administrators can restore products'
      using errcode = '42501';
  end if;

  if not public.current_session_is_aal2() then
    raise exception 'Multi-factor authentication (AAL2) is required for administrator actions'
      using errcode = '42501';
  end if;

  if v_reason is null or char_length(v_reason) < 5 or char_length(v_reason) > 500 then
    raise exception 'A reason between 5 and 500 characters is required to restore a product'
      using errcode = '22023';
  end if;

  select *
  into v_product
  from public.products p
  where p.id = p_product_id
  for update;

  if v_product.id is null then
    raise exception 'Product not found'
      using errcode = 'P0002';
  end if;

  if v_product.status <> 'suspended'::public.product_status
    or v_product.suspended_from_status is null then
    raise exception 'Only suspended products can be restored'
      using errcode = 'P0001';
  end if;

  v_target := v_product.suspended_from_status;

  if v_target = 'published'::public.product_status then
    select s.status
    into v_shop_status
    from public.shops s
    where s.id = v_product.shop_id;

    if v_shop_status not in (
      'approved'::public.shop_status,
      'active'::public.shop_status
    ) then
      raise exception 'The shop is not approved or active. Restore publication is not allowed while the shop is suspended.'
        using errcode = 'P0001';
    end if;

    if not exists (
      select 1
      from public.product_images pi
      where pi.product_id = p_product_id
    ) then
      raise exception 'Add at least one product image before restoring publication'
        using errcode = '23514';
    end if;
  end if;

  perform set_config('app.correlation_id', gen_random_uuid()::text, true);
  perform set_config('app.reason', v_reason, true);

  update public.products
  set status = v_target,
      published_at = case
        when v_target = 'published'::public.product_status
          then coalesce(published_at, now())
        else published_at
      end,
      archived_at = case
        when v_target = 'archived'::public.product_status
          then coalesce(archived_at, now())
        else archived_at
      end,
      suspended_at = null,
      suspended_by = null,
      suspended_from_status = null,
      suspension_reason = null
  where id = p_product_id
  returning * into v_product;

  perform set_config('app.reason', '', true);

  return v_product;
end;
$$;

create or replace function public.get_or_create_cart()
returns public.carts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_cart from public.carts where user_id = public.current_app_user_id();
  if v_cart.id is null then
    insert into public.carts (user_id) values (public.current_app_user_id()) returning * into v_cart;
  end if;
  return v_cart;
end;
$$;

create or replace function public.add_to_cart(p_product_id uuid, p_quantity integer)
returns public.cart_items
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
  v_product public.products;
  v_shop public.shops;
  v_item public.cart_items;
  v_new_qty integer;
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 1000 then
    raise exception 'Quantity must be between 1 and 1000' using errcode = '22023';
  end if;

  select * into v_product from public.products where id = p_product_id;
  if v_product.id is null then
    raise exception 'Product not found' using errcode = 'P0002';
  end if;
  if v_product.status <> 'published'::public.product_status then
    raise exception 'Product is not available' using errcode = 'P0001';
  end if;

  select * into v_shop from public.shops where id = v_product.shop_id;
  if v_shop.id is null or v_shop.status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
    raise exception 'Shop is not available' using errcode = 'P0001';
  end if;

  if v_product.stock_quantity < p_quantity then
    raise exception 'Insufficient stock' using errcode = 'P0001';
  end if;

  v_cart := public.get_or_create_cart();

  select * into v_item from public.cart_items where cart_id = v_cart.id and product_id = p_product_id;
  if v_item.id is not null then
    v_new_qty := v_item.quantity + p_quantity;
    if v_new_qty > 1000 or v_new_qty > v_product.stock_quantity then
      raise exception 'Insufficient stock' using errcode = 'P0001';
    end if;
    update public.cart_items set quantity = v_new_qty where id = v_item.id returning * into v_item;
  else
    insert into public.cart_items (cart_id, product_id, quantity)
      values (v_cart.id, p_product_id, p_quantity)
      returning * into v_item;
  end if;

  return v_item;
end;
$$;

create or replace function public.update_cart_item(p_product_id uuid, p_quantity integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
  v_product public.products;
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_quantity is null or p_quantity < 0 or p_quantity > 1000 then
    raise exception 'Quantity must be between 0 and 1000' using errcode = '22023';
  end if;

  select * into v_cart from public.carts where user_id = public.current_app_user_id();
  if v_cart.id is null then
    return;
  end if;

  if p_quantity = 0 then
    delete from public.cart_items where cart_id = v_cart.id and product_id = p_product_id;
    return;
  end if;

  select * into v_product from public.products where id = p_product_id;
  if v_product.id is null or v_product.status <> 'published'::public.product_status then
    raise exception 'Product is not available' using errcode = 'P0001';
  end if;
  if v_product.stock_quantity < p_quantity then
    raise exception 'Insufficient stock' using errcode = 'P0001';
  end if;

  update public.cart_items set quantity = p_quantity
    where cart_id = v_cart.id and product_id = p_product_id;
  if not found then
    raise exception 'Cart item not found' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.remove_cart_item(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_cart from public.carts where user_id = public.current_app_user_id();
  if v_cart.id is null then
    return;
  end if;
  delete from public.cart_items where cart_id = v_cart.id and product_id = p_product_id;
end;
$$;

create or replace function public.clear_cart()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_cart from public.carts where user_id = public.current_app_user_id();
  if v_cart.id is null then
    return;
  end if;
  delete from public.cart_items where cart_id = v_cart.id;
end;
$$;

create or replace function public.checkout(
  p_idempotency_key uuid,
  p_contact_name text,
  p_contact_email text,
  p_contact_phone text,
  p_delivery_address text,
  p_delivery_notes text
)
returns setof public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cart public.carts;
  v_existing_count integer;
  v_item record;
  v_product public.products;
  v_shop public.shops;
  v_order public.orders;
  v_subtotal integer;
  v_shop_id uuid;
  v_shop_ids uuid[];
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_idempotency_key is null then
    raise exception 'Idempotency key required' using errcode = '22023';
  end if;

  -- Serialize concurrent checkouts that share an idempotency key so the
  -- unique constraint is not hit and the first result is reused.
  perform pg_advisory_xact_lock(hashtext(p_idempotency_key::text));
  if char_length(btrim(coalesce(p_contact_name, ''))) < 2 then
    raise exception 'Contact name is required' using errcode = '22023';
  end if;
  if p_contact_email is null or p_contact_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'Valid contact email is required' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_delivery_address, ''))) < 5 then
    raise exception 'Delivery address is required' using errcode = '22023';
  end if;

  -- Idempotency: return existing orders for this key
  select count(*) into v_existing_count
    from public.orders where customer_id = public.current_app_user_id() and idempotency_key = p_idempotency_key;
  if v_existing_count > 0 then
    return query select * from public.orders where customer_id = public.current_app_user_id() and idempotency_key = p_idempotency_key;
    return;
  end if;

  select * into v_cart from public.carts where user_id = public.current_app_user_id();
  if v_cart.id is null then
    raise exception 'Cart is empty' using errcode = 'P0001';
  end if;

  if not exists (select 1 from public.cart_items where cart_id = v_cart.id) then
    raise exception 'Cart is empty' using errcode = 'P0001';
  end if;

  -- Collect distinct shop ids
  select array_agg(distinct p.shop_id) into v_shop_ids
    from public.cart_items ci
    join public.products p on p.id = ci.product_id
    where ci.cart_id = v_cart.id;

  -- Validate stock and shops first
  for v_item in
    select ci.product_id, ci.quantity from public.cart_items ci where ci.cart_id = v_cart.id
  loop
    select * into v_product from public.products where id = v_item.product_id for update;
    if v_product.id is null or v_product.status <> 'published'::public.product_status then
      raise exception 'A product in your cart is no longer available' using errcode = 'P0001';
    end if;
    select * into v_shop from public.shops where id = v_product.shop_id;
    if v_shop.id is null or v_shop.status not in ('approved'::public.shop_status, 'active'::public.shop_status) then
      raise exception 'A shop in your cart is no longer available' using errcode = 'P0001';
    end if;
    if v_product.stock_quantity < v_item.quantity then
      raise exception 'Insufficient stock for a product in your cart' using errcode = 'P0001';
    end if;
  end loop;

  -- Create one order per shop
  foreach v_shop_id in array v_shop_ids loop
    -- compute subtotal for this shop
    select coalesce(sum(p.price_rwf * ci.quantity), 0) into v_subtotal
      from public.cart_items ci
      join public.products p on p.id = ci.product_id
      where ci.cart_id = v_cart.id and p.shop_id = v_shop_id;

    insert into public.orders (
      customer_id, shop_id, idempotency_key, contact_name, contact_email,
      contact_phone, delivery_address, delivery_notes, subtotal_rwf, total_rwf
    ) values (
      public.current_app_user_id(), v_shop_id, p_idempotency_key, btrim(p_contact_name), btrim(p_contact_email),
      nullif(btrim(coalesce(p_contact_phone, '')), ''), btrim(p_delivery_address),
      nullif(btrim(coalesce(p_delivery_notes, '')), ''), v_subtotal, v_subtotal
    ) returning * into v_order;

    -- order items + decrement stock
    for v_item in
      select ci.product_id, ci.quantity, p.price_rwf, p.name, p.shop_id
      from public.cart_items ci
      join public.products p on p.id = ci.product_id
      where ci.cart_id = v_cart.id and p.shop_id = v_shop_id
    loop
      insert into public.order_items (order_id, product_id, shop_id, product_name, unit_price_rwf, quantity, line_total_rwf)
        values (v_order.id, v_item.product_id, v_item.shop_id, v_item.name, v_item.price_rwf, v_item.quantity, v_item.price_rwf * v_item.quantity);

      update public.products
        set stock_quantity = stock_quantity - v_item.quantity
        where id = v_item.product_id;
    end loop;
  end loop;

  -- clear cart
  delete from public.cart_items where cart_id = v_cart.id;

  return query select * from public.orders where customer_id = public.current_app_user_id() and idempotency_key = p_idempotency_key;
end;
$$;

create or replace function public.cancel_order(p_order_id uuid, p_reason text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.customer_id <> public.current_app_user_id() and not public.current_user_is_aal2_admin() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if v_order.status not in ('pending'::public.order_status, 'confirmed'::public.order_status) then
    raise exception 'Order cannot be cancelled at this stage' using errcode = 'P0001';
  end if;

  -- restore stock
  update public.products p
    set stock_quantity = p.stock_quantity + oi.quantity
    from public.order_items oi
    where oi.order_id = v_order.id and oi.product_id = p.id;

  update public.orders
    set status = 'cancelled'::public.order_status,
        cancelled_at = now(),
        cancelled_by = public.current_app_user_id(),
        cancellation_reason = coalesce(v_reason, cancellation_reason)
    where id = v_order.id
    returning * into v_order;

  return v_order;
end;
$$;

create or replace function public.seller_update_order_status(p_order_id uuid, p_status text)
returns public.orders
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_new public.order_status;
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  begin
    v_new := p_status::public.order_status;
  exception when others then
    raise exception 'Invalid status' using errcode = '22023';
  end;

  select * into v_order from public.orders where id = p_order_id for update;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if not public.current_user_can_manage_shop(v_order.shop_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  -- allowed transitions
  if v_order.status = 'cancelled'::public.order_status or v_order.status = 'delivered'::public.order_status then
    raise exception 'Order is closed' using errcode = 'P0001';
  end if;
  if v_new = 'cancelled'::public.order_status then
    raise exception 'Use cancel_order for cancellation' using errcode = 'P0001';
  end if;

  update public.orders set status = v_new where id = v_order.id returning * into v_order;
  return v_order;
end;
$$;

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
  if public.current_app_user_id() is null or not public.current_user_is_admin() then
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
  if public.current_app_user_id() is null or not public.current_user_is_admin() then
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
     set status = 'cancelled', cancelled_at = now(), cancelled_by = public.current_app_user_id()
   where id = v_sub.id
   returning * into v_sub;
  return v_sub;
end;
$$;

create or replace function public.enforce_product_quota()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer;
  v_count integer;
  v_owner text;
begin
  select owner_id into v_owner from public.shops where id = new.shop_id;
  -- resolve active subscription limit
  select coalesce(sp.product_limit, 10) into v_limit
    from public.seller_subscriptions ss
    join public.subscription_plans sp on sp.id = ss.plan_id
    join public.seller_profiles prof on prof.id = ss.seller_profile_id
   where prof.user_id = v_owner
     and ss.status = 'active'
     and (ss.ends_at is null or ss.ends_at > now())
   order by ss.created_at desc
   limit 1;
  if v_limit is null then v_limit := 10; end if;

  perform pg_advisory_xact_lock(hashtext('product_quota:' || new.shop_id::text));
  select count(*) into v_count from public.products where shop_id = new.shop_id;
  if v_count >= v_limit then
    raise exception 'Product quota exceeded (limit %)', v_limit using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create or replace function public.request_sponsored_listing(
  p_shop_id uuid,
  p_product_id uuid,
  p_title text,
  p_requested_start timestamptz,
  p_requested_end timestamptz
)
returns public.sponsored_listings
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.sponsored_listings;
begin
  if public.current_app_user_id() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.current_user_can_manage_shop(p_shop_id) then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_requested_end <= p_requested_start then
    raise exception 'Invalid date range' using errcode = '22023';
  end if;
  insert into public.sponsored_listings (shop_id, product_id, title, requested_start, requested_end, status)
  values (p_shop_id, p_product_id, btrim(p_title), p_requested_start, p_requested_end, 'pending')
  returning * into v_row;
  return v_row;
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
  if public.current_app_user_id() is null or not public.current_user_is_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('approved','rejected') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  update public.sponsored_listings
     set status = p_status,
         admin_note = nullif(btrim(p_admin_note), ''),
         approved_by = case when p_status = 'approved' then public.current_app_user_id() else null end,
         approved_at = case when p_status = 'approved' then now() else null end
   where id = p_id
   returning * into v_row;
  if v_row.id is null then
    raise exception 'Sponsored listing not found' using errcode = 'P0002';
  end if;
  return v_row;
end;
$$;

create or replace function public.record_shop_visit(p_shop_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.shops where id = p_shop_id) then
    return;
  end if;
  insert into public.shop_visits (shop_id, visitor_id) values (p_shop_id, public.current_app_user_id());
end;
$$;

create or replace function public.record_product_view(p_product_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_shop_id uuid;
begin
  select shop_id into v_shop_id from public.products where id = p_product_id and status = 'published';
  if v_shop_id is null then return; end if;
  insert into public.product_views (product_id, shop_id, visitor_id) values (p_product_id, v_shop_id, public.current_app_user_id());
end;
$$;

create or replace function public.record_commission_for_order(p_order_id uuid)
returns public.commission_records
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders;
  v_rate integer;
  v_gross integer;
  v_comm integer;
  v_rec public.commission_records;
begin
  select * into v_order from public.orders where id = p_order_id;
  if v_order.id is null then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if v_order.status not in ('delivered'::public.order_status) then
    raise exception 'Commission only for delivered orders' using errcode = 'P0001';
  end if;
  -- idempotent: return existing
  select * into v_rec from public.commission_records where order_id = p_order_id;
  if v_rec.id is not null then
    return v_rec;
  end if;
  -- rate from active subscription or default 500
  select coalesce(sp.commission_rate_bp, 500) into v_rate
    from public.seller_subscriptions ss
    join public.subscription_plans sp on sp.id = ss.plan_id
    join public.seller_profiles prof on prof.id = ss.seller_profile_id
    join public.shops s on s.owner_id = prof.user_id
   where s.id = v_order.shop_id
     and ss.status = 'active'
     and (ss.ends_at is null or ss.ends_at > now())
   order by ss.created_at desc
   limit 1;
  if v_rate is null then v_rate := 500; end if;
  v_gross := v_order.total_rwf;
  v_comm := (v_gross * v_rate) / 10000;
  insert into public.commission_records (order_id, shop_id, gross_amount_rwf, commission_rate_bp, commission_amount_rwf, seller_earning_rwf, status)
  values (p_order_id, v_order.shop_id, v_gross, v_rate, v_comm, v_gross - v_comm, 'pending')
  returning * into v_rec;
  return v_rec;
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
  if public.current_app_user_id() is null or not public.current_user_is_admin() then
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
  if public.current_app_user_id() is null or not public.current_user_is_aal2_admin() then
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
  if public.current_app_user_id() is null or not public.current_user_is_aal2_admin() then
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
     set status = 'cancelled', cancelled_at = now(), cancelled_by = public.current_app_user_id()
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
  if public.current_app_user_id() is null or not public.current_user_is_aal2_admin() then
    raise exception 'Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('approved','rejected') then
    raise exception 'Invalid status' using errcode = '22023';
  end if;
  update public.sponsored_listings
     set status = p_status,
         admin_note = nullif(btrim(p_admin_note), ''),
         approved_by = case when p_status = 'approved' then public.current_app_user_id() else null end,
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
  if public.current_app_user_id() is null or not public.current_user_is_aal2_admin() then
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
  insert into public.shop_visits (shop_id, visitor_id) values (p_shop_id, public.current_app_user_id());
end;
$$;

create or replace function public.notify_on_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient text;
begin
  select s.owner_id into v_recipient
  from public.shops s
  where s.id = new.shop_id;

  if v_recipient is not null then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (v_recipient, 'order_created', 'New order received', 'Order ' || new.order_number || ' has been placed.', '/seller/orders/' || new.id, 'order', new.id, 'order_created:' || new.id::text)
    on conflict (dedup_key) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.notify_on_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (new.customer_id, 'order_status', 'Order status updated', 'Order ' || new.order_number || ' is now ' || new.status || '.', '/customer/orders/' || new.id, 'order', new.id, 'order_status:' || new.id::text || ':' || new.status::text)
    on conflict (dedup_key) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.notify_on_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer text;
  v_shop_owner text;
  v_recipient text;
begin
  select c.customer_id, s.owner_id into v_customer, v_shop_owner
  from public.conversations c
  join public.shops s on s.id = c.shop_id
  where c.id = new.conversation_id;

  if new.sender_id = v_customer then
    v_recipient := v_shop_owner;
  else
    v_recipient := v_customer;
  end if;

  if v_recipient is not null and v_recipient <> new.sender_id then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (v_recipient, 'new_message', 'New message', left(new.body, 120), '/customer/messages/' || new.conversation_id, 'conversation', new.conversation_id, 'message:' || new.id::text)
    on conflict (dedup_key) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.notify_on_new_order()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_recipient text;
begin
  for v_recipient in
    select sm.user_id
    from public.shop_members sm
    where sm.shop_id = new.shop_id
      and sm.member_role in ('owner'::public.shop_member_role, 'manager'::public.shop_member_role)
  loop
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (v_recipient, 'order_created', 'New order received', 'Order ' || new.order_number || ' has been placed.', '/seller/orders/' || new.id, 'order', new.id, 'order_created:' || new.id::text || ':' || v_recipient::text)
    on conflict (dedup_key) do nothing;
  end loop;
  return new;
end;
$$;

create or replace function public.notify_on_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
    values (new.customer_id, 'order_status', 'Order status updated', 'Order ' || new.order_number || ' is now ' || new.status || '.', '/customer/orders/' || new.id, 'order', new.id, 'order_status:' || new.id::text || ':' || new.status::text)
    on conflict (dedup_key) do nothing;
  end if;
  return new;
end;
$$;

create or replace function public.notify_on_new_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_customer text;
  v_recipient text;
begin
  select c.customer_id into v_customer
  from public.conversations c
  where c.id = new.conversation_id;

  if new.sender_id = v_customer then
    -- notify all authorized shop managers/owners except the sender
    for v_recipient in
      select sm.user_id
      from public.conversations c
      join public.shop_members sm on sm.shop_id = c.shop_id
      where c.id = new.conversation_id
        and sm.member_role in ('owner'::public.shop_member_role, 'manager'::public.shop_member_role)
        and sm.user_id <> new.sender_id
    loop
      insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
      values (v_recipient, 'new_message', 'New message', left(new.body, 120), '/seller/messages/' || new.conversation_id, 'conversation', new.conversation_id, 'message:' || new.id::text || ':' || v_recipient::text)
      on conflict (dedup_key) do nothing;
    end loop;
  else
    -- sender is seller/manager: notify customer
    if v_customer is not null and v_customer <> new.sender_id then
      insert into public.notifications (recipient_id, type, title, body, link, entity_type, entity_id, dedup_key)
      values (v_customer, 'new_message', 'New message', left(new.body, 120), '/customer/messages/' || new.conversation_id, 'conversation', new.conversation_id, 'message:' || new.id::text || ':' || v_customer::text)
      on conflict (dedup_key) do nothing;
    end if;
  end if;
  return new;
end;
$$;

create trigger product_images_validate_path
  before insert or update of object_path, product_id, uploaded_by on public.product_images
  for each row execute function public.validate_product_image_path();

-- MFA: Clerk session tokens carry "fva" = [firstFactorAgeMinutes,
-- secondFactorAgeMinutes]. A second value >= 0 means a second factor passed.
-- Supabase's "aal2" claim stays accepted for local database verification.
create or replace function public.current_session_is_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal') = 'aal2'
    or coalesce(
      (
        (nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'fva' ->> 1)
      )::integer >= 0,
      false
    ),
    false
  );
$$;

revoke all on function public.current_session_is_aal2() from public, anon, authenticated;
grant execute on function public.current_session_is_aal2() to service_role;

-- Helper/RPC execution grants after the signature change.
revoke all on function public.is_admin(text) from public, anon, authenticated;
revoke all on function public.has_role(text, public.app_role) from public, anon, authenticated;
revoke all on function public.is_shop_member(uuid, text) from public, anon, authenticated;
revoke all on function public.can_manage_shop(uuid, text) from public, anon, authenticated;
grant execute on function public.is_admin(text) to service_role;
grant execute on function public.has_role(text, public.app_role) to service_role;
grant execute on function public.is_shop_member(uuid, text) to service_role;
grant execute on function public.can_manage_shop(uuid, text) to service_role;

revoke all on function public.admin_set_user_role(text, public.app_role, boolean, text) from public, anon;
grant execute on function public.admin_set_user_role(text, public.app_role, boolean, text)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Clerk user bootstrap: create the caller's profile and default role
-- ----------------------------------------------------------------------------
create or replace function public.ensure_current_user_profile(
  p_email text,
  p_full_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id text := public.current_app_user_id();
  v_email text;
  v_full_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- Bootstrap runs as the system: clear the request JWT so the role guard
  -- trigger accepts the default customer grant and records a null actor.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);

  v_email := btrim(coalesce(p_email, ''));
  if position('@' in v_email) <= 1 then
    v_email := 'user@weitrade.rw';
  end if;

  v_full_name := nullif(btrim(coalesce(p_full_name, '')), '');
  if v_full_name is null or char_length(v_full_name) < 2 then
    v_full_name := coalesce(nullif(split_part(v_email, '@', 1), ''), 'Customer');
  end if;
  v_full_name := left(v_full_name, 120);

  insert into public.profiles (id, email, full_name)
  values (v_user_id, left(v_email, 254), v_full_name)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (v_user_id, 'customer'::public.app_role)
  on conflict (user_id, role) do nothing;
end;
$$;

revoke all on function public.ensure_current_user_profile(text, text) from public, anon;
grant execute on function public.ensure_current_user_profile(text, text)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Re-create all row level security policies
-- ----------------------------------------------------------------------------
drop policy if exists "Profiles: owner or admin can read" on public.profiles;
create policy "Profiles: owner or admin can read"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select public.current_app_user_id())
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Profiles: owner or admin can update" on public.profiles;
create policy "Profiles: owner or admin can update"
  on public.profiles
  for update
  to authenticated
  using (
    id = (select public.current_app_user_id())
    or public.is_admin((select public.current_app_user_id()))
  )
  with check (
    id = (select public.current_app_user_id())
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "User roles: owner or admin can read" on public.user_roles;
create policy "User roles: owner or admin can read"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select public.current_app_user_id())
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "User roles: admins can insert" on public.user_roles;
create policy "User roles: admins can insert"
  on public.user_roles
  for insert
  to authenticated
  with check (public.is_admin((select public.current_app_user_id())));

drop policy if exists "User roles: admins can update" on public.user_roles;
create policy "User roles: admins can update"
  on public.user_roles
  for update
  to authenticated
  using (public.is_admin((select public.current_app_user_id())))
  with check (public.is_admin((select public.current_app_user_id())));

drop policy if exists "User roles: admins can delete" on public.user_roles;
create policy "User roles: admins can delete"
  on public.user_roles
  for delete
  to authenticated
  using (public.is_admin((select public.current_app_user_id())));

drop policy if exists "Seller profiles: owner or admin can read" on public.seller_profiles;
create policy "Seller profiles: owner or admin can read"
  on public.seller_profiles
  for select
  to authenticated
  using (
    user_id = (select public.current_app_user_id())
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Seller profiles: user can apply or admin can insert" on public.seller_profiles;
create policy "Seller profiles: user can apply or admin can insert"
  on public.seller_profiles
  for insert
  to authenticated
  with check (
    user_id = (select public.current_app_user_id())
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Seller profiles: owner can edit active application or admin can update" on public.seller_profiles;
create policy "Seller profiles: owner can edit active application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status
      )
    )
    or public.is_admin((select public.current_app_user_id()))
  )
  with check (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status
      )
    )
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Shops: public can read approved and active" on public.shops;
create policy "Shops: public can read approved and active"
  on public.shops
  for select
  to anon, authenticated
  using (status in ('approved'::public.shop_status, 'active'::public.shop_status));

drop policy if exists "Shops: members and admins can read" on public.shops;
create policy "Shops: members and admins can read"
  on public.shops
  for select
  to authenticated
  using (
    public.is_shop_member(id, (select public.current_app_user_id()))
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Shops: approved sellers can create their own shop" on public.shops;
create policy "Shops: approved sellers can create their own shop"
  on public.shops
  for insert
  to authenticated
  with check (
    owner_id = (select public.current_app_user_id())
    and public.has_role((select public.current_app_user_id()), 'seller'::public.app_role)
    and exists (
      select 1
      from public.seller_profiles sp
      where sp.user_id = (select public.current_app_user_id())
        and sp.seller_status = 'approved'::public.seller_status
    )
  );

drop policy if exists "Shops: admins can insert" on public.shops;
create policy "Shops: admins can insert"
  on public.shops
  for insert
  to authenticated
  with check (public.is_admin((select public.current_app_user_id())));

drop policy if exists "Shops: owner or manager can update" on public.shops;
create policy "Shops: owner or manager can update"
  on public.shops
  for update
  to authenticated
  using (public.can_manage_shop(id, (select public.current_app_user_id())))
  with check (public.can_manage_shop(id, (select public.current_app_user_id())));

drop policy if exists "Shops: admins can update" on public.shops;
create policy "Shops: admins can update"
  on public.shops
  for update
  to authenticated
  using (public.is_admin((select public.current_app_user_id())))
  with check (public.is_admin((select public.current_app_user_id())));

drop policy if exists "Shop members: members and admins can read" on public.shop_members;
create policy "Shop members: members and admins can read"
  on public.shop_members
  for select
  to authenticated
  using (
    public.is_shop_member(shop_id, (select public.current_app_user_id()))
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Shop members: owner or manager can add" on public.shop_members;
create policy "Shop members: owner or manager can add"
  on public.shop_members
  for insert
  to authenticated
  with check (
    public.can_manage_shop(shop_id, (select public.current_app_user_id()))
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Shop members: owner or manager can update" on public.shop_members;
create policy "Shop members: owner or manager can update"
  on public.shop_members
  for update
  to authenticated
  using (
    public.can_manage_shop(shop_id, (select public.current_app_user_id()))
    or public.is_admin((select public.current_app_user_id()))
  )
  with check (
    public.can_manage_shop(shop_id, (select public.current_app_user_id()))
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Shop members: owner or manager can remove" on public.shop_members;
create policy "Shop members: owner or manager can remove"
  on public.shop_members
  for delete
  to authenticated
  using (
    public.can_manage_shop(shop_id, (select public.current_app_user_id()))
    or public.is_admin((select public.current_app_user_id()))
  );

drop policy if exists "Audit logs: admins can read" on public.audit_logs;
create policy "Audit logs: admins can read"
  on public.audit_logs
  for select
  to authenticated
  using (public.is_admin((select public.current_app_user_id())));

drop policy if exists "Profiles: owner or admin can read" on public.profiles;

drop policy if exists "Profiles: owner or admin can read" on public.profiles;
create policy "Profiles: owner or admin can read"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select public.current_app_user_id())
    or public.current_user_is_admin()
  );

drop policy if exists "Profiles: owner or admin can update" on public.profiles;

drop policy if exists "Profiles: owner or admin can update" on public.profiles;
create policy "Profiles: owner or admin can update"
  on public.profiles
  for update
  to authenticated
  using (
    id = (select public.current_app_user_id())
    or public.current_user_is_admin()
  )
  with check (
    id = (select public.current_app_user_id())
    or public.current_user_is_admin()
  );

drop policy if exists "User roles: owner or admin can read" on public.user_roles;

drop policy if exists "User roles: owner or admin can read" on public.user_roles;
create policy "User roles: owner or admin can read"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select public.current_app_user_id())
    or public.current_user_is_admin()
  );

drop policy if exists "User roles: admins can insert" on public.user_roles;

drop policy if exists "User roles: admins can insert" on public.user_roles;
create policy "User roles: admins can insert"
  on public.user_roles
  for insert
  to authenticated
  with check (public.current_user_is_admin());

drop policy if exists "User roles: admins can update" on public.user_roles;

drop policy if exists "User roles: admins can update" on public.user_roles;
create policy "User roles: admins can update"
  on public.user_roles
  for update
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

drop policy if exists "User roles: admins can delete" on public.user_roles;

drop policy if exists "User roles: admins can delete" on public.user_roles;
create policy "User roles: admins can delete"
  on public.user_roles
  for delete
  to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Seller profiles: owner or admin can read" on public.seller_profiles;

drop policy if exists "Seller profiles: owner or admin can read" on public.seller_profiles;
create policy "Seller profiles: owner or admin can read"
  on public.seller_profiles
  for select
  to authenticated
  using (
    user_id = (select public.current_app_user_id())
    or public.current_user_is_admin()
  );

drop policy if exists "Seller profiles: user can apply or admin can insert" on public.seller_profiles;

drop policy if exists "Seller profiles: user can apply or admin can insert" on public.seller_profiles;
create policy "Seller profiles: user can apply or admin can insert"
  on public.seller_profiles
  for insert
  to authenticated
  with check (
    user_id = (select public.current_app_user_id())
    or public.current_user_is_admin()
  );

drop policy if exists "Seller profiles: owner can edit active application or admin can update" on public.seller_profiles;

drop policy if exists "Seller profiles: owner can edit active application or admin can update" on public.seller_profiles;
create policy "Seller profiles: owner can edit active application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  )
  with check (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Shops: members and admins can read" on public.shops;

drop policy if exists "Shops: members and admins can read" on public.shops;
create policy "Shops: members and admins can read"
  on public.shops
  for select
  to authenticated
  using (
    owner_id = (select public.current_app_user_id())
    or public.current_user_is_shop_member(id)
    or public.current_user_is_admin()
  );

drop policy if exists "Shops: approved sellers can create their own shop" on public.shops;

drop policy if exists "Shops: approved sellers can create their own shop" on public.shops;
create policy "Shops: approved sellers can create their own shop"
  on public.shops
  for insert
  to authenticated
  with check (
    owner_id = (select public.current_app_user_id())
    and public.current_user_has_role('seller'::public.app_role)
    and exists (
      select 1
      from public.seller_profiles sp
      where sp.user_id = (select public.current_app_user_id())
        and sp.seller_status = 'approved'::public.seller_status
    )
  );

drop policy if exists "Shops: admins can insert" on public.shops;

drop policy if exists "Shops: admins can insert" on public.shops;
create policy "Shops: admins can insert"
  on public.shops
  for insert
  to authenticated
  with check (public.current_user_is_admin());

drop policy if exists "Shops: owner or manager can update" on public.shops;

drop policy if exists "Shops: owner or manager can update" on public.shops;
create policy "Shops: owner or manager can update"
  on public.shops
  for update
  to authenticated
  using (public.current_user_can_manage_shop(id))
  with check (public.current_user_can_manage_shop(id));

drop policy if exists "Shops: admins can update" on public.shops;

drop policy if exists "Shops: admins can update" on public.shops;
create policy "Shops: admins can update"
  on public.shops
  for update
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

drop policy if exists "Shop members: members and admins can read" on public.shop_members;

drop policy if exists "Shop members: members and admins can read" on public.shop_members;
create policy "Shop members: members and admins can read"
  on public.shop_members
  for select
  to authenticated
  using (
    public.current_user_is_shop_member(shop_id)
    or public.current_user_is_admin()
  );

drop policy if exists "Shop members: owner or manager can add" on public.shop_members;

drop policy if exists "Shop members: owner or manager can add" on public.shop_members;
create policy "Shop members: owner or manager can add"
  on public.shop_members
  for insert
  to authenticated
  with check (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_admin()
  );

drop policy if exists "Shop members: owner or manager can update" on public.shop_members;

drop policy if exists "Shop members: owner or manager can update" on public.shop_members;
create policy "Shop members: owner or manager can update"
  on public.shop_members
  for update
  to authenticated
  using (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_admin()
  )
  with check (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_admin()
  );

drop policy if exists "Shop members: owner or manager can remove" on public.shop_members;

drop policy if exists "Shop members: owner or manager can remove" on public.shop_members;
create policy "Shop members: owner or manager can remove"
  on public.shop_members
  for delete
  to authenticated
  using (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_admin()
  );

drop policy if exists "Audit logs: admins can read" on public.audit_logs;

drop policy if exists "Audit logs: admins can read" on public.audit_logs;
create policy "Audit logs: admins can read"
  on public.audit_logs
  for select
  to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Shop review notes: members and admins can read" on public.shop_review_notes;
create policy "Shop review notes: members and admins can read"
  on public.shop_review_notes
  for select
  to authenticated
  using (
    public.current_user_is_shop_member(shop_id)
    or public.current_user_is_admin()
  );

drop policy if exists "Seller review notes: applicant or admin can read" on public.seller_review_notes;
create policy "Seller review notes: applicant or admin can read"
  on public.seller_review_notes
  for select
  to authenticated
  using (
    public.current_user_owns_seller_profile(seller_profile_id)
    or public.current_user_is_admin()
  );

drop policy if exists "Seller profiles: owner can edit active application or admin can update"
  on public.seller_profiles;

drop policy if exists "Seller profiles: owner can edit application or admin can update" on public.seller_profiles;
create policy "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  )
  with check (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles;

drop policy if exists "Seller profiles: owner can edit application or admin can update" on public.seller_profiles;
create policy "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'draft'::public.seller_status,
        'pending'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status,
        'changes_requested'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  )
  with check (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'draft'::public.seller_status,
        'pending'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status,
        'changes_requested'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  );

drop policy if exists "Profiles: owner or admin can read" on public.profiles;

drop policy if exists "Profiles: owner or admin can read" on public.profiles;
create policy "Profiles: owner or admin can read"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select public.current_app_user_id())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Profiles: owner or admin can update" on public.profiles;

drop policy if exists "Profiles: owner or admin can update" on public.profiles;
create policy "Profiles: owner or admin can update"
  on public.profiles
  for update
  to authenticated
  using (
    id = (select public.current_app_user_id())
    or public.current_user_is_aal2_admin()
  )
  with check (
    id = (select public.current_app_user_id())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "User roles: owner or admin can read" on public.user_roles;

drop policy if exists "User roles: owner or admin can read" on public.user_roles;
create policy "User roles: owner or admin can read"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select public.current_app_user_id())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "User roles: admins can insert" on public.user_roles;

drop policy if exists "User roles: admins can insert" on public.user_roles;
create policy "User roles: admins can insert"
  on public.user_roles
  for insert
  to authenticated
  with check (public.current_user_is_aal2_admin());

drop policy if exists "User roles: admins can update" on public.user_roles;

drop policy if exists "User roles: admins can update" on public.user_roles;
create policy "User roles: admins can update"
  on public.user_roles
  for update
  to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

drop policy if exists "User roles: admins can delete" on public.user_roles;

drop policy if exists "User roles: admins can delete" on public.user_roles;
create policy "User roles: admins can delete"
  on public.user_roles
  for delete
  to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Seller profiles: owner or admin can read" on public.seller_profiles;

drop policy if exists "Seller profiles: owner or admin can read" on public.seller_profiles;
create policy "Seller profiles: owner or admin can read"
  on public.seller_profiles
  for select
  to authenticated
  using (
    user_id = (select public.current_app_user_id())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Seller profiles: user can apply or admin can insert" on public.seller_profiles;

drop policy if exists "Seller profiles: user can apply or admin can insert" on public.seller_profiles;
create policy "Seller profiles: user can apply or admin can insert"
  on public.seller_profiles
  for insert
  to authenticated
  with check (
    user_id = (select public.current_app_user_id())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Seller profiles: owner can edit application or admin can update" on public.seller_profiles;

drop policy if exists "Seller profiles: owner can edit application or admin can update" on public.seller_profiles;
create policy "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'draft'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status,
        'changes_requested'::public.seller_status
      )
    )
    or public.current_user_is_aal2_admin()
  )
  with check (
    (
      user_id = (select public.current_app_user_id())
      and seller_status in (
        'draft'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status,
        'changes_requested'::public.seller_status
      )
    )
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Shops: members and admins can read" on public.shops;

drop policy if exists "Shops: members and admins can read" on public.shops;
create policy "Shops: members and admins can read"
  on public.shops
  for select
  to authenticated
  using (
    owner_id = (select public.current_app_user_id())
    or public.current_user_is_shop_member(id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Shops: admins can insert" on public.shops;

drop policy if exists "Shops: admins can insert" on public.shops;
create policy "Shops: admins can insert"
  on public.shops
  for insert
  to authenticated
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Shops: admins can update" on public.shops;

drop policy if exists "Shops: admins can update" on public.shops;
create policy "Shops: admins can update"
  on public.shops
  for update
  to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Shop members: members and admins can read" on public.shop_members;

drop policy if exists "Shop members: members and admins can read" on public.shop_members;
create policy "Shop members: members and admins can read"
  on public.shop_members
  for select
  to authenticated
  using (
    public.current_user_is_shop_member(shop_id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Shop members: owner or manager can add" on public.shop_members;

drop policy if exists "Shop members: owner or manager can add" on public.shop_members;
create policy "Shop members: owner or manager can add"
  on public.shop_members
  for insert
  to authenticated
  with check (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Shop members: owner or manager can update" on public.shop_members;

drop policy if exists "Shop members: owner or manager can update" on public.shop_members;
create policy "Shop members: owner or manager can update"
  on public.shop_members
  for update
  to authenticated
  using (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_aal2_admin()
  )
  with check (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Shop members: owner or manager can remove" on public.shop_members;

drop policy if exists "Shop members: owner or manager can remove" on public.shop_members;
create policy "Shop members: owner or manager can remove"
  on public.shop_members
  for delete
  to authenticated
  using (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Audit logs: admins can read" on public.audit_logs;

drop policy if exists "Audit logs: admins can read" on public.audit_logs;
create policy "Audit logs: admins can read"
  on public.audit_logs
  for select
  to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Shop review notes: members and admins can read" on public.shop_review_notes;

drop policy if exists "Shop review notes: members and admins can read" on public.shop_review_notes;
create policy "Shop review notes: members and admins can read"
  on public.shop_review_notes
  for select
  to authenticated
  using (
    public.current_user_is_shop_member(shop_id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Seller review notes: applicant or admin can read" on public.seller_review_notes;

drop policy if exists "Seller review notes: applicant or admin can read" on public.seller_review_notes;
create policy "Seller review notes: applicant or admin can read"
  on public.seller_review_notes
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.seller_profiles sp
      where sp.id = seller_review_notes.seller_profile_id
        and sp.user_id = (select public.current_app_user_id())
    )
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Products: public can read published products of approved or active shops" on public.products;
create policy "Products: public can read published products of approved or active shops"
  on public.products
  for select
  to anon, authenticated
  using (
    status = 'published'::public.product_status
    and exists (
      select 1
      from public.shops s
      where s.id = products.shop_id
        and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
    )
  );

drop policy if exists "Products: shop members and admins can read" on public.products;
create policy "Products: shop members and admins can read"
  on public.products
  for select
  to authenticated
  using (
    public.current_user_is_shop_member(shop_id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Products: approved seller managers can create draft products" on public.products;
create policy "Products: approved seller managers can create draft products"
  on public.products
  for insert
  to authenticated
  with check (
    public.current_user_can_manage_shop_products(shop_id)
    and status = 'draft'::public.product_status
    and created_by = (select public.current_app_user_id())
  );

drop policy if exists "Products: approved seller managers can update non-suspended products" on public.products;
create policy "Products: approved seller managers can update non-suspended products"
  on public.products
  for update
  to authenticated
  using (
    public.current_user_can_manage_shop_products(shop_id)
    and status <> 'suspended'::public.product_status
  )
  with check (
    public.current_user_can_manage_shop_products(shop_id)
    and status <> 'suspended'::public.product_status
  );

drop policy if exists "Product images: public can read images of published products" on public.product_images;
create policy "Product images: public can read images of published products"
  on public.product_images
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.products p
      join public.shops s on s.id = p.shop_id
      where p.id = product_images.product_id
        and p.status = 'published'::public.product_status
        and s.status in ('approved'::public.shop_status, 'active'::public.shop_status)
    )
  );

drop policy if exists "Product images: shop members and admins can read" on public.product_images;
create policy "Product images: shop members and admins can read"
  on public.product_images
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_images.product_id
        and (
          public.current_user_is_shop_member(p.shop_id)
          or public.current_user_is_aal2_admin()
        )
    )
  );

drop policy if exists "Product images: approved seller managers can attach uploaded images" on public.product_images;
create policy "Product images: approved seller managers can attach uploaded images"
  on public.product_images
  for insert
  to authenticated
  with check (
    public.current_user_can_upload_product_asset(object_path)
  );

drop policy if exists "Product images: approved seller managers can edit image text" on public.product_images;
create policy "Product images: approved seller managers can edit image text"
  on public.product_images
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.products p
      where p.id = product_images.product_id
        and p.status <> 'suspended'::public.product_status
        and public.current_user_can_manage_shop_products(p.shop_id)
    )
  )
  with check (
    exists (
      select 1
      from public.products p
      where p.id = product_images.product_id
        and p.status <> 'suspended'::public.product_status
        and public.current_user_can_manage_shop_products(p.shop_id)
    )
  );

drop policy if exists "Product images: approved seller managers can remove images" on public.product_images;
create policy "Product images: approved seller managers can remove images"
  on public.product_images
  for delete
  to authenticated
  using (
    public.current_user_can_delete_product_asset(object_path)
  );

drop policy if exists "Carts: owner can read" on public.carts;
create policy "Carts: owner can read" on public.carts for select to authenticated using (user_id = public.current_app_user_id());

drop policy if exists "Carts: owner can insert" on public.carts;
create policy "Carts: owner can insert" on public.carts for insert to authenticated with check (user_id = public.current_app_user_id());

drop policy if exists "Carts: owner can update" on public.carts;
create policy "Carts: owner can update" on public.carts for update to authenticated using (user_id = public.current_app_user_id()) with check (user_id = public.current_app_user_id());

drop policy if exists "Carts: owner can delete" on public.carts;
create policy "Carts: owner can delete" on public.carts for delete to authenticated using (user_id = public.current_app_user_id());

drop policy if exists "Cart items: owner can read" on public.cart_items;
create policy "Cart items: owner can read" on public.cart_items for select to authenticated using (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = public.current_app_user_id()));

drop policy if exists "Cart items: owner can insert" on public.cart_items;
create policy "Cart items: owner can insert" on public.cart_items for insert to authenticated with check (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = public.current_app_user_id()));

drop policy if exists "Cart items: owner can update" on public.cart_items;
create policy "Cart items: owner can update" on public.cart_items for update to authenticated using (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = public.current_app_user_id())) with check (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = public.current_app_user_id()));

drop policy if exists "Cart items: owner can delete" on public.cart_items;
create policy "Cart items: owner can delete" on public.cart_items for delete to authenticated using (exists (select 1 from public.carts c where c.id = cart_items.cart_id and c.user_id = public.current_app_user_id()));

drop policy if exists "Orders: customer can read own" on public.orders;
create policy "Orders: customer can read own" on public.orders for select to authenticated using (customer_id = public.current_app_user_id());

drop policy if exists "Orders: seller can read shop orders" on public.orders;
create policy "Orders: seller can read shop orders" on public.orders for select to authenticated using (public.current_user_can_manage_shop(shop_id));

drop policy if exists "Orders: admin can read all" on public.orders;
create policy "Orders: admin can read all" on public.orders for select to authenticated using (public.current_user_is_aal2_admin());

drop policy if exists "Order items: customer can read own" on public.order_items;
create policy "Order items: customer can read own" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_items.order_id and o.customer_id = public.current_app_user_id()));

drop policy if exists "Order items: seller can read shop order items" on public.order_items;
create policy "Order items: seller can read shop order items" on public.order_items for select to authenticated using (exists (select 1 from public.orders o where o.id = order_items.order_id and public.current_user_can_manage_shop(o.shop_id)));

drop policy if exists "Order items: admin can read all" on public.order_items;
create policy "Order items: admin can read all" on public.order_items for select to authenticated using (public.current_user_is_aal2_admin());

drop policy if exists "Subscription plans: public read active" on public.subscription_plans;
create policy "Subscription plans: public read active" on public.subscription_plans
  for select to anon, authenticated
  using (is_active = true);

drop policy if exists "Subscription plans: admin read all" on public.subscription_plans;
create policy "Subscription plans: admin read all" on public.subscription_plans
  for select to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Subscription plans: admin insert" on public.subscription_plans;
create policy "Subscription plans: admin insert" on public.subscription_plans
  for insert to authenticated
  with check (public.current_user_is_admin());

drop policy if exists "Subscription plans: admin update" on public.subscription_plans;
create policy "Subscription plans: admin update" on public.subscription_plans
  for update to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

drop policy if exists "Subscription plans: admin delete" on public.subscription_plans;
create policy "Subscription plans: admin delete" on public.subscription_plans
  for delete to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Seller subscriptions: owner read" on public.seller_subscriptions;
create policy "Seller subscriptions: owner read" on public.seller_subscriptions
  for select to authenticated
  using (public.current_user_owns_seller_profile(seller_profile_id));

drop policy if exists "Seller subscriptions: admin read" on public.seller_subscriptions;
create policy "Seller subscriptions: admin read" on public.seller_subscriptions
  for select to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Sponsored: seller read own" on public.sponsored_listings;
create policy "Sponsored: seller read own" on public.sponsored_listings
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

drop policy if exists "Sponsored: admin read all" on public.sponsored_listings;
create policy "Sponsored: admin read all" on public.sponsored_listings
  for select to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Sponsored: seller insert own" on public.sponsored_listings;
create policy "Sponsored: seller insert own" on public.sponsored_listings
  for insert to authenticated
  with check (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

drop policy if exists "Sponsored: admin update" on public.sponsored_listings;
create policy "Sponsored: admin update" on public.sponsored_listings
  for update to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

drop policy if exists "Shop visits: seller read own" on public.shop_visits;
create policy "Shop visits: seller read own" on public.shop_visits
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

drop policy if exists "Shop visits: admin read all" on public.shop_visits;
create policy "Shop visits: admin read all" on public.shop_visits
  for select to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Product views: seller read own" on public.product_views;
create policy "Product views: seller read own" on public.product_views
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

drop policy if exists "Product views: admin read all" on public.product_views;
create policy "Product views: admin read all" on public.product_views
  for select to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Commissions: seller read own" on public.commission_records;
create policy "Commissions: seller read own" on public.commission_records
  for select to authenticated
  using (exists (select 1 from public.shops s where s.id = shop_id and public.current_user_can_manage_shop(s.id)));

drop policy if exists "Commissions: admin read all" on public.commission_records;
create policy "Commissions: admin read all" on public.commission_records
  for select to authenticated
  using (public.current_user_is_admin());

drop policy if exists "Subscription plans: admin read all" on public.subscription_plans;

drop policy if exists "Subscription plans: admin read all" on public.subscription_plans;
create policy "Subscription plans: admin read all" on public.subscription_plans
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Subscription plans: admin insert" on public.subscription_plans;

drop policy if exists "Subscription plans: admin insert" on public.subscription_plans;
create policy "Subscription plans: admin insert" on public.subscription_plans
  for insert to authenticated
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Subscription plans: admin update" on public.subscription_plans;

drop policy if exists "Subscription plans: admin update" on public.subscription_plans;
create policy "Subscription plans: admin update" on public.subscription_plans
  for update to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Subscription plans: admin delete" on public.subscription_plans;

drop policy if exists "Subscription plans: admin delete" on public.subscription_plans;
create policy "Subscription plans: admin delete" on public.subscription_plans
  for delete to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Seller subscriptions: admin read" on public.seller_subscriptions;

drop policy if exists "Seller subscriptions: admin read" on public.seller_subscriptions;
create policy "Seller subscriptions: admin read" on public.seller_subscriptions
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Sponsored: admin read all" on public.sponsored_listings;

drop policy if exists "Sponsored: admin read all" on public.sponsored_listings;
create policy "Sponsored: admin read all" on public.sponsored_listings
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Sponsored: admin update" on public.sponsored_listings;

drop policy if exists "Sponsored: admin update" on public.sponsored_listings;
create policy "Sponsored: admin update" on public.sponsored_listings
  for update to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Shop visits: admin read all" on public.shop_visits;

drop policy if exists "Shop visits: admin read all" on public.shop_visits;
create policy "Shop visits: admin read all" on public.shop_visits
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Product views: admin read all" on public.product_views;

drop policy if exists "Product views: admin read all" on public.product_views;
create policy "Product views: admin read all" on public.product_views
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Commissions: admin read all" on public.commission_records;

drop policy if exists "Commissions: admin read all" on public.commission_records;
create policy "Commissions: admin read all" on public.commission_records
  for select to authenticated
  using (public.current_user_is_aal2_admin());

drop policy if exists "Favourites: owner can read" on public.product_favourites;
create policy "Favourites: owner can read"
  on public.product_favourites for select to authenticated
  using (user_id = (select public.current_app_user_id()));

drop policy if exists "Favourites: owner can insert" on public.product_favourites;
create policy "Favourites: owner can insert"
  on public.product_favourites for insert to authenticated
  with check (user_id = (select public.current_app_user_id()));

drop policy if exists "Favourites: owner can delete" on public.product_favourites;
create policy "Favourites: owner can delete"
  on public.product_favourites for delete to authenticated
  using (user_id = (select public.current_app_user_id()));

drop policy if exists "Conversations: customer can read own" on public.conversations;
create policy "Conversations: customer can read own"
  on public.conversations for select to authenticated
  using (customer_id = (select public.current_app_user_id()));

drop policy if exists "Conversations: shop manager can read" on public.conversations;
create policy "Conversations: shop manager can read"
  on public.conversations for select to authenticated
  using (public.current_user_can_manage_shop(shop_id));

drop policy if exists "Conversations: customer can create" on public.conversations;
create policy "Conversations: customer can create"
  on public.conversations for insert to authenticated
  with check (customer_id = (select public.current_app_user_id()));

drop policy if exists "Conversations: customer or shop manager can update" on public.conversations;
create policy "Conversations: customer or shop manager can update"
  on public.conversations for update to authenticated
  using (customer_id = (select public.current_app_user_id()) or public.current_user_can_manage_shop(shop_id))
  with check (customer_id = (select public.current_app_user_id()) or public.current_user_can_manage_shop(shop_id));

drop policy if exists "Messages: participants can read" on public.conversation_messages;
create policy "Messages: participants can read"
  on public.conversation_messages for select to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select public.current_app_user_id()) or public.current_user_can_manage_shop(c.shop_id))
    )
  );

drop policy if exists "Messages: participants can insert" on public.conversation_messages;
create policy "Messages: participants can insert"
  on public.conversation_messages for insert to authenticated
  with check (
    sender_id = (select public.current_app_user_id())
    and exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select public.current_app_user_id()) or public.current_user_can_manage_shop(c.shop_id))
    )
  );

drop policy if exists "Messages: participants can mark read" on public.conversation_messages;
create policy "Messages: participants can mark read"
  on public.conversation_messages for update to authenticated
  using (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select public.current_app_user_id()) or public.current_user_can_manage_shop(c.shop_id))
    )
  )
  with check (
    exists (
      select 1 from public.conversations c
      where c.id = conversation_messages.conversation_id
        and (c.customer_id = (select public.current_app_user_id()) or public.current_user_can_manage_shop(c.shop_id))
    )
  );

drop policy if exists "Notifications: owner can read" on public.notifications;
create policy "Notifications: owner can read"
  on public.notifications for select to authenticated
  using (recipient_id = (select public.current_app_user_id()));

drop policy if exists "Notifications: owner can update read_at" on public.notifications;
create policy "Notifications: owner can update read_at"
  on public.notifications for update to authenticated
  using (recipient_id = (select public.current_app_user_id()))
  with check (recipient_id = (select public.current_app_user_id()));

drop policy if exists "Notifications: owner can delete" on public.notifications;
create policy "Notifications: owner can delete"
  on public.notifications for delete to authenticated
  using (recipient_id = (select public.current_app_user_id()));

-- ----------------------------------------------------------------------------
-- 7. Re-apply storage upload folder policies (Clerk user id folder)
-- ----------------------------------------------------------------------------
do $migration$
begin
  if to_regclass('storage.buckets') is not null
     and to_regclass('storage.objects') is not null then
    execute $ddl$
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values (
        'shop-assets',
        'shop-assets',
        true,
        2621440,
        array['image/png', 'image/jpeg', 'image/webp']
      )
      on conflict (id) do update
        set public = excluded.public,
            file_size_limit = excluded.file_size_limit,
            allowed_mime_types = excluded.allowed_mime_types
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can upload" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade shop assets: sellers can upload"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can replace own uploads" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade shop assets: sellers can replace own uploads"
        on storage.objects
        for update
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
        with check (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can delete own uploads" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade shop assets: sellers can delete own uploads"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
    $ddl$;
  end if;
end
$migration$;

do $migration$
begin
  if to_regclass('storage.objects') is not null then
    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can upload" on storage.objects$ddl$;
    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can replace own uploads" on storage.objects$ddl$;
    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can delete own uploads" on storage.objects$ddl$;
    execute $ddl$drop policy if exists "Weitrade shop assets: authenticated users upload own folder" on storage.objects$ddl$;
    execute $ddl$drop policy if exists "Weitrade shop assets: authenticated users update own folder" on storage.objects$ddl$;
    execute $ddl$drop policy if exists "Weitrade shop assets: authenticated users delete own folder" on storage.objects$ddl$;

    execute $ddl$
      create policy "Weitrade shop assets: authenticated users upload own folder"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
        )
    $ddl$;

    execute $ddl$
      create policy "Weitrade shop assets: authenticated users update own folder"
        on storage.objects
        for update
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
        )
        with check (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
        )
    $ddl$;

    execute $ddl$
      create policy "Weitrade shop assets: authenticated users delete own folder"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select public.current_app_user_id())::text
        )
    $ddl$;
  end if;
end
$migration$;

do $migration$
begin
  if to_regclass('storage.buckets') is not null
     and to_regclass('storage.objects') is not null then
    -- Operation-aware policy helpers are required to stop public visitors
    -- from listing objects while still allowing signed URL creation.
    if to_regprocedure('storage.allow_any_operation(text[])') is null then
      raise exception 'Phase 3 storage migration requires Supabase Storage with storage.allow_any_operation(text[])';
    end if;

    execute $ddl$
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values (
        'product-assets',
        'product-assets',
        false,
        2621440,
        array['image/png', 'image/jpeg', 'image/webp']
      )
      on conflict (id) do update
        set public = false,
            file_size_limit = excluded.file_size_limit,
            allowed_mime_types = excluded.allowed_mime_types
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: public can sign published images" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: public can sign published images"
        on storage.objects
        for select
        to anon, authenticated
        using (
          bucket_id = 'product-assets'
          and storage.allow_any_operation(array['storage.object.sign', 'storage.object.sign_many'])
          and public.product_asset_is_public(name)
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: members and admins can sign or delete own images" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: members and admins can sign or delete own images"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'product-assets'
          and (
            (
              storage.allow_any_operation(array['storage.object.sign', 'storage.object.sign_many'])
              and public.current_user_can_view_product_asset(name)
            )
            or (
              storage.allow_any_operation(array['storage.object.delete_many'])
              and public.current_user_can_delete_product_asset(name)
            )
          )
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: approved seller managers can upload" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: approved seller managers can upload"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'product-assets'
          and public.current_user_can_upload_product_asset(name)
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: approved seller managers can delete" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: approved seller managers can delete"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'product-assets'
          and public.current_user_can_delete_product_asset(name)
        )
    $ddl$;

    -- Intentionally no UPDATE policy: product image objects are immutable.
    -- The application uses unique object names and uploads with upsert: false.
  end if;
end
$migration$;
