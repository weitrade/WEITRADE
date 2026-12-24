-- ============================================================================
-- Weitrade PHASE 2 seller onboarding & shop management
-- Applies AFTER 20261219000300_phase1_1_self_scoped_helpers.sql
--
-- Adds:
--   * Complete seller application fields on seller_profiles (business fields
--     only; seller_status remains protected by column grants).
--   * Storefront customization/moderation fields on shops.
--   * shop_review_notes: append-only moderation decisions (admin writes via
--     SECURITY DEFINER RPC, shop members + admins can read).
--   * Overloaded admin_set_shop_status(shop, status, note) with required
--     reasons for rejection / changes requested.
--   * Updated submit_shop_for_review that accepts resubmission after rejection
--     and records submitted_at.
--   * shop_slug_available(): safe boolean availability check used server-side
--     before saving. The unique constraint remains the final authority.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- seller_profiles: onboarding details
-- ----------------------------------------------------------------------------
alter table public.seller_profiles
  add column owner_full_name text,
  add column business_category text,
  add column business_description text,
  add column district text,
  add column city text,
  add column country text not null default 'RW',
  add column latitude double precision,
  add column longitude double precision,
  add column website_url text;

alter table public.seller_profiles
  add constraint seller_profiles_owner_full_name_length
    check (owner_full_name is null or char_length(btrim(owner_full_name)) between 2 and 120),
  add constraint seller_profiles_business_category_format
    check (
      business_category is null
      or (
        char_length(business_category) between 2 and 40
        and business_category ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      )
    ),
  add constraint seller_profiles_business_description_length
    check (business_description is null or char_length(business_description) <= 1200),
  add constraint seller_profiles_district_length
    check (district is null or char_length(btrim(district)) between 2 and 80),
  add constraint seller_profiles_city_length
    check (city is null or char_length(btrim(city)) between 2 and 80),
  add constraint seller_profiles_country_format
    check (country ~ '^[A-Z]{2}$'),
  add constraint seller_profiles_latitude_range
    check (latitude is null or latitude between -90 and 90),
  add constraint seller_profiles_longitude_range
    check (longitude is null or longitude between -180 and 180),
  add constraint seller_profiles_coordinates_pair
    check ((latitude is null) = (longitude is null)),
  add constraint seller_profiles_website_url_https
    check (website_url is null or website_url ~ '^https://');

grant insert (
  owner_full_name,
  business_category,
  business_description,
  district,
  city,
  country,
  latitude,
  longitude,
  website_url
) on table public.seller_profiles to authenticated;

grant update (
  owner_full_name,
  business_category,
  business_description,
  district,
  city,
  country,
  latitude,
  longitude,
  website_url
) on table public.seller_profiles to authenticated;

-- ----------------------------------------------------------------------------
-- shops: storefront customization and review timestamps
-- ----------------------------------------------------------------------------
alter table public.shops
  add column category text,
  add column brand_color text not null default 'forest',
  add column opening_hours text,
  add column submitted_at timestamptz,
  add column reviewed_at timestamptz;

alter table public.shops
  add constraint shops_category_format
    check (
      category is null
      or (
        char_length(category) between 2 and 40
        and category ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
      )
    ),
  add constraint shops_brand_color_allowed
    check (
      brand_color in (
        'forest', 'terracotta', 'gold', 'ocean', 'plum', 'rose', 'sage', 'ink'
      )
    ),
  add constraint shops_opening_hours_length
    check (opening_hours is null or char_length(opening_hours) <= 200);

-- Sellers may set only safe storefront fields. Status, ownership, review
-- timestamps and moderation notes are never granted for direct writes.
grant insert (category, brand_color, opening_hours) on table public.shops to authenticated;
grant update (category, brand_color, opening_hours) on table public.shops to authenticated;

-- ----------------------------------------------------------------------------
-- shop_review_notes: append-only moderation history
-- ----------------------------------------------------------------------------
create table public.shop_review_notes (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops (id) on delete cascade,
  status public.shop_status not null,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),

  constraint shop_review_notes_note_length
    check (note is null or char_length(note) between 1 and 500)
);

comment on table public.shop_review_notes is
  'Append-only moderation decisions for shops. Written only by admin_set_shop_status RPC; readable by shop members and admins.';

