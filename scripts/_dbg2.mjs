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
const cols = await db.query(`select con.conname, rel.relname, att.attname from pg_constraint con join pg_class rel on rel.oid=con.conrelid join pg_namespace nsp on nsp.oid=rel.relnamespace join pg_attribute att on att.attrelid=rel.oid and att.attnum=any(con.conkey) where con.contype='f' and nsp.nspname='public' and con.confrelid='auth.users'::regclass`);
console.log(cols.rows.map(r=>r.relname+"."+r.attname).join("\n"));
await db.exec(`select 1`);
// try each
for (const r of cols.rows) {
  try {
    await db.exec(`alter table public.${r.relname} drop constraint ${r.conname}; alter table public.${r.relname} alter column ${r.attname} type text using ${r.attname}::text;`);
  } catch (e) { console.log("FAIL", r.relname+"."+r.attname, e.message); }
}
