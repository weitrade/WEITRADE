import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
const base="http://localhost:3478";
const routes=Object.keys(JSON.parse(readFileSync(".next/server/app-paths-manifest.json","utf8")))
.filter(k=>k.endsWith("/page")&&!k.startsWith("/_"))
.map(k=>k.replace(/\/\([^)]+\)/g,"").replace(/\/page$/,"").replace(/\/\[\[.*\]\]/,"").replace("[section]","test-section").replace("[slug]","missing-store-automation-test").replace(/\[(id|key)\]/,"00000000-0000-4000-8000-000000000001")||"/");
const results=[];
async function worker(){
 while(routes.length){
 const path=routes.shift();
 const gated=/^\/(seller\/(?!onboarding)|customer\/|admin\/|cart$|checkout$|post-auth$)/.test(path);
 try{
 const response=await fetch(base+path,{redirect:"manual",signal:AbortSignal.timeout(30000)});
 const body=await response.text();
 const redirect=response.headers.get("location")||body.match(/NEXT_REDIRECT;replace;([^;]+)/)?.[1]||"";
 const status=response.status;
 const missing=status===404||body.includes("NEXT_HTTP_ERROR_FALLBACK;404");
 const ok=gated?status<400&&/^\/(login|sign-in)(\?|$)/.test(redirect):/^\/(products|shop)\//.test(path)?missing:status<400&&!missing&&!body.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,"").includes("Something went wrong");
 results.push({path,status,gated,ok,redirect:redirect.split("?")[0]});
 }catch{results.push({path,gated,ok:false})}
 }
}
await Promise.all([worker(),worker()]);
mkdirSync("artifacts/automation",{recursive:true});
writeFileSync("artifacts/automation/routes.json",JSON.stringify(results,null,2));
console.log(results.length,"routes",results.filter(r=>r.gated).length,"protected",results.filter(r=>!r.ok));
if(results.some(r=>!r.ok))process.exitCode=1;

