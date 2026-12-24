-- ============================================================================
-- Weitrade PHASE 3A private product-assets Storage bucket and policies
-- Applies AFTER 20261221000100_phase3_product_catalogue.sql
--
-- Creates a PRIVATE bucket named "product-assets" for product images.
-- Existing shop-assets bucket and policies are untouched.
--
-- Object path: <uploader_user_id>/<shop_id>/<product_id>/<image_id>.<ext>
-- Allowed types: PNG, JPEG, WebP. Max size: 2.5 MiB (2,621,440 bytes).
--
-- Signed URL model:
--   * Supabase Storage checks storage.objects SELECT policies when
--     createSignedUrl/createSignedUrls is called.
--   * Public visitors (anon role) can sign only objects whose product is
--     published and whose shop is approved or active.
--   * Shop members and AAL2 administrators can sign the images of their own
--     shop products. Staff can view images but cannot upload or delete them.
--   * Owners/managers can upload into their own user folder and delete images
--     for non-suspended products in shops they manage. Objects are immutable:
--     there is no UPDATE policy and the app always uses upsert: false.
--   * Signed URLs are short-lived, generated on demand and never stored.
--
-- Guarded so plain PostgreSQL/PGlite environments without the storage schema
-- skip this migration.
-- ============================================================================

do $migration$
begin
  if to_regclass('storage.buckets') is not null
     and to_regclass('storage.objects') is not null then
    -- Operation-aware policy helpers are required to stop public visitors
    -- from listing objects while still allowing signed URL creation.
    if to_regprocedure('storage.allow_any_operation(text[])') is null then
      raise exception 'Phase 3 storage migration requires Supabase Storage with storage.allow_any_operation(text[])';
    end if;

    execute $ddl$
      insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
      values (
        'product-assets',
        'product-assets',
        false,
        2621440,
        array['image/png', 'image/jpeg', 'image/webp']
      )
      on conflict (id) do update
        set public = false,
            file_size_limit = excluded.file_size_limit,
            allowed_mime_types = excluded.allowed_mime_types
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: public can sign published images" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: public can sign published images"
        on storage.objects
        for select
        to anon, authenticated
        using (
          bucket_id = 'product-assets'
          and storage.allow_any_operation(array['storage.object.sign', 'storage.object.sign_many'])
          and public.product_asset_is_public(name)
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: members and admins can sign or delete own images" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: members and admins can sign or delete own images"
        on storage.objects
        for select
        to authenticated
        using (
          bucket_id = 'product-assets'
          and (
            (
              storage.allow_any_operation(array['storage.object.sign', 'storage.object.sign_many'])
              and public.current_user_can_view_product_asset(name)
            )
            or (
              storage.allow_any_operation(array['storage.object.delete_many'])
              and public.current_user_can_delete_product_asset(name)
            )
          )
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: approved seller managers can upload" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: approved seller managers can upload"
        on storage.objects
        for insert
        to authenticated
        with check (
          bucket_id = 'product-assets'
          and public.current_user_can_upload_product_asset(name)
        )
    $ddl$;

    execute $ddl$drop policy if exists "Weitrade product assets: approved seller managers can delete" on storage.objects$ddl$;
    execute $ddl$
      create policy "Weitrade product assets: approved seller managers can delete"
        on storage.objects
        for delete
        to authenticated
        using (
          bucket_id = 'product-assets'
          and public.current_user_can_delete_product_asset(name)
        )
    $ddl$;

    -- Intentionally no UPDATE policy: product image objects are immutable.
    -- The application uses unique object names and uploads with upsert: false.
  end if;
end
$migration$;
