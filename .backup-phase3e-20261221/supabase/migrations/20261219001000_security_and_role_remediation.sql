-- ============================================================================
-- Weitrade security & multi-role remediation
-- Applies AFTER 20261219000900_admin_security_audit.sql
--
-- Hardens:
--   * Internal AAL2 admin helper (current_user_is_aal2_admin).
--   * Restrictive AAL2 enforcement in RLS for admin-only reads/writes across
--     profiles, user_roles, seller_profiles, shops, shop_members, review notes
--     and audit_logs. Self-read of user_roles stays allowed at AAL1 so an
--     admin can reach /admin/security and enroll/verify MFA without lockout.
--   * Role-change protection & append-only audit trail for user_roles
--     (prevents AAL1 role edits, self-revocation of admin, and removing the
--     last administrator).
--   * Audited admin_set_user_role RPC for controlled multi-role management.
--   * Complete seller_profiles submission check on resubmit_seller_application
--     and preventing silent edits while an application is under review.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Self-scoped helper: true only for an admin holding an AAL2 session.
-- Takes no identifier arguments so it cannot probe other users.
-- ----------------------------------------------------------------------------
create or replace function public.current_user_is_aal2_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    auth.uid() is not null
    and public.is_admin(auth.uid())
    and public.current_session_is_aal2();
$$;

revoke all on function public.current_user_is_aal2_admin() from public, anon;
grant execute on function public.current_user_is_aal2_admin() to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- RLS hardening: admin branches require AAL2; self-service stays intact
-- ----------------------------------------------------------------------------

-- profiles
drop policy if exists "Profiles: owner or admin can read" on public.profiles;
create policy "Profiles: owner or admin can read"
  on public.profiles
  for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Profiles: owner or admin can update" on public.profiles;
create policy "Profiles: owner or admin can update"
  on public.profiles
  for update
  to authenticated
  using (
    id = (select auth.uid())
    or public.current_user_is_aal2_admin()
  )
  with check (
    id = (select auth.uid())
    or public.current_user_is_aal2_admin()
  );

-- user_roles (self-read works at AAL1 so /admin/security is never blocked)
drop policy if exists "User roles: owner or admin can read" on public.user_roles;
create policy "User roles: owner or admin can read"
  on public.user_roles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "User roles: admins can insert" on public.user_roles;
create policy "User roles: admins can insert"
  on public.user_roles
  for insert
  to authenticated
  with check (public.current_user_is_aal2_admin());

drop policy if exists "User roles: admins can update" on public.user_roles;
create policy "User roles: admins can update"
  on public.user_roles
  for update
  to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

drop policy if exists "User roles: admins can delete" on public.user_roles;
create policy "User roles: admins can delete"
  on public.user_roles
  for delete
  to authenticated
  using (public.current_user_is_aal2_admin());

-- seller_profiles
drop policy if exists "Seller profiles: owner or admin can read" on public.seller_profiles;
create policy "Seller profiles: owner or admin can read"
  on public.seller_profiles
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Seller profiles: user can apply or admin can insert" on public.seller_profiles;
create policy "Seller profiles: user can apply or admin can insert"
  on public.seller_profiles
  for insert
  to authenticated
  with check (
    user_id = (select auth.uid())
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Seller profiles: owner can edit application or admin can update" on public.seller_profiles;
create policy "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select auth.uid())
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
      user_id = (select auth.uid())
      and seller_status in (
        'draft'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status,
        'changes_requested'::public.seller_status
      )
    )
    or public.current_user_is_aal2_admin()
  );

-- shops
drop policy if exists "Shops: members and admins can read" on public.shops;
create policy "Shops: members and admins can read"
  on public.shops
  for select
  to authenticated
  using (
    owner_id = (select auth.uid())
    or public.current_user_is_shop_member(id)
    or public.current_user_is_aal2_admin()
  );

drop policy if exists "Shops: admins can insert" on public.shops;
create policy "Shops: admins can insert"
  on public.shops
  for insert
  to authenticated
  with check (public.current_user_is_aal2_admin());

drop policy if exists "Shops: admins can update" on public.shops;
create policy "Shops: admins can update"
  on public.shops
  for update
  to authenticated
  using (public.current_user_is_aal2_admin())
  with check (public.current_user_is_aal2_admin());

-- shop_members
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
create policy "Shop members: owner or manager can add"
  on public.shop_members
  for insert
  to authenticated
  with check (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_aal2_admin()
  );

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
create policy "Shop members: owner or manager can remove"
  on public.shop_members
  for delete
  to authenticated
  using (
    public.current_user_can_manage_shop(shop_id)
    or public.current_user_is_aal2_admin()
  );

-- audit_logs: admin reads require AAL2
drop policy if exists "Audit logs: admins can read" on public.audit_logs;
create policy "Audit logs: admins can read"
  on public.audit_logs
  for select
  to authenticated
  using (public.current_user_is_aal2_admin());

-- review notes: admin branches require AAL2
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
create policy "Seller review notes: applicant or admin can read"
  on public.seller_review_notes
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.seller_profiles sp
      where sp.id = seller_review_notes.seller_profile_id
        and sp.user_id = (select auth.uid())
    )
    or public.current_user_is_aal2_admin()
  );

-- ----------------------------------------------------------------------------
-- Multi-role hardening: AAL2 enforcement, self-demotion guard & role auditing
-- ----------------------------------------------------------------------------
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
  v_actor uuid := auth.uid();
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
      auth.uid(),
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
      auth.uid(),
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
      auth.uid(),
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

drop trigger if exists user_roles_audit_changes on public.user_roles;
create trigger user_roles_audit_changes
  after insert or update or delete on public.user_roles
  for each row execute function public.audit_user_role_change();

revoke all on function public.audit_user_role_change() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Controlled RPC for granting or revoking roles (AAL2 + reason required)
-- ----------------------------------------------------------------------------
create or replace function public.admin_set_user_role(
  p_user_id uuid,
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
  if not public.is_admin(auth.uid()) then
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
    values (p_user_id, p_role, auth.uid())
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

revoke all on function public.admin_set_user_role(uuid, public.app_role, boolean, text) from public, anon;
grant execute on function public.admin_set_user_role(uuid, public.app_role, boolean, text)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Strengthen resubmit_seller_application so incomplete records cannot re-enter
-- ----------------------------------------------------------------------------
create or replace function public.resubmit_seller_application(p_seller_profile_id uuid)
returns public.seller_profiles
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.seller_profiles;
  v_user_id uuid;
  v_status public.seller_status;
begin
  if auth.uid() is null then
    raise exception 'Sign in to resubmit your application'
      using errcode = '42501';
  end if;

  select sp.user_id, sp.seller_status
  into v_user_id, v_status
  from public.seller_profiles sp
  where sp.id = p_seller_profile_id
  for update;

  if v_user_id is null or v_user_id <> auth.uid() then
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

revoke all on function public.resubmit_seller_application(uuid) from public, anon;
grant execute on function public.resubmit_seller_application(uuid)
  to authenticated, service_role;
