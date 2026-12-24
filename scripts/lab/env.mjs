import {readFileSync} from "node:fs";
import {parseEnv} from "node:util";
import {createClerkClient} from "@clerk/backend";
export const env=parseEnv(readFileSync(".env.local","utf8"));
const {CLERK_SECRET_KEY,NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY}=env;
if(!CLERK_SECRET_KEY?.startsWith("sk_test_")||!NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_"))throw Error("Development Clerk only")
export const clerk=createClerkClient({secretKey:CLERK_SECRET_KEY});
export const base="http://localhost:3491";
export const appEnv={...Object.fromEntries(Object.entries(process.env).filter(([k])=>!/SUPABASE|CLERK|WEITRADE|DATABASE|NEXT_PUBLIC/i.test(k))),CLERK_SECRET_KEY,NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:55491",NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_local_lab_fixture_only",NEXT_TELEMETRY_DISABLED:"1"};

