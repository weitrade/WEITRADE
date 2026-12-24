-- ============================================================================
-- Weitrade PHASE 1.1 security hardening
-- Applies AFTER 20261219000200_foundation_rls_policies.sql
--
-- Problem
--   The original helper functions accepted arbitrary user/shop identifiers and
--   were executable by every authenticated client. That let any signed-in user
--   probe whether another UUID was an admin, had a role, or belonged to a shop.
--
-- Fix
--   RLS policies only ever need to ask about the current caller (auth.uid()).
--   Introduce self-scoped helpers with the same security properties and move
--   every policy onto them. The identifier-taking helpers remain available to
--   trusted SECURITY DEFINER functions, triggers and service_role, but API
--   roles (anon, authenticated) can no longer execute them directly.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Self-scoped helper functions (always evaluate auth.uid())
-- ----------------------------------------------------------------------------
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
    where ur.user_id = auth.uid()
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
    where ur.user_id = auth.uid()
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
      and s.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.shop_members m
    where m.shop_id = p_shop_id
      and m.user_id = auth.uid()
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
      and s.owner_id = auth.uid()
  )
  or exists (
    select 1
    from public.shop_members m
    where m.shop_id = p_shop_id
      and m.user_id = auth.uid()
      and m.member_role = 'manager'::public.shop_member_role
  );
$$;

revoke all on function public.current_user_is_admin() from public, anon;
revoke all on function public.current_user_has_role(public.app_role) from public, anon;
revoke all on function public.current_user_is_shop_member(uuid) from public, anon;
revoke all on function public.current_user_can_manage_shop(uuid) from public, anon;

grant execute on function public.current_user_is_admin() to authenticated, service_role;
grant execute on function public.current_user_has_role(public.app_role) to authenticated, service_role;
grant execute on function public.current_user_is_shop_member(uuid) to authenticated, service_role;
grant execute on function public.current_user_can_manage_shop(uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- profiles policies
-- ----------------------------------------------------------------------------
drop policy if exists "Profiles: owner or admin can read" on public.profiles;
create policy "Profiles: owner or admin can read"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.current_user_is_admin()
  );

drop policy if exists "Profiles: owner or admin can update" on public.profiles;
create policy "Profiles: owner or admin can update"
  on public.profiles
  for update
  to authenticated
  using (
    id = (select auth.uid())
    or public.current_user_is_admin()
  )
  with check (
    id = (select auth.uid())
    or public.current_user_is_admin()
  );

-- ----------------------------------------------------------------------------
-- user_roles policies
-- ----------------------------------------------------------------------------
drop policy if exists "User roles: owner or admin can read" on public.user_roles;
create policy "User roles: owner or admin can read"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_user_is_admin()
  );

drop policy if exists "User roles: admins can insert" on public.user_roles;
create policy "User roles: admins can insert"
  on public.user_roles
  for insert
  to authenticated
  with check (public.current_user_is_admin());

drop policy if exists "User roles: admins can update" on public.user_roles;
create policy "User roles: admins can update"
  on public.user_roles
  for update
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

drop policy if exists "User roles: admins can delete" on public.user_roles;
create policy "User roles: admins can delete"
  on public.user_roles
  for delete
  to authenticated
  using (public.current_user_is_admin());

-- ----------------------------------------------------------------------------
-- seller_profiles policies
-- ----------------------------------------------------------------------------
drop policy if exists "Seller profiles: owner or admin can read" on public.seller_profiles;
create policy "Seller profiles: owner or admin can read"
  on public.seller_profiles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_user_is_admin()
  );

drop policy if exists "Seller profiles: user can apply or admin can insert" on public.seller_profiles;
create policy "Seller profiles: user can apply or admin can insert"
  on public.seller_profiles
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    or public.current_user_is_admin()
  );

drop policy if exists "Seller profiles: owner can edit active application or admin can update" on public.seller_profiles;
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
    or public.current_user_is_admin()
  )
  with check (
    (
      user_id = (select auth.uid())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  );

-- ----------------------------------------------------------------------------
-- shops policies (the public listing policy is unchanged)
-- ----------------------------------------------------------------------------
drop policy if exists "Shops: members and admins can read" on public.shops;
create policy "Shops: members and admins can read"
  on public.shops
  for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    or public.current_user_is_shop_member(id)
    or public.current_user_is_admin()
  );

drop policy if exists "Shops: approved sellers can create their own shop" on public.shops;
create policy "Shops: approved sellers can create their own shop"
  on public.shops
  for insert
  to authenticated
  with check (
    owner_id = (select auth.uid())
    and public.current_user_has_role('seller'::public.app_role)
    and exists (
      select 1
      from public.seller_profiles sp
      where sp.user_id = (select auth.uid())
        and sp.seller_status = 'approved'::public.seller_status
    )
  );

drop policy if exists "Shops: admins can insert" on public.shops;
create policy "Shops: admins can insert"
  on public.shops
  for insert
  to authenticated
  with check (public.current_user_is_admin());

drop policy if exists "Shops: owner or manager can update" on public.shops;
create policy "Shops: owner or manager can update"
  on public.shops
  for update
  to authenticated
  using (public.current_user_can_manage_shop(id))
  with check (public.current_user_can_manage_shop(id));

drop policy if exists "Shops: admins can update" on public.shops;
create policy "Shops: admins can update"
  on public.shops
  for update
  to authenticated
  using (public.current_user_is_admin())
  with check (public.current_user_is_admin());

-- ----------------------------------------------------------------------------
-- shop_members policies
-- ----------------------------------------------------------------------------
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
create policy "Shop members: owner or manager can add"
  on public.shop_members
  for insert
  to authenticated
  with check (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_admin()
  );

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
create policy "Shop members: owner or manager can remove"
  on public.shop_members
  for delete
  to authenticated
  using (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_admin()
  );

-- ----------------------------------------------------------------------------
-- audit_logs policies
-- ----------------------------------------------------------------------------
drop policy if exists "Audit logs: admins can read" on public.audit_logs;
create policy "Audit logs: admins can read"
  on public.audit_logs
  for select
  to authenticated
  using (public.current_user_is_admin());

-- ----------------------------------------------------------------------------
-- Remove direct API access to identifier-taking helpers.
-- SECURITY DEFINER triggers/RPCs owned by the schema owner keep working, and
-- service_role keeps its grant. Authenticated RLS policies no longer depend on
-- these functions.
-- ----------------------------------------------------------------------------
revoke all on function public.is_admin(uuid) from public, anon, authenticated;
revoke all on function public.has_role(uuid, public.app_role) from public, anon, authenticated;
revoke all on function public.is_shop_member(uuid, uuid) from public, anon, authenticated;
revoke all on function public.can_manage_shop(uuid, uuid) from public, anon, authenticated;

comment on function public.current_user_is_admin() is
  'RLS helper: true when auth.uid() holds the admin role. Does not accept arbitrary identifiers.';
comment on function public.current_user_has_role(public.app_role) is
  'RLS helper: true when auth.uid() holds the given role. Does not accept arbitrary identifiers.';
comment on function public.current_user_is_shop_member(uuid) is
  'RLS helper: true when auth.uid() owns or is a member of the given shop.';
comment on function public.current_user_can_manage_shop(uuid) is
  'RLS helper: true when auth.uid() owns or manages the given shop.';
