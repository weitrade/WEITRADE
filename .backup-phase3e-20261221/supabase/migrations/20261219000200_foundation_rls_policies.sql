-- ============================================================================
-- Weitrade PHASE 1 Row Level Security, grants and privileged RPCs
-- Apply AFTER 20261219000100_foundation_schema.sql
--
-- Security model summary
--   profiles        : owner read/update limited columns, admin read all
--   user_roles      : owner read own roles, admin manages, non-admin writes blocked
--   seller_profiles : owner reads/applies/edits business fields, admin manages status
--   shops           : public reads approved/active only; members read their shops;
--                     owner/manager edits safe columns; status changes via RPC only
--   shop_members    : visible to shop members/admins; manageable by owner/manager
--   audit_logs      : admin read only; append-only via SECURITY DEFINER triggers
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper functions used inside RLS policies.
-- SECURITY DEFINER with an empty search_path avoids recursive RLS checks.
-- ----------------------------------------------------------------------------
create or replace function public.is_admin(p_user_id uuid)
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

create or replace function public.has_role(p_user_id uuid, p_role public.app_role)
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

-- True for the owner or any explicit shop member (any member_role).
create or replace function public.is_shop_member(p_shop_id uuid, p_user_id uuid)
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

-- True for the owner or a member with the manager role. Staff can read only.
create or replace function public.can_manage_shop(p_shop_id uuid, p_user_id uuid)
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

-- ----------------------------------------------------------------------------
-- Defense-in-depth trigger: only administrators may change roles through an
-- authenticated session. SQL editor / service contexts have auth.uid() = null.
-- ----------------------------------------------------------------------------
create or replace function public.guard_user_role_changes()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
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

create trigger user_roles_guard_changes
  before insert or update or delete on public.user_roles
  for each row execute function public.guard_user_role_changes();

-- ----------------------------------------------------------------------------
-- Enable RLS on every foundation table
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.audit_logs enable row level security;

-- ----------------------------------------------------------------------------
-- profiles policies
-- ----------------------------------------------------------------------------
create policy "Profiles: owner or admin can read"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

create policy "Profiles: owner or admin can update"
  on public.profiles
  for update
  to authenticated
  using (
    id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  )
  with check (
    id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

-- ----------------------------------------------------------------------------
-- user_roles policies
-- ----------------------------------------------------------------------------
create policy "User roles: owner or admin can read"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

create policy "User roles: admins can insert"
  on public.user_roles
  for insert
  to authenticated
  with check (public.is_admin((select auth.uid())));

create policy "User roles: admins can update"
  on public.user_roles
  for update
  to authenticated
  using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));

create policy "User roles: admins can delete"
  on public.user_roles
  for delete
  to authenticated
  using (public.is_admin((select auth.uid())));

-- ----------------------------------------------------------------------------
-- seller_profiles policies
-- Status columns are not granted to authenticated; use admin_set_seller_status.
-- ----------------------------------------------------------------------------
create policy "Seller profiles: owner or admin can read"
  on public.seller_profiles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

create policy "Seller profiles: user can apply or admin can insert"
  on public.seller_profiles
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    or public.is_admin((select auth.uid()))
  );

create policy "Seller profiles: owner can edit active application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select auth.uid())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status
      )
    )
    or public.is_admin((select auth.uid()))
  )
  with check (
    (
      user_id = (select auth.uid())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status
      )
    )
    or public.is_admin((select auth.uid()))
  );

-- ----------------------------------------------------------------------------
-- shops policies
-- Public may read approved and active shops only. Pending/draft/rejected shops
-- stay private to the owner, members and administrators.
-- ----------------------------------------------------------------------------
create policy "Shops: public can read approved and active"
  on public.shops
  for select
  to anon, authenticated
  using (status in ('approved'::public.shop_status, 'active'::public.shop_status));

