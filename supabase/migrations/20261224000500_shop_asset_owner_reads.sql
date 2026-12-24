-- Storage needs SELECT visibility for overwrite and deletion. Public downloads
-- do not grant metadata listing. Match the existing owner-folder write scope.
do $migration$
begin
  if to_regclass('storage.objects') is not null then
    create policy "Weitrade shop assets: read own folder metadata"
      on storage.objects for select to authenticated
      using (
        bucket_id = 'shop-assets'
        and (storage.foldername(name))[1] = (select public.current_app_user_id())
      );
  end if;
end
$migration$;
