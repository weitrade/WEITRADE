-- Weitrade remote schema audit (READ-ONLY).
-- Run in Supabase Dashboard -> SQL Editor as the project owner.
-- Do not run migrations or repairs until this audit is reviewed and approved.
--
-- Coverage map for local migrations 20261219000100..20261219001000:
--   1  migration history
--   2  tables
--   3  columns + defaults
--   4  constraints
--   5  indexes
--   6  enums + values
--   7  functions + exact signatures + SECURITY DEFINER + search_path
--   8  triggers
--   9  RLS flags + policies (public and storage)
--   10 table grants
--   11 column grants
--   12 function execute privileges (with exact signatures)
--   13 storage bucket settings and storage policies
--   14 production row counts (do not delete data)

-- 1. Migration history (optional table; report NOT_INITIALIZED when absent).
--    The history table is checked through the catalog first. When it exists,
--    rows are read through a dynamic query, so this script never fails on a
--    missing supabase_migrations schema.
with migration_history_table as (
  select to_regclass('supabase_migrations.schema_migrations') as relation
)
select
  case
    when relation is null then 'NOT_INITIALIZED'
    else 'INITIALIZED'
  end as migration_history_status,
  case
    when relation is null then null
    else query_to_xml(
      format(
        'select version, name, statements, inserted_at from %s order by version',
        relation
      ),
      true,
      true,
      ''
    )
  end as migration_history
from migration_history_table;

-- 2. Tables in the public schema (expected: 6 foundation + 2 review-note tables).
select table_name
from information_schema.tables
where table_schema = 'public' and table_type = 'BASE TABLE'
order by table_name;

-- 3. Column inventory for the application tables (includes defaults).
select table_name, column_name, data_type, udt_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'profiles', 'user_roles', 'seller_profiles', 'shops', 'shop_members',
    'audit_logs', 'shop_review_notes', 'seller_review_notes'
  )
order by table_name, ordinal_position;

-- 4. Constraints (primary keys, uniques, foreign keys, checks) for comparison
--    against migrations 001, 004, 008 and 009.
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

-- 5. Indexes on application tables (includes 004, 008 and 009 indexes).
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in (
    'profiles', 'user_roles', 'seller_profiles', 'shops', 'shop_members',
    'audit_logs', 'shop_review_notes', 'seller_review_notes'
  )
order by tablename, indexname;

-- 6. Enum values (seller_status must include draft + changes_requested after
--    migrations 006 and 007; shop_status must include draft/changes_requested
--    from migration 001).
select t.typname as enum_name, e.enumlabel as value, e.enumsortorder as sort_order
from pg_type t
join pg_enum e on e.enumtypid = t.oid
join pg_namespace n on n.oid = t.typnamespace
where n.nspname = 'public'
order by t.typname, e.enumsortorder;

-- 7. Functions and exact signatures, SECURITY DEFINER and function config
--    (search_path = '' is expected on SECURITY DEFINER functions).
select n.nspname as schema_name,
       p.proname,
       pg_get_function_identity_arguments(p.oid) as arguments,
       pg_get_function_result(p.oid) as returns,
       p.prosecdef as security_definer,
       p.proconfig as function_config,
       p.provolatile as volatility
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname in ('public', 'storage')
order by n.nspname, p.proname, arguments;

-- 8. Triggers on application tables and auth.users.
select event_object_schema as schema_name,
       event_object_table as table_name,
       trigger_name,
       action_timing,
       event_manipulation,
       action_statement
from information_schema.triggers
where trigger_schema in ('public', 'auth', 'storage')
order by schema_name, table_name, trigger_name, event_manipulation;

-- 9. RLS flags and policies (public + storage).
select c.relname as table_name, c.relrowsecurity as rls_enabled, c.relforcerowsecurity as rls_forced
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname in ('public', 'storage') and c.relkind = 'r'
order by n.nspname, c.relname;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname in ('public', 'storage')
order by schemaname, tablename, policyname;

-- 10. Table grants for API roles.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
order by table_name, grantee, privilege_type;

-- 11. Column grants for API roles (verify protected columns are not writable).
select table_name, column_name, grantee, privilege_type
from information_schema.column_privileges
where table_schema = 'public'
  and grantee in ('anon', 'authenticated', 'service_role', 'PUBLIC')
order by table_name, column_name, grantee, privilege_type;

-- 12. Function execute privileges with exact signatures (includes PUBLIC).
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
  and (r.grantee = 0 or ro.rolname in ('anon', 'authenticated', 'service_role'))
order by n.nspname, p.proname, arguments, grantee, r.privilege_type;

-- 13. Storage bucket and storage policies (if storage schema exists).
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'shop-assets';

select policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;

-- 14. Approximate row counts for production-data protection decisions.
--     Review-note tables may not exist before migration 004; this audit only
--     counts foundation tables so it runs before and after migration.
select 'profiles' as table_name, count(*) as rows from public.profiles
union all select 'user_roles', count(*) from public.user_roles
union all select 'seller_profiles', count(*) from public.seller_profiles
union all select 'shops', count(*) from public.shops
union all select 'shop_members', count(*) from public.shop_members
union all select 'audit_logs', count(*) from public.audit_logs;
