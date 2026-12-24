-- Operator only. Keep this transaction open through apply.sql and validation.
begin;
set local search_path = pg_catalog, pg_temp;
set local lock_timeout = '5s';
create temporary table approved_links (
  legacy uuid primary key,
  clerk_id text not null unique check (clerk_id ~ '^user_[A-Za-z0-9]{8,64}$'),
  verified_email text not null unique check (verified_email = lower(btrim(verified_email))
    and position('@' in verified_email)>1 and verified_email <> 'user@weitrade.rw'),
  identity_verified boolean not null check (identity_verified),
  admin_mfa_verified boolean not null
) on commit drop;