create policy "Shops: members and admins can read"
  on public.shops
  for select
  to authenticated
  using (
    public.is_shop_member(id, (select auth.uid()))
    or public.is_admin((select auth.uid()))
  );

create policy "Shops: approved sellers can create their own shop"
  on public.shops
  for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and public.has_role((select auth.uid()), 'seller'::public.app_role)
    and exists (
      select 1
      from public.seller_profiles sp
      where sp.user_id = (select auth.uid())
        and sp.seller_status = 'approved'::public.seller_status
    )
  );

create policy "Shops: admins can insert"
  on public.shops
  for insert
  to authenticated
  with check (public.is_admin((select auth.uid())));

create policy "Shops: owner or manager can update"
  on public.shops
  for update
  to authenticated
  using (public.can_manage_shop(id, (select auth.uid())))
  with check (public.can_manage_shop(id, (select auth.uid())));

create policy "Shops: admins can update"
  on public.shops
  for update
  to authenticated
  using (public.is_admin((select auth.uid())))
  with check (public.is_admin((select auth.uid())));

-- No DELETE policy or grant for authenticated roles. Closing a shop is a status
-- change; hard deletion is reserved for trusted server/service-role maintenance.

-- ----------------------------------------------------------------------------
-- shop_members policies
-- ----------------------------------------------------------------------------
create policy "Shop members: members and admins can read"
  on public.shop_members
  for select
  to authenticated
  using (
    public.is_shop_member(shop_id, (select auth.uid()))
    or public.is_admin((select auth.uid()))
  );

create policy "Shop members: owner or manager can add"
  on public.shop_members
  for insert
  to authenticated
  with check (
    public.can_manage_shop(shop_id, (select auth.uid()))
    or public.is_admin((select auth.uid()))
  );

create policy "Shop members: owner or manager can update"
  on public.shop_members
  for update
  to authenticated
  using (
    public.can_manage_shop(shop_id, (select auth.uid()))
    or public.is_admin((select auth.uid()))
  )
  with check (
    public.can_manage_shop(shop_id, (select auth.uid()))
    or public.is_admin((select auth.uid()))
  );

create policy "Shop members: owner or manager can remove"
  on public.shop_members
  for delete
  to authenticated
  using (
    public.can_manage_shop(shop_id, (select auth.uid()))
    or public.is_admin((select auth.uid()))
  );

-- ----------------------------------------------------------------------------
-- audit_logs policies
-- Append-only from the client's point of view. Triggers and service role write.
-- ----------------------------------------------------------------------------
create policy "Audit logs: admins can read"
  on public.audit_logs
  for select
  to authenticated
  using (public.is_admin((select auth.uid())));

-- ----------------------------------------------------------------------------
-- Privileged RPCs
-- All are SECURITY DEFINER with an internal authorization check.
-- ----------------------------------------------------------------------------

-- A shop owner/manager submits a draft or revised shop for admin review.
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
  if auth.uid() is null
    or not public.can_manage_shop(p_shop_id, auth.uid()) then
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

-- Administrators change shop status through this function. Direct updates to
-- shops.status are not granted to authenticated clients, so sellers cannot
-- publish their own shop. The audit trigger records the change.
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
  if not public.is_admin(auth.uid()) then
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

-- Administrators review seller applications. The status triggers record the
-- audit event and keep the seller role in sync (approved => seller role).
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
  if not public.is_admin(auth.uid()) then
    raise exception 'Only administrators can change seller status'
      using errcode = '42501';
  end if;

  update public.seller_profiles
  set seller_status = p_status,
      reviewed_at = now(),
      reviewed_by = auth.uid()
  where id = p_seller_profile_id
  returning * into v_profile;

  if not found then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  return v_profile;
end;
$$;

