-- ----------------------------------------------------------------------------
-- Lock down broad default privileges on public tables.
--
-- Supabase grants ALL table privileges in the public schema to anon and
-- authenticated by default. That includes TRUNCATE and TRIGGER. PostgreSQL
-- does not apply row level security to TRUNCATE, and clients never need to
-- create triggers or foreign key references. Explicit column and row grants
-- from earlier migrations stay unchanged.
--
-- Trigger and event-trigger functions are invoked by the trigger mechanism.
-- Clients never call them directly, so revoke EXECUTE from API roles.
-- ----------------------------------------------------------------------------

revoke truncate, trigger, references on all tables in schema public from anon, authenticated;

revoke all on function public.notify_on_new_order() from public, anon, authenticated;
revoke all on function public.notify_on_order_status_change() from public, anon, authenticated;
revoke all on function public.notify_on_new_message() from public, anon, authenticated;

-- Production has a platform-managed ensure_rls event trigger function.
-- It is absent in plain PostgreSQL, so revoke only when it exists.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    execute 'revoke all on function public.rls_auto_enable() from public, anon, authenticated';
  end if;
end $$;

-- Stop future tables created by the migration role from inheriting the broad
-- Supabase defaults.
alter default privileges in schema public
  revoke truncate, trigger, references on tables from anon, authenticated;
