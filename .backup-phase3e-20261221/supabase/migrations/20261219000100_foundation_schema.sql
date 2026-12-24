-- ============================================================================
-- Weitrade PHASE 1 foundation schema
-- Applies to: PostgreSQL 15+ / Supabase
--
-- This migration creates the foundation entities only:
--   profiles, user_roles, seller_profiles, shops, shop_members, audit_logs
--
-- Security (RLS, grants, privileged RPCs) lives in the next migration:
--   20261219000200_foundation_rls_policies.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Shared updated_at trigger function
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

-- ----------------------------------------------------------------------------
-- Enumerated types
-- ----------------------------------------------------------------------------
create type public.app_role as enum ('customer', 'seller', 'admin');

create type public.seller_status as enum (
  'pending',
  'approved',
  'suspended',
  'rejected'
);

create type public.shop_status as enum (
  'draft',
  'pending_review',
  'approved',
  'active',
  'rejected',
  'changes_requested',
  'suspended',
  'closed'
);

create type public.shop_member_role as enum ('owner', 'manager', 'staff');

-- ----------------------------------------------------------------------------
-- profiles
-- One row per authenticated user. Created by the auth.users trigger below.
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text not null,
  phone text,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint profiles_email_format
    check (position('@' in email) > 1),
  constraint profiles_full_name_length
    check (char_length(btrim(full_name)) between 1 and 120),
  constraint profiles_phone_length
    check (phone is null or char_length(btrim(phone)) between 7 and 24),
  constraint profiles_avatar_url_https
    check (avatar_url is null or avatar_url ~ '^https://'),
  constraint profiles_bio_length
    check (bio is null or char_length(bio) <= 500)
);

comment on table public.profiles is
  'Public account profile. Email is synced from auth.users and is not self-editable.';

-- ----------------------------------------------------------------------------
-- user_roles
-- A user may hold several roles (for example customer + seller).
-- The role is never accepted from sign-up metadata. New users get "customer"
-- from the auth trigger; admin and seller roles require a trusted process.
-- ----------------------------------------------------------------------------
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  granted_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint user_roles_user_role_key unique (user_id, role)
);

comment on table public.user_roles is
  'Role assignments. Only administrators (or trusted server/SQL processes) may write here.';

-- ----------------------------------------------------------------------------
-- seller_profiles
-- A seller application/account. Approval by an administrator syncs the
-- "seller" role in user_roles (see sync_seller_role trigger).
-- ----------------------------------------------------------------------------
create table public.seller_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  business_name text not null,
  business_email text not null,
  business_phone text,
  business_address text,
  seller_status public.seller_status not null default 'pending',
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint seller_profiles_user_id_key unique (user_id),
  constraint seller_profiles_business_name_length
    check (char_length(btrim(business_name)) between 2 and 120),
  constraint seller_profiles_business_email_format
    check (business_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint seller_profiles_business_phone_length
    check (business_phone is null or char_length(btrim(business_phone)) between 7 and 24),
  constraint seller_profiles_business_address_length
    check (business_address is null or char_length(business_address) <= 300)
);

comment on table public.seller_profiles is
  'Seller business account. Users may submit and edit their own application; only admins can change seller_status.';

-- ----------------------------------------------------------------------------
-- shops
-- Each shop belongs to exactly one owner (auth.users). Shop slugs are the
-- public storefront URL: /shop/<slug>.
-- ----------------------------------------------------------------------------
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete restrict,
  name text not null,
  slug text not null,
  description text,
  logo_url text,
  cover_image_url text,
  status public.shop_status not null default 'draft',

  address_line text,
  city text,
  district text,
  country text not null default 'RW',
  latitude double precision,
  longitude double precision,

  contact_email text,
  contact_phone text,
  contact_whatsapp text,
  website_url text,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint shops_slug_key unique (slug),
  constraint shops_name_length
    check (char_length(btrim(name)) between 2 and 80),
  constraint shops_slug_format
    check (
      char_length(slug) between 3 and 48
      and slug = lower(slug)
      and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    ),
  constraint shops_description_length
    check (description is null or char_length(description) <= 2000),
  constraint shops_logo_url_https
    check (logo_url is null or logo_url ~ '^https://'),
  constraint shops_cover_image_url_https
    check (cover_image_url is null or cover_image_url ~ '^https://'),
  constraint shops_address_line_length
    check (address_line is null or char_length(address_line) <= 200),
  constraint shops_city_length
    check (city is null or char_length(btrim(city)) between 2 and 80),
  constraint shops_district_length
    check (district is null or char_length(btrim(district)) between 2 and 80),
  constraint shops_country_format
    check (country ~ '^[A-Z]{2}$'),
  constraint shops_latitude_range
    check (latitude is null or latitude between -90 and 90),
  constraint shops_longitude_range
    check (longitude is null or longitude between -180 and 180),
  constraint shops_coordinates_pair
    check ((latitude is null) = (longitude is null)),
  constraint shops_contact_email_format
    check (
      contact_email is null
      or contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  constraint shops_contact_phone_length
    check (contact_phone is null or char_length(btrim(contact_phone)) between 7 and 24),
  constraint shops_contact_whatsapp_length
    check (contact_whatsapp is null or char_length(btrim(contact_whatsapp)) between 7 and 24),
  constraint shops_website_url_https
    check (website_url is null or website_url ~ '^https://')
);

