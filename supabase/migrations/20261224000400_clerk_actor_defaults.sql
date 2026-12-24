-- The text conversion retained UUID-producing defaults. PostgreSQL evaluates
-- defaults before BEFORE INSERT triggers, so even a valid Clerk subject failed.
alter table public.user_roles alter column granted_by set default public.current_app_user_id();
alter table public.products alter column created_by set default public.current_app_user_id();
alter table public.product_images alter column uploaded_by set default public.current_app_user_id();
