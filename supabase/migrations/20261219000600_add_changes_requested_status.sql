-- ============================================================================
-- Weitrade seller application workflow: changes_requested status
-- Applies AFTER 20261219000500_phase2_shop_media_storage.sql
--
-- Adds a dedicated "changes_requested" seller application state so reviewers
-- can ask for corrections without a full rejection. Kept in its own migration
-- so PostgreSQL commits the enum value before later migrations reference it.
-- ============================================================================

alter type public.seller_status add value if not exists 'changes_requested';