comment on table public.shops is
  'Seller storefronts. Only approved and active shops are publicly readable.';
comment on column public.shops.status is
  'Public discovery is allowed only for approved and active. Sellers cannot update this column directly.';

create index shops_owner_id_idx on public.shops (owner_id);
create index shops_status_idx on public.shops (status);
create index shops_public_listing_idx
  on public.shops (status, updated_at desc)
  where status in ('approved', 'active');
create index shops_location_idx
  on public.shops (latitude, longitude)
  where latitude is not null and longitude is not null;

-- ----------------------------------------------------------------------------
-- shop_members
-- Explicit authorization records for people who help run a shop.
-- The shop owner gets an "owner" membership row automatically.
-- ----------------------------------------------------------------------------
create table public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  member_role public.shop_member_role not null default 'staff',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint shop_members_shop_user_key unique (shop_id, user_id)
);

comment on table public.shop_members is
  'Shop membership and delegated access. The owner_id on shops remains the canonical owner.';

create index shop_members_user_id_idx on public.shop_members (user_id);
create index shop_members_shop_id_idx on public.shop_members (shop_id);

-- ----------------------------------------------------------------------------
-- audit_logs
-- Append-only record of sensitive actions. No client role can update or
-- delete rows. Status-change triggers write rows through SECURITY DEFINER.
-- ----------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),

  constraint audit_logs_action_length
    check (char_length(action) between 3 and 100),
  constraint audit_logs_entity_type_length
    check (char_length(entity_type) between 2 and 60),
  constraint audit_logs_metadata_object
    check (jsonb_typeof(metadata) = 'object')
);

comment on table public.audit_logs is
  'Append-only audit trail. Readable by administrators only.';

create index audit_logs_created_at_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id);

-- ----------------------------------------------------------------------------
-- updated_at triggers
-- ----------------------------------------------------------------------------
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger user_roles_set_updated_at
  before update on public.user_roles
  for each row execute function public.set_updated_at();

create trigger seller_profiles_set_updated_at
  before update on public.seller_profiles
  for each row execute function public.set_updated_at();

create trigger shops_set_updated_at
  before update on public.shops
  for each row execute function public.set_updated_at();

create trigger shop_members_set_updated_at
  before update on public.shop_members
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- Auth integration: create profile + customer role for each new user
-- ----------------------------------------------------------------------------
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
  values (new.id, coalesce(new.email, ''), v_full_name);

  -- Every account starts as a customer. Never trust a role from sign-up metadata.
  insert into public.user_roles (user_id, role)
  values (new.id, 'customer'::public.app_role)
  on conflict (user_id, role) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep the profile email in sync when the auth email changes.
create or replace function public.handle_user_email_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = coalesce(new.email, '')
  where id = new.id;

  return new;
end;
$$;

create trigger on_auth_user_email_updated
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_updated();

-- ----------------------------------------------------------------------------
-- Shop ownership triggers
-- ----------------------------------------------------------------------------

-- Add the owner as a member in the same transaction that creates the shop.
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

create trigger shops_add_owner_member
  after insert on public.shops
  for each row execute function public.add_shop_owner_member();

-- The owner membership row cannot be removed, moved or demoted.
-- Only the real owner_id may hold the "owner" member_role.
create or replace function public.guard_shop_owner_membership()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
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

create trigger shop_members_guard_owner
  before insert or update or delete on public.shop_members
  for each row execute function public.guard_shop_owner_membership();

-- ----------------------------------------------------------------------------
-- Audit triggers for status changes
-- ----------------------------------------------------------------------------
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
      auth.uid(),
      'shop.status_changed',
      'shop',
      new.id,
      jsonb_build_object('from', old.status::text, 'to', new.status::text)
    );
  end if;

  return new;
end;
$$;

create trigger shops_audit_status_change
  after update of status on public.shops
  for each row execute function public.audit_shop_status_change();

-- Keep the seller role in sync with the seller application status.
create or replace function public.sync_seller_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.seller_status = 'approved'::public.seller_status then
    insert into public.user_roles (user_id, role, granted_by)
    values (new.user_id, 'seller'::public.app_role, auth.uid())
    on conflict (user_id, role) do nothing;
  else
    delete from public.user_roles
    where user_id = new.user_id
      and role = 'seller'::public.app_role;
  end if;

  return new;
end;
$$;

create trigger seller_profiles_sync_role
  after insert or update of seller_status on public.seller_profiles
  for each row execute function public.sync_seller_role();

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
      auth.uid(),
      'seller.status_changed',
      'seller_profile',
      new.id,
      jsonb_build_object('from', old.seller_status::text, 'to', new.seller_status::text)
    );
  end if;

  return new;
end;
$$;

create trigger seller_profiles_audit_status
  after update of seller_status on public.seller_profiles
  for each row execute function public.audit_seller_status_change();
