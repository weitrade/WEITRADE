function unlock(){
 const blob=fs.readFileSync(process.argv[3])
 const secret=fs.readFileSync(process.argv[2],'ascii').trim()
 if(!/^[a-f0-9]{64}$/.test(secret)||blob.toString('hex',0,4)!=='57544231')throw Error()
 const dec=crypto.createDecipheriv('aes-256-gcm',Buffer.from(secret,'hex'),blob.subarray(4,16))
 dec.setAAD(blob.subarray(0,4))
 dec.setAuthTag(blob.subarray(16,32))
 const packed=JSON.parse(Buffer.concat([dec.update(blob.subarray(32)),dec.final()]).toString('utf8'))
 if(process.argv.length!==4)throw Error()
 return packed
}

// Offline validation. This program has no database URL or service credentials.
const fs = require('node:fs'), crypto=require('node:crypto')
const { PGlite } = require('@electric-sql/pglite')
let step='archive',db
const check = ok => {if(!ok)throw Error('validation failed')}
const ident = x => '"'+x.replaceAll('"','""')+'"'
const name = x => x.split('.').map(ident).join('.')
const sha = x => crypto.createHash('sha256').update(x).digest('hex')
async function main(){
 const packed=unlock(), b=JSON.parse(packed.snapshot)
 check(b.readOnly==='on'&&b.source==='qegsvkdnyannxheauasx')
 const history=JSON.parse(b.tables['supabase_migrations.schema_migrations']).sort((a,b)=>a.version.localeCompare(b.version))
 const keys=Object.keys(b.tables).sort()
 check(keys.length===65 && history.length===17 && b.catalog.every(x=>!x.filtered))
 for(const t of keys)check(sha(b.tables[t])===b.digests[t])
 console.log('Archive decrypted and all 65 table digests verified')
 db=new PGlite()
 const exec=async sql=>db.exec(sql)
 const one=async (sql,args=[])=>(await db.query(sql,args)).rows[0]
 step='adapter'
 await exec(`create role anon nologin;create role authenticated nologin; create role service_role nologin bypassrls;
 create schema auth;create schema storage;create schema vault;create schema supabase_migrations;create schema realtime;
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 grant usage on schema auth to anon, authenticated, service_role;
 create function storage.foldername(text) returns text[] language sql immutable as $$select string_to_array($1,'/')$$;
 create function storage.allow_any_operation(text[]) returns boolean language sql stable as $$select false$$;`)
 for(const e of b.enums.filter(e=>e.ns!=='public'))await exec('create type '+name(e.ns+'.'+e.name)+' as enum ('+e.labels.map(x=>"'"+x.replaceAll("'","''")+"'").join(',')+')')
 for(const t of keys.filter(t=>!t.startsWith('public.'))){
  step='shape '+t
  const cols=b.columns.filter(c=>c.tbl===t).map(c=>ident(c.col)+' '+(c.typ==='realtime.user_defined_filter[]'?'text[]':c.typ))
  if(t==='auth.users'||t==='storage.buckets')cols.push('primary key (id)')
  await exec('create table '+name(t)+' ('+cols.join(',')+')')
 }
 for(const m of history){
   step='replay '+m.version
   const file=packed.migrations[m.version+'_'+m.name+'.sql']
   const norm=x=>x.replace(/[\s;]+/g,'')
   check(norm(file)===norm(m.statements.join('')))
   await exec(file)
 }
 console.log('Replayed 17 matching versioned migrations, with local managed-schema adapters')
 // Suppress duplicate auth bootstrap, audit and notification events only in this disposable target.
 await exec("begin;delete from storage.buckets;set local session_replication_role=replica;")
 let total=0,appRows=0
 for(const t of keys){
  step='load '+t
  const n=name(t)
  const r=await db.query('insert into '+n+' select * from json_populate_recordset(null::'+n+',$1::json)',[b.tables[t]])
  check(r.affectedRows===JSON.parse(b.tables[t]).length)
  total+=r.affectedRows
  if(t.startsWith('public.'))appRows+=r.affectedRows
 }
 await exec("commit;")
 check(b.sequence.last_value!=null)
 await one("select setval('public.order_number_seq',$1::bigint,$2::boolean)",[b.sequence.last_value,b.sequence.is_called])
 for(const t of keys){
  step='compare '+t
  const r=await one('select coalesce((select jsonb_agg(v order by v) from (select to_jsonb(x) v from '+name(t)+' x) a),\'[]\'::jsonb)=coalesce((select jsonb_agg(v order by v) from jsonb_array_elements($1::jsonb) v),\'[]\'::jsonb) as ok',[b.tables[t]])
  check(r.ok)
 }
 console.log('Matched all restored JSONB row multisets including duplicates:',total,'rows,',appRows,'public')
 step='FK validation'
 const fks=(await db.query(`select conrelid::regclass::text child,confrelid::regclass::text parent,
   (select attname from pg_attribute where attrelid=conrelid and attnum=conkey[1]) col,
   (select attname from pg_attribute where attrelid=confrelid and attnum=confkey[1]) ref,cardinality(conkey) len
   from pg_constraint where contype='f' and connamespace='public'::regnamespace`)).rows
 check(fks.length===b.constraints.filter(x=>x.ddl.startsWith('FOREIGN KEY')).length)
 for(const fk of fks){
  check(fk.len===1)
  check((await one('select not exists(select from '+name(fk.child)+' c left join '+name(fk.parent)+' p on c.'+ident(fk.col)+'=p.'+ident(fk.ref)+' where c.'+ident(fk.col)+' is not null and p.'+ident(fk.ref)+' is null) ok')).ok)
 }
 console.log('Foreign keys with zero orphan rows:',fks.length)
 step='policy identities'
 const policies=(await db.query("select schemaname,tablename,policyname,cmd,permissive,roles::text from pg_policies where schemaname in ('public','storage')")).rows
 const policyKey=p=>[p.schemaname,p.tablename,p.policyname,p.cmd,p.permissive].join('|')
 check(policies.map(policyKey).sort().join('\n')===b.policies.map(policyKey).sort().join('\n'))
 console.log('Matched policy names, tables, modes and commands:',policies.length)
 step='application schema'
 const cols=(await db.query("select 'public.'||r.relname as tbl,a.attname as col,format_type(a.atttypid,a.atttypmod) as typ,a.attnotnull from pg_attribute a join pg_class r on a.attrelid=r.oid where r.relnamespace='public'::regnamespace and r.relkind='r' and a.attnum>0 and not a.attisdropped")).rows
 const colKey=c=>[c.tbl,c.col,c.typ,c.attnotnull].join('|')
 check(cols.map(colKey).sort().join('\n')===b.columns.filter(c=>c.tbl.startsWith('public.')).map(colKey).sort().join('\n'))
 console.log('Matched application column types and nullability:',cols.length)
 step='reversal reconciliation'
 const counts=await one("select count(*)::int n,count(*) filter(where status='reversed')::int rev from public.commission_records")
 console.log('Matched commissions:',counts.n,'reversed:',counts.rev)
 for(const [label,sql] of Object.entries({
  sequence:"select last_value=$1 and is_called=$2 as ok from public.order_number_seq",
  rls:"select count(*)=24 and bool_and(relrowsecurity) as ok from pg_class where relnamespace='public'::regnamespace and relkind='r'",
  policies:"select count(*)=$1 as ok from pg_policies where schemaname in ('public','storage')",
  totals:"select not exists(select from public.orders o where o.total_rwf is distinct from (select sum(i.quantity::bigint*i.unit_price_rwf) from public.order_items i where i.order_id=o.id)) ok",
  ledger:"select not exists(select from public.orders o left join public.commission_records c on c.order_id=o.id where o.status='delivered' and (c.id is null or c.gross_amount_rwf<>o.total_rwf or c.shop_id<>o.shop_id or c.seller_earning_rwf+c.commission_amount_rwf<>o.total_rwf)) ok",
  owner:"select not exists(select from public.shops s where not exists(select from public.shop_members m where m.shop_id=s.id and m.user_id=s.owner_id and m.member_role='owner')) ok",
  admin:"select exists(select from public.user_roles r join auth.mfa_factors f on f.user_id=r.user_id where role='admin' and f.status='verified') ok"
 })){
  step=label
  const r=await one(sql,label==='sequence'?[b.sequence.last_value,b.sequence.is_called]:label==='policies'?[b.policies.length]:[])
  check(r.ok);console.log('PASS',label)
 }
const files=fs.readdirSync('supabase/migrations').filter(x=>x.startsWith('20261224')).sort()
check(files.length===5)
async function compare(){for(const t of keys){
  step='compare '+t
  const r=await one('select coalesce((select jsonb_agg(v order by v) from (select to_jsonb(x) v from '+name(t)+' x) a),\'[]\'::jsonb)=coalesce((select jsonb_agg(v order by v) from jsonb_array_elements($1::jsonb) v),\'[]\'::jsonb) as ok',[b.tables[t]])
  check(r.ok)
 }
 console.log('Matched all restored JSONB row multisets including duplicates:',total,'rows,',appRows,'public')
 step='FK validation'
 const fks=(await db.query(`select conrelid::regclass::text child,confrelid::regclass::text parent,
   (select attname from pg_attribute where attrelid=conrelid and attnum=conkey[1]) col,
   (select attname from pg_attribute where attrelid=confrelid and attnum=confkey[1]) ref,cardinality(conkey) len
   from pg_constraint where contype='f' and connamespace='public'::regnamespace`)).rows
 check(fks.length===24)
 for(const fk of fks){
  check(fk.len===1)
  check((await one('select not exists(select from '+name(fk.child)+' c left join '+name(fk.parent)+' p on c.'+ident(fk.col)+'=p.'+ident(fk.ref)+' where c.'+ident(fk.col)+' is not null and p.'+ident(fk.ref)+' is null) ok')).ok)
 }
 console.log('Foreign keys with zero orphan rows:',fks.length)
 }
async function fingerprint(){
let result=[]
for(const sql of ["select * from pg_policies","select oid,pg_get_functiondef(oid) from pg_proc where pronamespace='public'::regnamespace and prokind='f'","select * from information_schema.columns where table_schema='public'","select conname,pg_get_constraintdef(oid) from pg_constraint where connamespace='public'::regnamespace","select * from information_schema.role_table_grants","select * from pg_trigger","select * from public.order_number_seq","select * from information_schema.routine_privileges where routine_schema='public'"]){
result.push((await db.query(sql)).rows.map(x=>JSON.stringify(x)).sort())}
return sha(JSON.stringify(result))}

await exec('begin')
for(const f of files){step=f;await exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));console.log('Applied',f)}
await compare()
console.log(await one("select count(*) policies from pg_policies where schemaname in ('public','storage')"))
check((await one("select count(*)=24 and bool_and(relrowsecurity) ok from pg_class where relnamespace='public'::regnamespace and relkind='r'")).ok)
console.log(await one("select count(*) legacy from public.profiles where id::text not like 'user_%'"))
await exec('commit')
const initial=await fingerprint()
const sql=n=>fs.readFileSync('supabase/operations/identity-cutover/'+n+'.sql','utf8')
const setup=async()=>{
 await exec(sql('prepare'))
 await exec("insert into pg_temp.approved_links select id::uuid,'user_RehearsalOnlyX'||row_number() over(order by id),lower(btrim(email)),true,exists(select from public.user_roles where user_id=p.id and role='admin') from public.profiles p")
}
async function denied(action,code){
  let caught=false
  try { await action() } catch(e) { if(e.code!==code) throw e; caught=true }
  check(caught)
}
for (const [label,change,code] of [
 ['missing','delete from pg_temp.approved_links where not admin_mfa_verified','P0001'],
 ['duplicate Clerk ID',"update pg_temp.approved_links set clerk_id='user_RepeatedOnly'",'23505'],
 ['unapproved admin','update pg_temp.approved_links set admin_mfa_verified=false','P0001'],
 ['wrong email',"update pg_temp.approved_links set verified_email='mismatch@example.invalid' where admin_mfa_verified",'P0001'],
 ['unverified','update pg_temp.approved_links set identity_verified=false','23514']
]){
 step=label
 await setup()
 await denied(async()=>{await exec(change);await exec(sql('apply'))},code)
 await exec('rollback')
 check(initial===await fingerprint())
 console.log('Rejected',label)
}
const originals=(await db.query("select id,email from profiles order by id")).rows
await setup()
const links=(await db.query("select legacy,clerk_id from pg_temp.approved_links")).rows
const mapped=new Map(links.map(x=>[x.legacy,x.clerk_id]))
check(mapped.size===4)

