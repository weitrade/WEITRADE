/**
 * One-off generator for the Clerk identity migration.
 *
 * Reads the existing migrations (which target Supabase Auth UUID users), rewrites
 * user identifiers to Clerk text IDs, and emits a single catch-up migration that
 * transforms an applied database and can also be replayed on a fresh PGlite
 * database in verify-database.mjs.
 *
 * Usage: node scripts/build-clerk-migration.mjs
 */
import { readFile, readdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(root, "supabase", "migrations");
const outFile = path.join(migrationsDir, "20261224000100_clerk_auth_identity.sql");

function transform(sql) {
  let out = sql;

  // 1. User-owned columns: uuid + FK to auth.users -> text, no FK.
  out = out.replace(
    /^(\s+\w+) uuid([^\n]*?) references auth\.users \(id\)(?: on delete (?:cascade|restrict|set null))?([^\n]*)$/gm,
    (_line, col, mid, tail) => `${col} text${mid}${tail}`,
  );

  // 2. auth.uid() -> Clerk-aware text user id helper.
  out = out.split("auth.uid()").join("public.current_app_user_id()");

  // 3. User-id RPC parameters and helper signatures.
  out = out.replace(/\bp_user_id uuid\b/g, "p_user_id text");
  out = out.replace(/public\.is_admin\(uuid\)/g, "public.is_admin(text)");
  out = out.replace(
    /public\.has_role\(uuid, public\.app_role\)/g,
    "public.has_role(text, public.app_role)",
  );
  out = out.replace(
    /public\.is_shop_member\(uuid, uuid\)/g,
    "public.is_shop_member(uuid, text)",
  );
  out = out.replace(
    /public\.can_manage_shop\(uuid, uuid\)/g,
    "public.can_manage_shop(uuid, text)",
  );
  out = out.replace(
    /public\.admin_set_user_role\(uuid, public\.app_role, boolean, text\)/g,
    "public.admin_set_user_role(text, public.app_role, boolean, text)",
  );

  // 4. Local variables that hold auth user ids.
  out = out.replace(
    /^(\s+v_(?:actor|user_id|customer|owner|recipient|shop_owner)) uuid\b/gm,
    "$1 text",
  );

  // 5. Product asset paths: uploader folder is a Clerk user id (or a legacy
  //    UUID folder for rows created before the Clerk migration).
  out = out.replace(
    /'\^\[0-9a-f\]\{8\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{4\}-\[0-9a-f\]\{12\}\//g,
    "'^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|user_[A-Za-z0-9]{8,64})/",
  );

  // 6. auth.users trigger functions: new.id is uuid, profiles.id is now text.
  out = out.replace("values (new.id,", "values (new.id::text,");
  out = out.replace("where id = new.id;", "where id = new.id::text;");

  return out;
}

function extractFunctions(sql) {
  const results = [];
  const re = /create\s+(?:or\s+replace\s+)?function\s+public\.[\s\S]*?\$\$;/g;
  let match;
  while ((match = re.exec(sql))) results.push(match[0]);
  return results;
}

function extractPolicies(sql) {
  const results = [];
  const re = /^\s*(create policy[\s\S]*?;|drop policy if exists[\s\S]*?;)/gmi;
  let match;
  while ((match = re.exec(sql))) results.push(match[0].trim());
  return results;
}

function extractStorageBlocks(sql) {
  const results = [];
  const re = /do \$migration\$[\s\S]*?\$migration\$;/g;
  let match;
  while ((match = re.exec(sql))) results.push(match[0]);
  return results;
}

async function main() {
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  const sources = files.filter((f) => f < "20261224000100");

  const functions = [];
  const policies = [];
  const storageBlocks = [];

  for (const file of sources) {
    const raw = await readFile(path.join(migrationsDir, file), "utf8");
    const transformed = transform(raw);
    const blocks = extractStorageBlocks(transformed);
    storageBlocks.push(...blocks);
    const withoutStorage = transformed.replace(/do \$migration\$[\s\S]*?\$migration\$;/g, "");
    functions.push(...extractFunctions(withoutStorage));
    policies.push(...extractPolicies(withoutStorage));
  }

  const changedSignatures = [
    "public.is_admin(uuid)",
    "public.has_role(uuid, public.app_role)",
    "public.is_shop_member(uuid, uuid)",
    "public.can_manage_shop(uuid, uuid)",
    "public.admin_set_user_role(uuid, public.app_role, boolean, text)",
  ];

  const parts = [];

  parts.push(`-- ============================================================================
-- Weitrade Clerk authentication identity migration
-- Applies AFTER 20261223000400_stage4_notification_recipients.sql
--
-- Switches database ownership of accounts from Supabase Auth UUIDs to Clerk
-- user ids (text, for example "user_2abc..."). Clerk is the only identity
-- provider; Supabase trusts Clerk session tokens through native third-party
-- auth, so the JWT "sub" claim is the Clerk user id.
--
-- What this migration does
--   1. Adds public.current_app_user_id() reading the JWT "sub" claim (and the
--      legacy request.jwt.claim.sub setting used by local database tests).
--   2. Drops ALL row level policies on public tables and every foreign key to
--      auth.users, then converts the user-id columns from uuid to text.
--   3. Re-creates all helper functions, RPCs and policies against text user ids
--      and current_app_user_id(). Admin MFA checks now accept Clerk's "fva"
--      claim (second factor verification age >= 0) in addition to "aal2".
--   4. Adds ensure_current_user_profile(), called by the app after Clerk sign
--      in, so Clerk users get a profile and the default customer role without
--      relying on the auth.users trigger.
--   5. Re-applies the storage policies for the uploader's own folder using
--      the Clerk user id.
--
-- Existing rows keep their old UUID strings as text. Accounts that sign in
-- through Clerk get Clerk ids; link old rows to Clerk user ids separately if
-- you need to carry old seed data across.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Current user helper (Clerk "sub" claim; text id)
-- ----------------------------------------------------------------------------
create or replace function public.current_app_user_id()
returns text
language sql
stable
set search_path = ''
as $$
  select nullif(
    coalesce(
      (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'),
      current_setting('request.jwt.claim.sub', true)
    ),
    ''
  );
$$;

revoke all on function public.current_app_user_id() from public, anon;
grant execute on function public.current_app_user_id() to anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Drop existing public policies and convert user columns to text
-- ----------------------------------------------------------------------------
-- The product image path trigger lists uploaded_by in its UPDATE OF columns.
drop trigger if exists product_images_validate_path on public.product_images;

do $clerk$
declare
  r record;
  c record;
begin
  for r in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
  loop
    execute format('drop policy if exists %I on public.%I', r.policyname, r.tablename);
  end loop;

  for c in
    select con.conname, rel.relname, att.attname
    from pg_constraint con
    join pg_class rel on rel.oid = con.conrelid
    join pg_namespace nsp on nsp.oid = rel.relnamespace
    join pg_attribute att on att.attrelid = rel.oid and att.attnum = any(con.conkey)
    where con.contype = 'f'
      and nsp.nspname = 'public'
      and con.confrelid = 'auth.users'::regclass
  loop
    execute format('alter table public.%I drop constraint %I', c.relname, c.conname);
    execute format(
      'alter table public.%I alter column %I type text using %I::text',
      c.relname,
      c.attname,
      c.attname
    );
  end loop;
end
$clerk$;

-- Audit rows for user_role events store the text user id in entity_id.
alter table public.audit_logs alter column entity_id type text using entity_id::text;

-- ----------------------------------------------------------------------------
-- Product image paths now start with the Clerk uploader id.
-- ----------------------------------------------------------------------------
alter table public.product_images drop constraint if exists product_images_path_format;
alter table public.product_images
  add constraint product_images_path_format
  check (
    object_path ~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|user_[A-Za-z0-9]{8,64})/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(png|jpg|webp)$'
  );

-- ----------------------------------------------------------------------------
-- 3. Drop superseded uuid-signature helper/RPC overloads
-- ----------------------------------------------------------------------------
${changedSignatures.map((sig) => `drop function if exists ${sig};`).join("\n")}

-- ----------------------------------------------------------------------------
-- 4. Re-create all functions against text user ids
-- ----------------------------------------------------------------------------
${functions.join("\n\n")}

create trigger product_images_validate_path
  before insert or update of object_path, product_id, uploaded_by on public.product_images
  for each row execute function public.validate_product_image_path();

-- MFA: Clerk session tokens carry "fva" = [firstFactorAgeMinutes,
-- secondFactorAgeMinutes]. A second value >= 0 means a second factor passed.
-- Supabase's "aal2" claim stays accepted for local database verification.
create or replace function public.current_session_is_aal2()
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'aal') = 'aal2'
    or coalesce(
      (
        (nullif(current_setting('request.jwt.claims', true), '')::jsonb -> 'fva' ->> 1)
      )::integer >= 0,
      false
    ),
    false
  );
$$;

revoke all on function public.current_session_is_aal2() from public, anon, authenticated;
grant execute on function public.current_session_is_aal2() to service_role;

-- Helper/RPC execution grants after the signature change.
revoke all on function public.is_admin(text) from public, anon, authenticated;
revoke all on function public.has_role(text, public.app_role) from public, anon, authenticated;
revoke all on function public.is_shop_member(uuid, text) from public, anon, authenticated;
revoke all on function public.can_manage_shop(uuid, text) from public, anon, authenticated;
grant execute on function public.is_admin(text) to service_role;
grant execute on function public.has_role(text, public.app_role) to service_role;
grant execute on function public.is_shop_member(uuid, text) to service_role;
grant execute on function public.can_manage_shop(uuid, text) to service_role;

revoke all on function public.admin_set_user_role(text, public.app_role, boolean, text) from public, anon;
grant execute on function public.admin_set_user_role(text, public.app_role, boolean, text)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 5. Clerk user bootstrap: create the caller's profile and default role
-- ----------------------------------------------------------------------------
create or replace function public.ensure_current_user_profile(
  p_email text,
  p_full_name text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id text := public.current_app_user_id();
  v_email text;
  v_full_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  -- Bootstrap runs as the system: clear the request JWT so the role guard
  -- trigger accepts the default customer grant and records a null actor.
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);

  v_email := btrim(coalesce(p_email, ''));
  if position('@' in v_email) <= 1 then
    v_email := 'user@weitrade.rw';
  end if;

  v_full_name := nullif(btrim(coalesce(p_full_name, '')), '');
  if v_full_name is null or char_length(v_full_name) < 2 then
    v_full_name := coalesce(nullif(split_part(v_email, '@', 1), ''), 'Customer');
  end if;
  v_full_name := left(v_full_name, 120);

  insert into public.profiles (id, email, full_name)
  values (v_user_id, left(v_email, 254), v_full_name)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (v_user_id, 'customer'::public.app_role)
  on conflict (user_id, role) do nothing;
end;
$$;

revoke all on function public.ensure_current_user_profile(text, text) from public, anon;
grant execute on function public.ensure_current_user_profile(text, text)
  to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 6. Re-create all row level security policies
-- ----------------------------------------------------------------------------
${policies.map((policy) => {
  if (/^drop policy/i.test(policy)) return policy.replace(/;;$/, ";");
  const nameMatch = policy.match(/^create policy\s+("(?:[^"]|"")*"|\S+)\s+on\s+([\w."]+)/i);
  const name = nameMatch ? nameMatch[1] : null;
  const table = nameMatch ? nameMatch[2] : null;
  const dropLine = name && table ? `drop policy if exists ${name} on ${table};` : "";
  return `${dropLine}\n${policy}`.replace(/;;$/, ";");
}).join("\n\n")}

-- ----------------------------------------------------------------------------
-- 7. Re-apply storage upload folder policies (Clerk user id folder)
-- ----------------------------------------------------------------------------
${storageBlocks.join("\n\n")}
`);

  await writeFile(outFile, parts.join("\n"), "utf8");
  console.log(`Wrote ${outFile}`);
  console.log(`Functions: ${functions.length}, Policies: ${policies.length}, Storage blocks: ${storageBlocks.length}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
