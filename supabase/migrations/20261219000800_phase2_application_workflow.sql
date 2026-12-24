-- ============================================================================
-- Weitrade PHASE 2+ seller application workflow
-- Applies AFTER 20261219000700_add_draft_seller_status.sql
--
-- Adds:
--   * Complete five-step application fields (personal, business, Rwanda
--     location, shop info, storefront preferences).
--   * Draft default so incomplete applications never enter the review queue.
--   * Slugs reserved across both shops and seller applications.
--   * submit_seller_application RPC (owner only, draft/changes/rejected ->
--     pending) with completeness checks.
--   * changes_requested support on seller moderation and resubmission.
--   * Applicant media uploads to the uploader's own folder in shop-assets.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- seller_profiles: workflow fields and safer default
-- ----------------------------------------------------------------------------
alter table public.seller_profiles
  alter column seller_status set default 'draft'::public.seller_status;

alter table public.seller_profiles
  add column profile_image_url text,
  add column business_type text,
  add column registration_info text,
  add column operating_status text,
  add column province text,
  add column sector text,
  add column address_description text,
  add column shop_name text,
  add column shop_slug text,
  add column shop_description text,
  add column shop_logo_url text,
  add column shop_cover_url text,
  add column shop_brand_color text not null default 'forest',
  add column shop_contact_email text,
  add column shop_contact_phone text,
  add column shop_opening_hours text,
  add column terms_accepted_at timestamptz,
  add column submitted_at timestamptz,
  add column current_step smallint not null default 1;

alter table public.seller_profiles
  add constraint seller_profiles_profile_image_url_https
    check (profile_image_url is null or profile_image_url ~ '^https://'),
  add constraint seller_profiles_business_type_allowed
    check (
      business_type is null
      or business_type in (
        'sole_proprietor', 'partnership', 'limited_company', 'cooperative', 'informal'
      )
    ),
  add constraint seller_profiles_registration_info_length
    check (registration_info is null or char_length(registration_info) <= 160),
  add constraint seller_profiles_operating_status_allowed
    check (
      operating_status is null
      or operating_status in ('starting', 'operating', 'seasonal')
    ),
  add constraint seller_profiles_province_length
    check (province is null or char_length(btrim(province)) between 2 and 80),
  add constraint seller_profiles_sector_length
    check (sector is null or char_length(btrim(sector)) between 2 and 80),
  add constraint seller_profiles_address_description_length
    check (address_description is null or char_length(address_description) <= 300),
  add constraint seller_profiles_shop_name_length
    check (shop_name is null or char_length(btrim(shop_name)) between 2 and 80),
  add constraint seller_profiles_shop_slug_format
    check (
      shop_slug is null
      or (
        char_length(shop_slug) between 3 and 48
        and shop_slug = lower(shop_slug)
        and shop_slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      )
    ),
  add constraint seller_profiles_shop_description_length
    check (shop_description is null or char_length(shop_description) <= 2000),
  add constraint seller_profiles_shop_logo_url_https
    check (shop_logo_url is null or shop_logo_url ~ '^https://'),
  add constraint seller_profiles_shop_cover_url_https
    check (shop_cover_url is null or shop_cover_url ~ '^https://'),
  add constraint seller_profiles_shop_brand_color_allowed
    check (
      shop_brand_color in (
        'forest', 'terracotta', 'gold', 'ocean', 'plum', 'rose', 'sage', 'ink'
      )
    ),
  add constraint seller_profiles_shop_contact_email_format
    check (
      shop_contact_email is null
      or shop_contact_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
    ),
  add constraint seller_profiles_shop_contact_phone_length
    check (
      shop_contact_phone is null
      or char_length(btrim(shop_contact_phone)) between 7 and 24
    ),
  add constraint seller_profiles_shop_opening_hours_length
    check (shop_opening_hours is null or char_length(shop_opening_hours) <= 200),
  add constraint seller_profiles_current_step_range
    check (current_step between 1 and 5);