step='apply'
await exec(sql('apply'))
await exec('commit;begin')
step='exact forward data'
const historical=['audit_logs','seller_review_notes','shop_review_notes']
const canonical=rows=>rows.map(r=>JSON.stringify(Object.entries(r).sort())).sort()
for(const t of keys.filter(k=>k.startsWith('public.'))){
 const rows=JSON.parse(b.tables[t])
 for(const fk of fks.filter(f=>f.parent==='auth.users'&&'public.'+f.child===t&&!historical.includes(f.child))){
   for(const row of rows)if(row[fk.col]!=null){
     check(mapped.has(row[fk.col]))
     row[fk.col]=mapped.get(row[fk.col])
   }
 }
 const actual=(await one('select coalesce(jsonb_agg(x),\'[]\'::jsonb) data from '+name(t)+' x')).data
 check(JSON.stringify(canonical(rows))===JSON.stringify(canonical(actual)))
}
console.log('PASS all public rows with only approved substitutions')
step='drift'
await exec('savepoint drift;update public.profiles set full_name=full_name||\'X\'')
await denied(()=>exec(sql('reverse').replace('begin;','')), 'P0001')
await exec('rollback to drift')
console.log('PASS rollback refused after write')
async function bootstrap(id,email,code){
 await exec('savepoint signup;set local role authenticated')
 await one("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:id,fva:[0,-1]})])
 const call=()=>one("select public.ensure_current_user_profile($1,'Test User')",[email])
 if(code)await denied(call,code)
 else await call()
 await exec('rollback to signup')
}
step='bootstrap'
await bootstrap('user_AnotherIdentity',originals[0].email.toUpperCase(),'23505')
await bootstrap(originals[0].id,'old@example.invalid','23514')
await bootstrap(mapped.get(originals[0].id),originals[0].email)
await bootstrap('user_NewAccount123','new@example.invalid')
await exec('savepoint privatecheck;set local role authenticated')
await denied(()=>one('select count(*) from weitrade_cutover.links'),'42501')
await exec('rollback to privatecheck')
console.log('PASS sign-in, duplicate, UUID, private journal checks')
step='roles'
const admin=(await one("select user_id from user_roles where role='admin' limit 1")).user_id
const order=await one('select o.id,o.customer_id,s.owner_id from orders o join shops s on o.shop_id=s.id limit 1')
const fresh='user_RehearsalOnly'
const count=async table=>(await one('select count(*)::int n from '+table)).n
const audits=await count('audit_logs')
await exec("savepoint fixtures;alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select on storage.objects to authenticated;insert into storage.objects(bucket_id,name) values ('shop-assets','user_RehearsalOnly/a.png'),('shop-assets','user_Other/b.png')")
for(const [role,id,mfa] of [['anon',null,false],['new',fresh,false],['old admin',links.find(x=>x.clerk_id===admin).legacy,true],['customer',order.customer_id,false],['owner',order.owner_id,false],['admin low',admin,false],['admin MFA',admin,true]]){
step=role
await exec('savepoint actor;set local role '+(id?'authenticated':'anon'))
await one("select set_config('request.jwt.claims',$1,true)",[JSON.stringify({sub:id,fva:[0,mfa?0:-1]})])
try{
const n=await count('orders')
console.log(role,'orders',n)
if(role==='old admin'){check(n===0&&await count('audit_logs')===0);await exec('rollback to actor');continue}
if(!id||id===fresh)check(n===0)
if(role==='customer'||role==='owner')check((await one('select exists(select from orders where id=$1) ok',[order.id])).ok)
if(id){
const a=await count('audit_logs')
check(a===(mfa?audits:0)&&audits>0)
if(mfa)check(n===5)
if(id===fresh){
check(await count('storage.objects')===1)
check((await one("select name='user_RehearsalOnly/a.png' ok from storage.objects")).ok)
await exec('savepoint rpc')
try{await one('select record_commission_for_order($1)',[order.id]);check(false)}catch(e){check(e.code==='42501');await exec('rollback to rpc')}
console.log('PASS folder and commission denial')
}}
}catch(e){if(id||e.code!=='42501')throw e;console.log('anon denied')}
await exec('rollback to actor')
}
await exec('rollback to fixtures')
console.log('PASS access checks')

await exec('commit')
step='reverse'
await exec(sql('reverse'))
await exec('commit')
check(initial===await fingerprint());console.log('PASS rollback catalog')
await compare()
 console.log('Source UTC',b.captured,'auth users',JSON.parse(b.tables['auth.users']).length,'storage objects',JSON.parse(b.tables['storage.objects']).length)
}
main().catch(e=>{console.error('STOP',step,/^[A-Z0-9]{5}$/.test(e.code)?e.code:'validation');process.exitCode=1}).finally(async()=>{if(db)await db.close()})