create index shop_review_notes_shop_idx
  on public.shop_review_notes (shop_id, created_at desc);

alter table public.shop_review_notes enable row level security;

create policy "Shop review notes: members and admins can read"
  on public.shop_review_notes
  for select
  to authenticated
  using (
    public.current_user_is_shop_member(shop_id)
    or public.current_user_is_admin()
  );

revoke all on table public.shop_review_notes from public, anon, authenticated;
grant select on table public.shop_review_notes to authenticated;
grant all on table public.shop_review_notes to service_role;

-- ----------------------------------------------------------------------------
-- Slug availability helper (boolean only; no shop data is disclosed)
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
    );
$$;

revoke all on function public.shop_slug_available(text, uuid) from public, anon, authenticated;
grant execute on function public.shop_slug_available(text, uuid) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- Seller submission: draft, changes requested or rejected -> pending_review
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- Administrator moderation with reason. Overloads the foundation two-argument
-- function so existing callers/tests remain valid; the application uses this
-- three-argument version.
-- ----------------------------------------------------------------------------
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
  values (p_shop_id, p_status, v_note, auth.uid());

  return v_shop;
end;
$$;

revoke all on function public.admin_set_shop_status(uuid, public.shop_status, text)
  from public, anon, authenticated;
grant execute on function public.admin_set_shop_status(uuid, public.shop_status, text)
  to authenticated, service_role;

-- Revoke internal/trigger helper execute privilege drift (defense in depth).
revoke all on function public.submit_shop_for_review(uuid) from public, anon;
revoke all on function public.admin_set_shop_status(uuid, public.shop_status, text) from public, anon;

-- ============================================================================
-- Seller application moderation: reasons, history and resubmission
-- ============================================================================

-- Self-scoped ownership helper for the seller_review_notes RLS policy.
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
      and sp.user_id = auth.uid()
  );
$$;

revoke all on function public.current_user_owns_seller_profile(uuid) from public, anon;
grant execute on function public.current_user_owns_seller_profile(uuid)
  to authenticated, service_role;

-- Append-only moderation decisions for seller applications. Note: a rejected
-- seller can fix their details and resubmit, so reasons must be visible to the
-- applicant without exposing them to anyone else.
create table public.seller_review_notes (
  id uuid primary key default gen_random_uuid(),
  seller_profile_id uuid not null references public.seller_profiles (id) on delete cascade,
  status public.seller_status not null,
  note text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),

  constraint seller_review_notes_note_length
    check (note is null or char_length(note) between 1 and 500)
);

comment on table public.seller_review_notes is
  'Append-only moderation decisions for seller applications. Written only by admin_set_seller_status; readable by the applicant and administrators.';

create index seller_review_notes_profile_idx
  on public.seller_review_notes (seller_profile_id, created_at desc);

alter table public.seller_review_notes enable row level security;

create policy "Seller review notes: applicant or admin can read"
  on public.seller_review_notes
  for select
  to authenticated
  using (
    public.current_user_owns_seller_profile(seller_profile_id)
    or public.current_user_is_admin()
  );

revoke all on table public.seller_review_notes from public, anon, authenticated;
grant select on table public.seller_review_notes to authenticated;
grant all on table public.seller_review_notes to service_role;

-- Let an applicant whose application was rejected edit their business details
-- before resubmitting. seller_status itself remains outside their column grants.
drop policy if exists "Seller profiles: owner can edit active application or admin can update"
  on public.seller_profiles;
create policy "Seller profiles: owner can edit application or admin can update"
  on public.seller_profiles
  for update
  to authenticated
  using (
    (
      user_id = (select auth.uid())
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
      user_id = (select auth.uid())
      and seller_status in (
        'pending'::public.seller_status,
        'approved'::public.seller_status,
        'rejected'::public.seller_status
      )
    )
    or public.current_user_is_admin()
  );

-- Applicant resubmission after a rejection: rejected -> pending.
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

revoke all on function public.resubmit_seller_application(uuid) from public, anon;
grant execute on function public.resubmit_seller_application(uuid)
  to authenticated, service_role;

-- Administrator seller decisions with a recorded reason. Overloads the Phase 1
-- two-argument function so existing callers/tests remain valid.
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