-- A proposed shop slug is reserved for its applicant across the marketplace.
create unique index seller_profiles_shop_slug_key
  on public.seller_profiles (shop_slug)
  where shop_slug is not null;

-- ----------------------------------------------------------------------------
-- Column grants (never status, review fields, ownership or timestamps)
-- ----------------------------------------------------------------------------
grant insert (
  profile_image_url,
  business_type,
  registration_info,
  operating_status,
  province,
  sector,
  address_description,
  shop_name,
  shop_slug,
  shop_description,
  shop_logo_url,
  shop_cover_url,
  shop_brand_color,
  shop_contact_email,
  shop_contact_phone,
  shop_opening_hours,
  terms_accepted_at,
  current_step
) on table public.seller_profiles to authenticated;

grant update (
  profile_image_url,
  business_type,
  registration_info,
  operating_status,
  province,
  sector,
  address_description,
  shop_name,
  shop_slug,
  shop_description,
  shop_logo_url,
  shop_cover_url,
  shop_brand_color,
  shop_contact_email,
  shop_contact_phone,
  shop_opening_hours,
  terms_accepted_at,
  current_step
) on table public.seller_profiles to authenticated;

-- ----------------------------------------------------------------------------
-- RLS: owners may edit drafts, pending, approved, rejected and changes requested
-- ----------------------------------------------------------------------------
drop policy if exists "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles;
create policy "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select auth.uid())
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
      user_id = (select auth.uid())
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

-- ----------------------------------------------------------------------------
-- Slug availability: also reserve slugs proposed in seller applications.
-- Excluding a shop also excludes that owner's own application slug.
-- ----------------------------------------------------------------------------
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

revoke all on function public.shop_slug_available(text, uuid) from public, anon, authenticated;
grant execute on function public.shop_slug_available(text, uuid)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Applicant submission: draft / changes_requested / rejected -> pending
-- ----------------------------------------------------------------------------
create or replace function public.submit_seller_application(p_seller_profile_id uuid)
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
    raise exception 'Sign in to submit your application'
      using errcode = '42501';
  end if;

  select sp.user_id, sp.seller_status
  into v_user_id, v_status
  from public.seller_profiles sp
  where sp.id = p_seller_profile_id
  for update;

  if v_user_id is null or v_user_id <> auth.uid() then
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

revoke all on function public.submit_seller_application(uuid) from public, anon;
grant execute on function public.submit_seller_application(uuid)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Resubmission after changes requested or rejection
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
  returning * into v_profile;

  return v_profile;
end;
$$;

revoke all on function public.resubmit_seller_application(uuid) from public, anon;
grant execute on function public.resubmit_seller_application(uuid)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Administrator seller moderation: also supports requesting changes
-- ----------------------------------------------------------------------------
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
      reviewed_by = auth.uid()
  where id = p_seller_profile_id
  returning * into v_profile;

  if v_profile.id is null then
    raise exception 'Seller profile not found'
      using errcode = 'P0002';
  end if;

  insert into public.seller_review_notes (seller_profile_id, status, note, created_by)
  values (p_seller_profile_id, p_status, v_note, auth.uid());

  return v_profile;
end;
$$;

revoke all on function public.admin_set_seller_status(uuid, public.seller_status, text)
  from public, anon;
grant execute on function public.admin_set_seller_status(uuid, public.seller_status, text)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Storage: any authenticated applicant can upload to their own folder so
-- profile, logo and cover images work before seller approval.
-- Guarded so plain PostgreSQL/PGlite test environments without storage skip it.
-- ----------------------------------------------------------------------------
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
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )
    $ddl$;

    execute $ddl$
      create policy "Weitrade shop assets: authenticated users update own folder"
        on storage.objects
        for update
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )
        with check (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )
    $ddl$;

    execute $ddl$
      create policy "Weitrade shop assets: authenticated users delete own folder"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select auth.uid())::text
        )
    $ddl$;
  end if;
end
$migration$;
