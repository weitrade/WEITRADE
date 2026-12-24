-- ============================================================================
-- Weitrade seller application workflow: draft status
-- Applies AFTER 20261219000600_add_changes_requested_status.sql
--
-- Adds a dedicated "draft" seller application state so an applicant can save
-- progress and resume later without entering the review queue. Kept in its own
-- migration so PostgreSQL commits the enum value before later migrations
-- reference it.
-- ============================================================================

alter type public.seller_status add value if not exists 'draft';
