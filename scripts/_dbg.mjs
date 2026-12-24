import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const db = new PGlite();
await db.exec(`create role anon nologin noinherit; create role authenticated nologin noinherit; create role service_role nologin noinherit bypassrls; create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, raw_user_meta_data jsonb not null default '{}'::jsonb); create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$; grant usage on schema auth to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated, service_role;`);
const dir = "supabase/migrations";
const files = (await readdir(dir)).filter(f=>f.endsWith(".sql")).sort();
for (const f of files) {
  if (f >= "20261224000100") break;
  await db.exec(await readFile(dir+"/"+f,"utf8"));
}
const t = await db.query(`select tg.tgname, c.relname, tg.tgattr::text, pg_get_triggerdef(tg.oid) as def from pg_trigger tg join pg_class c on c.oid=tg.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and not tg.tgisinternal and (tg.tgattr::text <> '' or pg_get_triggerdef(tg.oid) ilike '%when%')`);
console.log(t.rows);
