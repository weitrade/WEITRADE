-- Weitrade post-migration verification (READ-ONLY).
-- Run after approved migrations 004-010 are applied and before declaring the
-- remote database reconciled. Compare every result with the expected list in
-- docs/migration-reconciliation.md.

-- 1. Required tables and RLS (expect all 8 application tables, rls_enabled true).
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relname in (
    'profiles', 'user_roles', 'seller_profiles', 'shops', 'shop_members',
    'audit_logs', 'shop_review_notes', 'seller_review_notes'
  )
order by c.relname;

-- 2. Required Phase 2 columns with type, nullability and defaults.
select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'shops' and column_name in (
      'category', 'brand_color', 'opening_hours', 'submitted_at', 'reviewed_at'
    ))
    or (table_name = 'seller_profiles' and column_name in (
      'owner_full_name', 'business_category', 'business_description', 'district',
      'city', 'country', 'latitude', 'longitude', 'website_url',
      'profile_image_url', 'business_type', 'registration_info', 'operating_status',
      'province', 'sector', 'address_description', 'shop_name', 'shop_slug',
      'shop_description', 'shop_logo_url', 'shop_cover_url', 'shop_brand_color',
      'shop_contact_email', 'shop_contact_phone', 'shop_opening_hours',
      'terms_accepted_at', 'submitted_at', 'current_step', 'seller_status'
    ))
    or (table_name = 'audit_logs' and column_name in (
      'correlation_id', 'reason', 'previous_state', 'new_state'
    ))
    or (table_name in ('shop_review_notes', 'seller_review_notes'))
  )
order by table_name, ordinal_position;

-- 3. Column defaults changed or added by migrations 004, 008 and 009.
select table_name, column_name, column_default
from information_schema.columns
where table_schema = 'public'
  and (
    (table_name = 'seller_profiles' and column_name in (
      'seller_status', 'shop_brand_color', 'current_step'
    ))
    or (table_name = 'shops' and column_name = 'brand_color')
    or (table_name = 'audit_logs' and column_name = 'correlation_id')
  )
order by table_name, column_name;

-- 4. Required constraints from migrations 001, 004, 008 and 009.
select cl.relname as table_name,
       c.conname as constraint_name,
       c.contype as constraint_type,
       pg_get_constraintdef(c.oid) as definition
from pg_constraint c
join pg_namespace n on n.oid = c.connamespace
join pg_class cl on cl.oid = c.conrelid
where n.nspname = 'public'
  and cl.relname in (
    'profiles', 'user_roles', 'seller_profiles', 'shops', 'shop_members',
    'audit_logs', 'shop_review_notes', 'seller_review_notes'
  )
order by table_name, constraint_name;

-- 5. Required indexes (shop_slug unique partial index, review note indexes,
--    audit correlation index, foundation lookup indexes).
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'profiles', 'user_roles', 'seller_profiles', 'shops', 'shop_members',
    'audit_logs', 'shop_review_notes', 'seller_review_notes'
  )
order by tablename, indexname;

-- 6. Enum values (seller_status must include draft + changes_requested).
select t.typname as enum_name, array_agg(e.enumlabel order by e.enumsortorder) as values
from pg_type t
join pg_enum e on e.enumtypid = t.oid
join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public' and t.typname in ('seller_status', 'shop_status')
group by t.typname
order by t.typname;

-- 7. All public functions with exact signatures, SECURITY DEFINER and config.
--    SECURITY DEFINER functions must show search_path='' (or search_path="").
select p.proname,
       pg_get_function_identity_arguments(p.oid) as arguments,
       pg_get_function_result(p.oid) as returns,
       p.prosecdef as security_definer,
       p.proconfig as function_config
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'set_updated_at', 'handle_new_user', 'handle_user_email_updated',
    'add_shop_owner_member', 'guard_shop_owner_membership',
    'audit_shop_status_change', 'sync_seller_role', 'audit_seller_status_change',
    'is_admin', 'has_role', 'is_shop_member', 'can_manage_shop',
    'guard_user_role_changes', 'submit_shop_for_review',
    'admin_set_shop_status', 'admin_set_seller_status',
    'current_user_is_admin', 'current_user_has_role',
    'current_user_is_shop_member', 'current_user_can_manage_shop',
    'shop_slug_available', 'current_user_owns_seller_profile',
    'submit_seller_application', 'resubmit_seller_application',
    'current_session_is_aal2', 'current_user_is_aal2_admin',
    'audit_user_role_change', 'admin_set_user_role'
  )
