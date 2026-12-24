-- ============================================================================
-- Weitrade admin security hardening & richer audit trail
-- Applies AFTER 20261219000800_phase2_application_workflow.sql
--
-- Adds:
--   * Append-only audit context: correlation ID, reason, previous/new state.
--     Existing metadata keeps from/to status for compatibility. Secrets, OTPs
--     and tokens are never recorded by these functions.
--   * AAL2 (multi-factor) requirement for every administrator moderation RPC.
--     The helper is internal (not executable by API roles) and reads the
--     verified JWT claims set by Supabase for the request.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Audit trail enrichment
-- ----------------------------------------------------------------------------
alter table public.audit_logs
  add column correlation_id uuid not null default gen_random_uuid(),
  add column reason text,
  add column previous_state jsonb,
  add column new_state jsonb;

alter table public.audit_logs
  add constraint audit_logs_reason_length
    check (reason is null or char_length(reason) <= 500),
  add constraint audit_logs_previous_state_object
    check (previous_state is null or jsonb_typeof(previous_state) = 'object'),
  add constraint audit_logs_new_state_object
    check (new_state is null or jsonb_typeof(new_state) = 'object');

create index audit_logs_correlation_id_idx on public.audit_logs (correlation_id);

-- ----------------------------------------------------------------------------
-- AAL2 claim helper (internal)
-- ----------------------------------------------------------------------------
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

revoke all on function public.current_session_is_aal2() from public, anon, authenticated;
grant execute on function public.current_session_is_aal2() to service_role;

-- ----------------------------------------------------------------------------
-- Audit triggers with reason / state / correlation context
-- ----------------------------------------------------------------------------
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
      auth.uid(),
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
      auth.uid(),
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

revoke all on function public.audit_shop_status_change() from public, anon, authenticated;
revoke all on function public.audit_seller_status_change() from public, anon, authenticated;

-- ----------------------------------------------------------------------------
-- Shop moderation RPCs: require administrator + AAL2
-- ----------------------------------------------------------------------------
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
  if not public.is_admin(auth.uid()) then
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
  values (p_shop_id, p_status, v_note, auth.uid());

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
  if not public.is_admin(auth.uid()) then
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
      reviewed_by = auth.uid()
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
  if not public.is_admin(auth.uid()) then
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
      reviewed_by = auth.uid()
  where id = p_seller_profile_id
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  insert into public.seller_review_notes (seller_profile_id, status, note, created_by)
  values (p_seller_profile_id, p_status, v_note, auth.uid());

  perform set_config('app.reason', '', true);

  return v_profile;
end;
$$;

-- Privileges: keep the two-argument and three-argument overloads callable only
-- by authenticated administrators (checked inside) and service_role.
revoke all on function public.admin_set_shop_status(uuid, public.shop_status) from public, anon;
revoke all on function public.admin_set_shop_status(uuid, public.shop_status, text) from public, anon;
revoke all on function public.admin_set_seller_status(uuid, public.seller_status) from public, anon;
revoke all on function public.admin_set_seller_status(uuid, public.seller_status, text) from public, anon;

grant execute on function public.admin_set_shop_status(uuid, public.shop_status) to authenticated, service_role;
grant execute on function public.admin_set_shop_status(uuid, public.shop_status, text) to authenticated, service_role;
grant execute on function public.admin_set_seller_status(uuid, public.seller_status) to authenticated, service_role;
grant execute on function public.admin_set_seller_status(uuid, public.seller_status, text) to authenticated, service_role;
