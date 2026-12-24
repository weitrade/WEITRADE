-- ============================================================================
-- Weitrade PHASE 2 shop media storage
-- Applies AFTER 20261219000400_phase2_seller_shop_fields.sql
--
-- Creates a public-read "shop-assets" bucket for seller logos and cover images.
-- Writes are restricted by storage RLS to the uploader's own folder
-- (<auth.uid()>/...) and only for sellers (or administrators).
--
-- The Supabase storage schema does not exist in plain PostgreSQL / PGlite
-- test environments, so this migration is a guarded no-op there.
-- ============================================================================

do $migration$
begin
  if to_regclass('storage.buckets') is not null
     and to_regclass('storage.objects') is not null then
    execute $ddl$
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values (
        'shop-assets',
        'shop-assets',
        true,
        2621440,
        array['image/png', 'image/jpeg', 'image/webp']
      )
      on conflict (id) do update
        set public = excluded.public,
            file_size_limit = excluded.file_size_limit,
            allowed_mime_types = excluded.allowed_mime_types
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can upload" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade shop assets: sellers can upload"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select auth.uid())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can replace own uploads" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade shop assets: sellers can replace own uploads"
        on storage.objects
        for update
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select auth.uid())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
        with check (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select auth.uid())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade shop assets: sellers can delete own uploads" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade shop assets: sellers can delete own uploads"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'shop-assets'
          and (storage.foldername(name))[1] = (select auth.uid())::text
          and (
            public.current_user_has_role('seller'::public.app_role)
            or public.current_user_is_admin()
          )
        )
    $ddl$;
  end if;
end
$migration$;