order by p.proname, arguments;

-- 8. All triggers on application tables and auth.users.
select event_object_schema as schema_name,
       event_object_table as table_name,
       trigger_name,
       action_timing,
       event_manipulation,
       action_statement
from information_schema.triggers
where trigger_schema in ('public', 'auth', 'storage')
order by schema_name, table_name, trigger_name, event_manipulation;

-- 9. Policy inventory (public + storage) with predicates for review.
select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
  and (tablename in (
    'profiles', 'user_roles', 'seller_profiles', 'shops', 'shop_members',
    'audit_logs', 'shop_review_notes', 'seller_review_notes', 'objects'
  ))
order by schemaname, tablename, policyname;

-- 10. Table grants for API roles.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
order by table_name, grantee, privilege_type;

-- 11. Column grants for writable tables (authenticated only).
select table_name, column_name, privilege_type
from information_schema.column_privileges
where table_schema = 'public'
  and grantee = 'authenticated'
  and table_name in (
    'profiles', 'user_roles', 'seller_profiles', 'shops', 'shop_members',
    'audit_logs', 'shop_review_notes', 'seller_review_notes'
  )
order by table_name, column_name, privilege_type;

-- 12. Protected columns must NOT be directly writable by authenticated.
--     Expect zero rows.
select table_name, column_name, privilege_type
from information_schema.column_privileges
where table_schema = 'public'
  and grantee = 'authenticated'
  and privilege_type in ('INSERT', 'UPDATE')
  and (
    (table_name = 'shops' and column_name in ('status', 'owner_id', 'submitted_at', 'reviewed_at'))
    or (table_name = 'seller_profiles' and column_name in (
      'seller_status', 'reviewed_at', 'reviewed_by', 'submitted_at'
    ))
  )
order by table_name, column_name, privilege_type;

-- 13. Function execute privileges with exact signatures (includes PUBLIC).
--     Internal trigger/helper functions must not grant anon/authenticated.
select n.nspname as schema_name,
       p.proname,
       pg_get_function_identity_arguments(p.oid) as arguments,
       coalesce(ro.rolname, 'PUBLIC') as grantee,
       r.privilege_type
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
cross join lateral aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) r
left join pg_roles ro on ro.oid = r.grantee
where n.nspname = 'public'
  and p.proname in (
    'set_updated_at', 'handle_new_user', 'handle_user_email_updated',
    'add_shop_owner_member', 'guard_shop_owner_membership',
    'audit_shop_status_change', 'sync_seller_role', 'audit_seller_status_change',
    'is_admin', 'has_role', 'is_shop_member', 'can_manage_shop',
    'guard_user_role_changes', 'submit_shop_for_review',
    'admin_set_shop_status', 'admin_set_seller_status',
    'current_user_is_admin', 'current_user_has_role',
    'current_user_is_shop_member', 'current_user_can_manage_shop',
    'shop_slug_available', 'current_user_owns_seller_profile',
    'submit_seller_application', 'resubmit_seller_application',
    'current_session_is_aal2', 'current_user_is_aal2_admin',
    'audit_user_role_change', 'admin_set_user_role'
  )
  and (r.grantee = 0 or ro.rolname in ('anon', 'authenticated', 'service_role'))
order by p.proname, arguments, grantee, r.privilege_type;

-- 14. Storage bucket and policies for shop-assets (latest migration 008 state).
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'shop-assets';

select policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and policyname like 'Weitrade shop assets:%'
order by policyname;

-- 15. Final migration history check (expect 001-010 recorded in order).
select version, name, inserted_at
from supabase_migrations.schema_migrations
order by version;
