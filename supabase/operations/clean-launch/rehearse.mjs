// In-memory only. No network, credentials, production backup or hosted clients.
import { PGlite } from '@electric-sql/pglite'
import { readFile, readdir } from 'node:fs/promises'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'

const db = new PGlite()
const read = file => readFile(new URL(file, import.meta.url), 'utf8')
const exec = sql => db.exec(sql)
const query = (sql, args = []) => db.query(sql, args)
const scalar = async (sql, args) => Object.values((await query(sql,args)).rows[0])[0]
const admin = 'user_SyntheticLaunchAdmin'
const email = 'launch@simulation.internal'
const ticket = randomUUID()
const prepare = await read('prepare.sql')
const grant = await read('grant.sql')

async function approve(id = admin, address = email, flags = [true,true,true]) {
  await exec(prepare)
  await query('insert into pg_temp.launch_approval(subject,email,ticket,ownership_verified,totp_verified,recovery_tested) values ($1,$2,$3,$4,$5,$6)', [id,address,ticket,...flags])
  await exec(grant)
}
async function session(id, fva) {
  await exec('begin; set local role authenticated')
  await query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify({sub:id,role:'authenticated',fva})])
}
async function inspect(id, fva, allowed) {
  await session(id,fva)
  assert.equal(await scalar('select public.current_user_is_aal2_admin()'),allowed)
  assert.equal(await scalar('select count(*)::int from public.audit_logs'),allowed ? 2 : 0)
  await exec('rollback')
}
async function reject(action, pattern) {
  await assert.rejects(action,pattern)
  await exec('rollback')
}
try {
  await exec(`
    create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
    create schema auth; grant usage on schema auth to anon,authenticated,service_role;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key,bucket_id text,name text);
    alter table storage.objects enable row level security;
    create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
    create function storage.allow_any_operation(text[]) returns boolean language sql stable as $$select false$$;
  `)
  const files = (await readdir(new URL('../../migrations/',import.meta.url))).filter(f=>f.endsWith('.sql')).sort()
  assert.equal(files.length,22)
  for(const file of files) await exec(await read('../../migrations/'+file))
  assert.equal(await scalar("select count(*)::int from pg_policies where schemaname in ('public','storage')"),83)
  assert.equal(await scalar('select count(*)::int from public.profiles'),0)
  console.log('PASS fresh 22 migrations, 83 policies, no imported identities')
  await session(admin,[0,0])
  await query('select public.ensure_current_user_profile($1,$2)',[email,'Synthetic Administrator'])
  await exec('commit')
  await inspect(admin,[0,0],false)
  await reject(()=>approve('user_WrongSubject'),/prerequisites/)
  await reject(()=>approve(admin,'different@simulation.internal'),/prerequisites/)
  await reject(()=>approve(admin,'legacy@example.com'),/check constraint/)
  for(let i=0;i<3;i++) await reject(()=>approve(admin,email,[0,1,2].map(j=>i!==j)),/check constraint/)
  await session(admin,[0,0])
  await reject(()=>query("insert into public.user_roles(user_id,role) values($1,'admin')",[admin]),/Only administrators can change user roles/)
  console.log('PASS fixture, wrong identity, missing approvals and self-promotion rejected')
  await approve()
  await exec('rollback')
  assert.equal(await scalar('select count(*)::int from public.audit_logs'),1)
  await inspect(admin,[0,0],false)
  await approve()
  await exec('commit')
  await reject(()=>approve(),/prerequisites/)
  console.log('PASS grant rollback, committed audited grant and replay refusal')
  await inspect(admin,undefined,false)
  await inspect(admin,[0,-1],false)
  await inspect('user_UnrelatedPerson',[0,0],false)
  await inspect(admin,[0,0],true)
  // Model loss of second-factor assurance and reauthentication on the same subject.
  await inspect(admin,[1,-1],false)
  await inspect(admin,[0,0],true)
  assert.equal(await scalar("select count(*)::int from public.user_roles where role='admin'"),1)
  console.log('PASS simulated MFA loss and restored assurance, same subject only')
} finally {
  await db.close()
}

