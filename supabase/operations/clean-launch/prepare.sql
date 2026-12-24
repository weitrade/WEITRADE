-- Dedicated owner connection only. Never install as an RPC or automatic migration.
begin;
set local search_path = pg_catalog, pg_temp;
set local lock_timeout = '5s';
set local idle_in_transaction_session_timeout = '2min';
create temporary table launch_approval (
  singleton boolean primary key default true check (singleton),
  subject text not null check (subject ~ '^user_[A-Za-z0-9]{8,64}$'),
  email text not null check (
    email = lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    and email !~ '@([^@]+[.])?(example[.](com|net|org)|example|invalid|localhost|test|local)$'
    and email not like '%+clerk_test@%' and email <> 'user@weitrade.rw'
  ),
  ticket uuid not null,
  ownership_verified boolean not null check (ownership_verified),
  totp_verified boolean not null check (totp_verified),
  recovery_tested boolean not null check (recovery_tested)
) on commit drop;
