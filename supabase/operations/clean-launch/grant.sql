-- Run after prepare.sql and the independently reviewed, bound approval.
-- Intentionally leaves the transaction open for explicit commit or rollback.
do $launch$
declare
  a pg_temp.launch_approval%rowtype;
  t text;
  occupied boolean;
begin
  select * into strict a from pg_temp.launch_approval;
  if public.current_app_user_id() is not null or current_user <> session_user then
    raise exception 'Use a dedicated owner connection without a user session';
  end if;
  for t in select tablename from pg_catalog.pg_tables where schemaname='public' order by 1 loop
    execute format('lock table public.%I in access exclusive mode',t);
    if t not in ('profiles','user_roles','audit_logs','subscription_plans') then
      execute format('select exists(select from public.%I)',t) into occupied;
      if occupied then raise exception 'Expected empty table %',t; end if;
    end if;
  end loop;
  if exists(select from auth.users) or exists(select from storage.objects)
     or (select count(*) from public.profiles) <> 1
     or not exists(select from public.profiles where id=a.subject and lower(btrim(email))=a.email)
     or (select count(*) from public.user_roles) <> 1
     or not exists(select from public.user_roles where user_id=a.subject and role='customer')
     or (select count(*) from public.audit_logs) <> 1
     or not exists(select from public.audit_logs where action='role.granted' and entity_id=a.subject
                   and new_state->>'role'='customer')
     or (select count(*) from pg_class where relnamespace='public'::regnamespace
         and relkind='r' and relrowsecurity) <> 24
  then raise exception 'Clean launch prerequisites failed'; end if;
  perform set_config('app.reason','First administrator after independent ownership, TOTP and recovery review',true);
  perform set_config('app.correlation_id',a.ticket::text,true);
  insert into public.user_roles(user_id,role) values(a.subject,'admin');
  if not exists(select from public.audit_logs where correlation_id=a.ticket and entity_id=a.subject
                and action='role.granted' and new_state->>'role'='admin') then
    raise exception 'Missing grant audit event';
  end if;
end
$launch$;
