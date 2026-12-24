import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
await db.exec(`create role anon nologin noinherit; create role authenticated nologin noinherit; create role service_role nologin noinherit bypassrls; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb not null default '{}'::jsonb); create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$; grant usage on schema auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;`);
const dir = "supabase/migrations";
const files = (await readdir(dir)).filter(f=>f.endsWith(".sql")).sort();
for (const f of files) { await db.exec(await readFile(dir+"/"+f,"utf8")); }
const FOURTH = "44444444-4444-4444-4444-444444444444";
await db.query("insert into auth.users (id,email,raw_user_meta_data) values ($1,'fourth@example.com','{}'::jsonb)", [FOURTH]);
const sp = await db.query("insert into public.seller_profiles (user_id, owner_full_name, business_name, business_email, business_phone, seller_status) values ($1,'Fourth','Fourth Biz','fourth-biz@example.com','+250788000111','pending') returning id", [FOURTH]);
await db.exec("reset role;");
await db.query("select set_config('request.jwt.claim.sub', $1, false)", [FOURTH]);
await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({aal:'aal2'})]);
await db.exec("set role authenticated;");
console.log((await db.query("select public.current_app_user_id() as uid, public.current_user_is_admin() as adm, public.current_user_is_aal2_admin() as a2")).rows);
console.log((await db.query("select policyname, cmd, qual, with_check from pg_policies where tablename='seller_profiles'")).rows);
console.log((await db.query("update public.seller_profiles set business_name='X' where id=$1 returning id", [sp.rows[0].id])).rows);
