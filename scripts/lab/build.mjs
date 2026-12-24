import {appEnv} from './env.mjs';
import {spawnSync} from 'node:child_process';
import {cpSync,mkdirSync} from 'node:fs';
mkdirSync('.wt-lab/app',{recursive:true});
for(const file of ['package.json','tsconfig.json','next.config.ts','postcss.config.mjs','src'])cpSync(file,'.wt-lab/app/'+file,{recursive:true});
const result=spawnSync(process.execPath,['node_modules/next/dist/bin/next','build','.wt-lab/app'],{env:appEnv,stdio:'inherit'});
process.exitCode=result.status??1;