-- ----------------------------------------------------------------------------
-- Function privileges
-- Internal/trigger functions are not callable by API roles.
-- ----------------------------------------------------------------------------
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email_updated() from public, anon, authenticated;
revoke all on function public.add_shop_owner_member() from public, anon, authenticated;
revoke all on function public.guard_shop_owner_membership() from public, anon, authenticated;
revoke all on function public.audit_shop_status_change() from public, anon, authenticated;
revoke all on function public.audit_seller_status_change() from public, anon, authenticated;
revoke all on function public.guard_user_role_changes() from public, anon, authenticated;
revoke all on function public.sync_seller_role() from public, anon, authenticated;

revoke all on function public.is_admin(uuid) from public, anon, authenticated;
revoke all on function public.has_role(uuid, public.app_role) from public, anon, authenticated;
revoke all on function public.is_shop_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public.can_manage_shop(uuid, uuid) from public, anon, authenticated;

grant execute on function public.is_admin(uuid) to authenticated, service_role;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;
grant execute on function public.is_shop_member(uuid, uuid) to authenticated, service_role;
grant execute on function public.can_manage_shop(uuid, uuid) to authenticated, service_role;

revoke all on function public.submit_shop_for_review(uuid) from public, anon, authenticated;
revoke all on function public.admin_set_shop_status(uuid, public.shop_status) from public, anon, authenticated;
revoke all on function public.admin_set_seller_status(uuid, public.seller_status) from public, anon, authenticated;

grant execute on function public.submit_shop_for_review(uuid) to authenticated, service_role;
grant execute on function public.admin_set_shop_status(uuid, public.shop_status) to authenticated, service_role;
grant execute on function public.admin_set_seller_status(uuid, public.seller_status) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Table and column privileges
-- Start from deny-all, then grant the minimum needed by each API role.
-- RLS still filters every row for anon/authenticated.
-- ----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;

revoke all on table public.profiles from public, anon, authenticated;
revoke all on table public.user_roles from public, anon, authenticated;
revoke all on table public.seller_profiles from public, anon, authenticated;
revoke all on table public.shops from public, anon, authenticated;
revoke all on table public.shop_members from public, anon, authenticated;
revoke all on table public.audit_logs from public, anon, authenticated;

-- profiles
grant select on table public.profiles to authenticated;
grant update (full_name, phone, avatar_url, bio) on table public.profiles to authenticated;
grant all on table public.profiles to service_role;

-- user_roles (RLS + guard trigger restrict writes to admins / trusted contexts)
grant select, insert, update, delete on table public.user_roles to authenticated;
grant all on table public.user_roles to service_role;

-- seller_profiles: users apply and edit business fields; no status columns
grant select on table public.seller_profiles to authenticated;
grant insert (user_id, business_name, business_email, business_phone, business_address)
  on table public.seller_profiles to authenticated;
grant update (business_name, business_email, business_phone, business_address)
  on table public.seller_profiles to authenticated;
grant all on table public.seller_profiles to service_role;

-- shops: public listing read; safe fields only for insert/update; no status/owner_id
grant select on table public.shops to anon, authenticated;
grant insert (
  owner_id,
  name,
  slug,
  description,
  logo_url,
  cover_image_url,
  address_line,
  city,
  district,
  country,
  latitude,
  longitude,
  contact_email,
  contact_phone,
  contact_whatsapp,
  website_url
) on table public.shops to authenticated;
grant update (
  name,
  slug,
  description,
  logo_url,
  cover_image_url,
  address_line,
  city,
  district,
  country,
  latitude,
  longitude,
  contact_email,
  contact_phone,
  contact_whatsapp,
  website_url
) on table public.shops to authenticated;
grant all on table public.shops to service_role;

-- shop_members: manageable by owner/manager under RLS; owner row protected by trigger
grant select, delete on table public.shop_members to authenticated;
grant insert (shop_id, user_id, member_role) on table public.shop_members to authenticated;
grant update (member_role) on table public.shop_members to authenticated;
grant all on table public.shop_members to service_role;

-- audit_logs: read-only for authenticated admins; writes only via definer triggers/service role
grant select on table public.audit_logs to authenticated;
grant all on table public.audit_logs to service_role;
