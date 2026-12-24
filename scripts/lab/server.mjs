import {clerk,env,appEnv} from './env.mjs'
import {start,sql} from './db.mjs'
import {spawn} from 'node:child_process'
import http from 'node:http'
import {once} from 'node:events'
const uri=start()
if(sql("select count(*) from profiles")==='0'){
let seed='begin;'
for(const label of ['CUSTOMER_A','SELLER_A','SELLER_B','ADMIN']){
 const {data}=await clerk.users.getUserList({externalId:['weitrade-rls-'+label.toLowerCase().replace('_','-')]})
 if(data.length!==1||!/^user_[a-zA-Z0-9]+$/.test(data[0].id))throw Error(label)
 const id=data[0].id,role=label.split('_')[0].toLowerCase()
 console.log(label,'MFA',data[0].totpEnabled)
 seed+=`insert into profiles(id,email,full_name) values ('${id}','${label}@example.invalid','Lab ${label}');
 insert into user_roles(user_id,role) values ('${id}','customer'),('${id}','${role}') on conflict do nothing;`
 if(role==='seller')seed+=`insert into seller_profiles(user_id,business_name,business_email,seller_status) values ('${id}','Lab ${label}','${label}@example.invalid','approved');
 insert into shops(owner_id,name,slug,category,status,currency) values ('${id}','Lab ${label}','lab-${label.at(-1).toLowerCase()}','home','active','${label==='SELLER_A'?'USD':'JPY'}');
 insert into products(shop_id,created_by,name,description,category,price_rwf,stock_quantity,status,published_at)
 select id,'${id}','Lab Lamp ${label.at(-1)}','A test lamp for local browser automation only','home',1500,100,'published',now() from shops where owner_id='${id}';`
}
sql(seed+'commit;')
}
const domain=Buffer.from(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.slice(8),'base64').toString().replace(/\$$/,'')
if(!/^[a-z0-9-]+\.clerk\.accounts\.dev$/.test(domain))throw Error('development only')
const jwks=await (await fetch('https://'+domain+'/.well-known/jwks.json')).json()
const api=spawn('.wt-lab/postgrest.exe',[],{env:{SystemRoot:process.env.SystemRoot,PATH:process.env.PATH,PGRST_DB_URI:uri,PGRST_DB_ANON_ROLE:'anon',PGRST_SERVER_PORT:'55490',PGRST_SERVER_HOST:'127.0.0.1',PGRST_JWT_SECRET:JSON.stringify(jwks)},stdio:['ignore','ignore','pipe']})
api.stderr.on('data',d=>console.log(String(d).replaceAll(uri,'[local]').replace(/postgres:\/\/\S+/g,'[local]').slice(-220)))
api.on('exit',()=>process.exit(1))
const server=http.createServer((req,res)=>{
 if(!req.url.startsWith('/rest/v1/')){res.writeHead(404).end();return}
 const headers={...req.headers}
 if(headers.authorization==='Bearer '+appEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)delete headers.authorization
 const proxy=http.request({hostname:'127.0.0.1',port:55490,path:req.url.slice(8),headers,method:req.method},r=>{
 if(r.statusCode>=400)console.log(req.method,req.url.split('?')[0],r.statusCode)
 res.writeHead(r.statusCode,r.headers);r.pipe(res)
 })
 proxy.on('error',()=>res.writeHead(502).end())
 req.pipe(proxy)
})
server.listen(55491,'127.0.0.1')
await once(server,'listening')
await new Promise(r=>setTimeout(r,1500))
console.log('API', (await fetch('http://127.0.0.1:55491/rest/v1/products?select=id')).status)
const app=spawn(process.execPath,['node_modules/next/dist/bin/next','start','.wt-lab/app','-p','3491','-H','localhost'],{env:appEnv,stdio:'ignore'})
app.on('exit',()=>{api.kill();process.exit(1)})
process.on('SIGINT',()=>{app.kill();api.kill();process.exit()})

