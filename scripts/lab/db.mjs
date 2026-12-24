import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import path from 'node:path';
const bin='C:/Program Files/PostgreSQL/19/bin/';
const dir=path.resolve('.wt-lab');
const pw=dir+'/local.pw';
const data=dir+'/cluster';
const password=fs.existsSync(pw)?fs.readFileSync(pw,'utf8'):randomBytes(30).toString('hex');
function run(name,args,input){
 const r=spawnSync((name==='psql'?bin:'.wt-lab/node_modules/@embedded-postgres/windows-x64/native/bin/')+name+'.exe',args,{input,encoding:'utf8',env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,TEMP:process.env.TEMP,PGPASSWORD:password,PGCLIENTENCODING:'UTF8'}});
 if(r.status!==0)throw Error((r.stderr||r.stdout||name).replaceAll(password,'***').slice(-450));
 return r.stdout.trim()
}
export function sql(query){return run('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-h','127.0.0.1','-p','55489','-U','lab','-d','postgres'],query)}
export function stop(){run('pg_ctl',['stop','-D',data,'-m','fast'])}
export function start(){
 if(!fs.existsSync(data+'/PG_VERSION')){
 if(!fs.existsSync(pw))fs.writeFileSync(pw,password,{flag:'wx',mode:0o600})
 run('initdb',['-D',data,'-U','lab','-A','scram-sha-256','--pwfile='+pw,'--locale=C','-E','UTF8'])
 }
 if(!fs.existsSync(data+'/postmaster.pid'))run('pg_ctl',['start','-D',data,'-l',dir+'/postgres.log','-o','-h 127.0.0.1 -p 55489'])
 if(sql("select to_regclass('public.profiles') is null")==='t'){
 const source=fs.readFileSync('scripts/verify-database.mjs','utf8')
 const stubs=source.slice(source.indexOf('create role anon'),source.indexOf('grant execute on function auth.uid()'))+'grant execute on function auth.uid() to anon, authenticated, service_role;'
 const files=fs.readdirSync('supabase/migrations').filter(f=>f.endsWith('.sql')).sort()
 sql('begin;'+stubs+'commit;'+files.map(f=>fs.readFileSync('supabase/migrations/'+f,'utf8')).join('\n'))
 console.log(files.length,'migrations')
 }
 const key=randomBytes(32).toString('hex')
 sql("do $$begin if not exists(select from pg_roles where rolname='lab_api') then create role lab_api login noinherit; end if; end$$; grant authenticated,anon to lab_api; alter role lab_api password '"+key+"';")
 return 'postgres://lab_api:'+key+'@127.0.0.1:55489/postgres'
}

