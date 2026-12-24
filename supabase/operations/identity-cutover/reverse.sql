-- Post-commit reversal only while writes remain frozen. Caller must explicitly commit.
begin;
set local search_path = pg_catalog, pg_temp;
set local lock_timeout = '5s';
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname='public' order by 1 loop
    execute format('lock table public.%I in access exclusive mode',t);
  end loop;
  if (select mapped from weitrade_cutover.state) is distinct from weitrade_cutover.digest_rows()
     or exists(select from storage.objects where bucket_id in ('shop-assets','product-assets'))
    then raise exception 'Rollback refused after data drift'; end if;
  alter table public.profiles drop constraint cutover_clerk_only;
  drop index public.cutover_profile_email;
  perform weitrade_cutover.rekey(true);
  if (select prior from weitrade_cutover.state) is distinct from weitrade_cutover.digest_rows()
    then raise exception 'Original data mismatch'; end if;
end $$;
drop function weitrade_cutover.rekey(boolean), weitrade_cutover.digest_rows();
drop table weitrade_cutover.links, weitrade_cutover.state;
drop schema weitrade_cutover;
