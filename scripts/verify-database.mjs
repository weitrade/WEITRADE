/**
 * Local database verification for Weitrade PHASE 1 + PHASE 1.1 + PHASE 2.
 *
 * Runs the real migration SQL inside PGlite (PostgreSQL compiled to WASM) with
 * small Supabase compatibility stubs for auth.users, auth.uid() and API roles.
 * It verifies schema creation, triggers, grants, RLS behavior and RPC guards.
 *
 * This is NOT a substitute for testing against a real Supabase project, but it
 * catches SQL errors and policy logic errors without Docker.
 *
 * Usage: npm run test:db
 */
import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { parseEnv } from "node:util";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = path.join(root, "supabase", "migrations");

const OWNER = "11111111-1111-1111-1111-111111111111";
const SECOND = "22222222-2222-2222-2222-222222222222";
const THIRD = "33333333-3333-3333-3333-333333333333";
const FOURTH = "44444444-4444-4444-4444-444444444444";
const ADMIN = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

const db = new PGlite();
let passed = 0;

// Optional hybrid test: verify a real development identity, then exercise the
// migrated in-memory database. No role grants or fixtures leave PGlite.
async function verifiedSellerB() {
  const env = parseEnv(await readFile(path.join(root, ".env.local"), "utf8"));
  const secretKey = env.CLERK_SECRET_KEY;
  const email = env.WEITRADE_TEST_SELLER_B_EMAIL;
  if (!secretKey?.startsWith("sk_test_") || !email) throw new Error("Development Seller B is required");
  const { createClerkClient, verifyToken } = await import("@clerk/backend");
  const clerk = createClerkClient({ secretKey });
  let session;
  try {
    const { data } = await clerk.users.getUserList({ emailAddress: [email] });
    if (data.length !== 1 || data[0].externalId !== "weitrade-rls-seller-b") throw new Error();
    session = await clerk.sessions.createSession({ userId: data[0].id });
    const token = await clerk.sessions.getToken(session.id);
    const claims = await verifyToken(token.jwt, { secretKey });
    assert(claims.sub === data[0].id && claims.sid === session.id && claims.role === "authenticated",
      "development Clerk verified Seller B and issued the Supabase role");
    return { sub: claims.sub, fva: claims.fva };
  } catch {
    throw new Error("Could not verify the development Seller B session");
  } finally {
    if (session) await clerk.sessions.revokeSession(session.id).catch(() => {
      throw new Error("Revoke the Seller B test session in development Clerk");
    });
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(`ASSERTION FAILED: ${message}`);
  }
  passed += 1;
  console.log(`  ok  ${message}`);
}

async function expectError(work, pattern, message) {
  let failed = false;
  try {
    await work();
  } catch (error) {
    failed = true;
    const text = `${error?.message ?? error} ${error?.code ?? ""}`;
    if (pattern && !pattern.test(text)) {
      throw new Error(
        `ASSERTION FAILED: ${message}\nExpected error matching ${pattern}, got: ${text}`,
      );
    }
    passed += 1;
    console.log(`  ok  ${message}`);
  }
  if (!failed) {
    throw new Error(`ASSERTION FAILED: ${message} (no error was raised)`);
  }
}

async function setJwtClaims(aal) {
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    aal ? JSON.stringify({ aal }) : "",
  ]);
}

async function asSuperuser() {
  await db.exec("reset role;");
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  await setJwtClaims(null);
}

async function asUser(userId) {
  await db.exec("reset role;");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
    userId ?? "",
  ]);
  await setJwtClaims("aal2");
  await db.exec("set role authenticated;");
}

async function asUserAtAal1(userId) {
  await db.exec("reset role;");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
    userId ?? "",
  ]);
  await setJwtClaims("aal1");
  await db.exec("set role authenticated;");
}

async function asAnon() {
  await db.exec("reset role;");
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  await setJwtClaims(null);
  await db.exec("set role anon;");
}

async function asService() {
  await db.exec("reset role;");
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  await setJwtClaims(null);
  await db.exec("set role service_role;");
}

/** Simulate a Clerk-issued Supabase token: text "sub" claim plus optional fva. */
async function asClerkUser(clerkUserId, extraClaims = {}) {
  await db.exec("reset role;");
  await db.query("select set_config('request.jwt.claim.sub', '', false)");
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ sub: clerkUserId, ...extraClaims }),
  ]);
  await db.exec("set role authenticated;");
}

async function rows(sql, params) {
  const result = await db.query(sql, params);
  return result.rows;
}

async function run() {
  console.log("\n1. Supabase compatibility stubs + migrations");
  await db.exec(`
    create role anon nologin noinherit;
    create role authenticated nologin noinherit;
    create role service_role nologin noinherit bypassrls;

    create schema auth;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text unique,
      raw_user_meta_data jsonb not null default '{}'::jsonb
    );

    create or replace function auth.uid()
    returns uuid
    language sql
    stable
    as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;

    grant usage on schema auth to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
  `);

  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith(".sql")).sort();
  assert(files.length >= 5, `found ${files.length} migration files (including Phase 1.1 and Phase 2)`);
  for (const file of files) {
    const sql = await readFile(path.join(migrationsDir, file), "utf8");
    await db.exec(sql);
    console.log(`  ok  applied ${file}`);
  }

  console.log("\n2. Auth trigger, profiles and role defaults");
  await asSuperuser();
  await rows(
    `insert into auth.users (id, email, raw_user_meta_data) values
      ($1, 'owner@example.com', '{"full_name":"Aline Owner","role":"admin"}'::jsonb),
      ($2, 'buyer@example.com', '{"full_name":"Bruno Buyer"}'::jsonb),
      ($3, 'helper@example.com', '{}'::jsonb),
      ($4, 'admin@example.com', '{"full_name":"Admin User"}'::jsonb)`,
    [OWNER, SECOND, THIRD, ADMIN],
  );

  const profiles = await rows(
    "select id, email, full_name from public.profiles order by email",
  );
  assert(profiles.length === 4, "trigger created 4 profiles");
  assert(
    profiles.some((p) => p.id === OWNER && p.full_name === "Aline Owner"),
    "profile full_name comes from user metadata",
  );
  assert(
    profiles.some((p) => p.id === THIRD && p.full_name === "helper"),
    "profile falls back to email local part",
  );

  const roles = await rows("select user_id, role from public.user_roles");
  assert(roles.length === 4, "trigger created exactly one role per user");
  assert(
    roles.every((r) => r.role === "customer"),
    "sign-up metadata cannot grant admin or seller (all users are customers)",
  );

  console.log("\n3. Profile RLS and column privileges");
  await asUser(OWNER);
  let visible = await rows("select id, full_name from public.profiles");
  assert(visible.length === 1 && visible[0].id === OWNER, "user reads only own profile");
  await rows("update public.profiles set full_name = 'Aline U.' where id = $1", [OWNER]);
  await asUser(OWNER);
  visible = await rows("select full_name from public.profiles where id = $1", [OWNER]);
  assert(visible[0].full_name === "Aline U.", "user can update own full_name");

  await expectError(
    () => rows("update public.profiles set email = 'x@evil.test' where id = $1", [OWNER]),
    /permission denied/i,
    "user cannot update profile email",
  );
  await expectError(
    () =>
      rows(
        "insert into public.profiles (id, email, full_name) values ($1, 'x@x.test', 'X')",
        [SECOND],
      ),
    /permission denied/i,
    "user cannot insert profiles directly",
  );

  await asUser(SECOND);
  visible = await rows("select id from public.profiles where id = $1", [OWNER]);
  assert(visible.length === 0, "user cannot read another user's profile");

  console.log("\n4. Role escalation guards");
  await expectError(
    () =>
      rows(
        "insert into public.user_roles (user_id, role) values ($1, 'admin')",
        [OWNER],
      ),
    /row-level security|Only administrators/i,
    "normal user cannot grant themselves admin",
  );
  let changed = await rows(
    "update public.user_roles set role = 'admin' where user_id = $1 and role = 'customer' returning role",
    [OWNER],
  );
  assert(changed.length === 0, "normal user cannot promote their own role (0 rows updated)");
  changed = await rows(
    "delete from public.user_roles where user_id = $1 returning id",
    [OWNER],
  );
  assert(changed.length === 0, "normal user cannot delete their own role rows (0 rows deleted)");

  // Bootstrap the first admin the documented way: as a trusted database context.
  await asSuperuser();
  await rows(
    "insert into public.user_roles (user_id, role) values ($1, 'admin')",
    [ADMIN],
  );

  console.log("\n5. Seller application RLS and status protection");
  await asUser(OWNER);
  await rows(
    `insert into public.seller_profiles (user_id, business_name, business_email, business_phone)
     values ($1, 'Aline Home Store', 'owner@example.com', '+250788000001')`,
    [OWNER],
  );
  let seller = await rows("select id, seller_status, user_id from public.seller_profiles");
  assert(
    seller.length === 1 && seller[0].seller_status === "draft",
    "user can create own seller application (default draft, not submitted)",
  );
  const sellerId = seller[0].id;

  await expectError(
    () =>
      rows("insert into public.seller_profiles (user_id, business_name, business_email, seller_status) values ($1, 'Fake', 'f@x.test', 'approved')", [
        SECOND,
      ]),
    /permission denied/i,
    "user cannot self-approve a seller application on insert",
  );
  await expectError(
    () =>
      rows("update public.seller_profiles set seller_status = 'approved' where id = $1", [
        sellerId,
      ]),
    /permission denied/i,
    "user cannot self-approve a seller application on update",
  );

  await asUser(SECOND);
  seller = await rows("select id from public.seller_profiles");
  assert(seller.length === 0, "another user cannot read a pending seller application");

  await asUser(ADMIN);
  seller = await rows("select id from public.seller_profiles");
  assert(seller.length === 1, "admin can read all seller applications");

  console.log("\n6. Shop creation, membership trigger and public visibility");
  // Not yet approved: shop insert must fail.
  await asUser(OWNER);
  await expectError(
    () =>
      rows(
        `insert into public.shops (owner_id, name, slug) values ($1, 'Aline Home', 'aline-home')`,
        [OWNER],
      ),
    /row-level security/i,
    "unapproved seller cannot create a shop",
  );

  await asUser(ADMIN);
  await rows("select public.admin_set_seller_status($1, 'approved')", [sellerId]);
  await asSuperuser();
  let roleRows = await rows(
    "select role from public.user_roles where user_id = $1 order by role",
    [OWNER],
  );
  assert(
    roleRows.map((r) => r.role).join(",") === "customer,seller",
    "admin approval grants the seller role while keeping customer role",
  );
  let audit = await rows(
    "select action, metadata from public.audit_logs where entity_id = $1",
    [sellerId],
  );
  assert(
    audit.length === 1 && audit[0].action === "seller.status_changed",
    "seller status change is written to audit_logs",
  );

  await asUser(OWNER);
  await rows(
    `insert into public.shops (owner_id, name, slug, description)
     values ($1, 'Aline Home', 'aline-home', 'Home goods from Kigali')`,
    [OWNER],
  );
  let ownedShops = await rows("select id, status from public.shops");
  assert(
    ownedShops.length === 1 && ownedShops[0].status === "draft",
    "approved seller creates a draft shop",
  );
  const shopId = ownedShops[0].id;

  await asSuperuser();
  let members = await rows(
    "select user_id, member_role from public.shop_members where shop_id = $1",
    [shopId],
  );
  assert(
    members.length === 1 && members[0].user_id === OWNER && members[0].member_role === "owner",
    "shop creation adds the owner membership row",
  );

  await asUser(OWNER);
  await expectError(
    () =>
      rows(
        `insert into public.shops (owner_id, name, slug, status)
         values ($1, 'Sneaky', 'sneaky-shop', 'active')`,
        [OWNER],
      ),
    /permission denied/i,
    "seller cannot set shop status directly on insert",
  );
  await expectError(
    () => rows("update public.shops set status = 'active' where id = $1", [shopId]),
    /permission denied/i,
    "seller cannot set shop status directly on update",
  );
  await rows("update public.shops set name = 'Aline Home & Living' where id = $1", [
    shopId,
  ]);
  let shop = await rows("select name, status from public.shops where id = $1", [shopId]);
  assert(
    shop[0].name === "Aline Home & Living" && shop[0].status === "draft",
    "owner can update safe shop fields",
  );

  // Pending review is not public.
  await rows("select public.submit_shop_for_review($1)", [shopId]);
  await asUser(OWNER);
  shop = await rows("select status from public.shops where id = $1", [shopId]);
  assert(shop[0].status === "pending_review", "owner can submit draft for review");

  await asAnon();
  let publicShops = await rows("select id from public.shops");
  assert(publicShops.length === 0, "anon cannot see pending shops");
  await asUser(SECOND);
  publicShops = await rows("select id from public.shops");
  assert(publicShops.length === 0, "other users cannot see pending shops");

  await expectError(
    () => rows("select public.admin_set_shop_status($1, 'approved')", [shopId]),
    /Only administrators/i,
    "non-admin cannot approve a shop via RPC",
  );
  await expectError(
    () => rows("update public.shops set status = 'approved' where id = $1", [shopId]),
    /permission denied/i,
    "non-admin cannot approve a shop by direct update",
  );

  await asUser(ADMIN);
  await rows("select public.admin_set_shop_status($1, 'approved')", [shopId]);
  await asAnon();
  publicShops = await rows("select id, status from public.shops");
  assert(
    publicShops.length === 1 && publicShops[0].status === "approved",
    "anon can see approved shops only",
  );

  await asSuperuser();
  audit = await rows(
    "select action, actor_id, metadata from public.audit_logs where entity_type = 'shop' and entity_id = $1 order by created_at",
    [shopId],
  );
  assert(audit.length === 2, "shop status changes are audited (pending_review, approved)");
  assert(
    audit[0].metadata.from === "draft" && audit[0].metadata.to === "pending_review",
    "audit logs record from/to status",
  );

  console.log("\n7. Shop member authorization");
  await asUser(OWNER);
  await rows(
    "insert into public.shop_members (shop_id, user_id, member_role) values ($1, $2, 'manager')",
    [shopId, SECOND],
  );
  await expectError(
    () =>
      rows(
        "insert into public.shop_members (shop_id, user_id, member_role) values ($1, $2, 'owner')",
        [shopId, THIRD],
      ),
    /Only the shop owner|duplicate key/i,
    "manager/owner cannot assign the owner member role to another user",
  );

  await asUser(SECOND);
  visible = await rows("select id from public.shops where id = $1", [shopId]);
  assert(visible.length === 1, "manager can read the shop");
  await rows("update public.shops set city = 'Kigali' where id = $1", [shopId]);
  shop = await rows("select city from public.shops where id = $1", [shopId]);
  assert(shop[0].city === "Kigali", "manager can update safe shop fields");
  await expectError(
    () => rows("update public.shops set status = 'suspended' where id = $1", [shopId]),
    /permission denied/i,
    "manager cannot change shop status",
  );

  await expectError(
    () => rows("delete from public.shop_members where shop_id = $1 and user_id = $2", [shopId, OWNER]),
    /owner membership cannot be removed/i,
    "manager cannot remove the owner membership",
  );
  await expectError(
    () =>
      rows(
        "update public.shop_members set member_role = 'staff' where shop_id = $1 and user_id = $2",
        [shopId, OWNER],
      ),
    /owner membership cannot be changed/i,
    "manager cannot demote the owner membership",
  );

  await asUser(OWNER);
  await rows(
    "insert into public.shop_members (shop_id, user_id, member_role) values ($1, $2, 'staff')",
    [shopId, THIRD],
  );
  await asUser(THIRD);
  visible = await rows("select id from public.shops where id = $1", [shopId]);
  assert(visible.length === 1, "staff can read the shop");
  await rows("update public.shops set city = 'Huye' where id = $1", [shopId]);
  shop = await rows("select city from public.shops where id = $1", [shopId]);
  assert(shop[0].city === "Kigali", "staff cannot update the shop");

  await asUser(THIRD);
  await expectError(
    () =>
      rows(
        "insert into public.shop_members (shop_id, user_id, member_role) values ($1, $2, 'staff')",
        [shopId, OWNER],
      ),
    /row-level security|Only the shop owner/i,
    "staff cannot add members",
  );

  console.log("\n8. Audit log and admin-only access");
  await asUser(OWNER);
  let logs = await rows("select id from public.audit_logs");
  assert(logs.length === 0, "non-admin cannot read audit logs");
  await expectError(
    () =>
      rows(
        "insert into public.audit_logs (action, entity_type) values ('fake.event', 'shop')",
      ),
    /permission denied/i,
    "non-admin cannot insert audit logs",
  );

  await asUser(ADMIN);
  logs = await rows("select id from public.audit_logs");
  assert(logs.length >= 3, "admin can read audit logs");
  const allProfiles = await rows("select id from public.profiles");
  assert(allProfiles.length === 4, "admin can read all profiles");
  const allShops = await rows("select id from public.shops");
  assert(allShops.length === 1, "admin can read all shops");

  const adminShops = await rows(
    "select (public.admin_set_shop_status($1, 'suspended')).status as status",
    [shopId],
  );
  assert(adminShops[0].status === "suspended", "admin RPC can change shop status");

  await asAnon();
  publicShops = await rows("select id from public.shops");
  assert(publicShops.length === 0, "suspended shop disappears from public read");

  console.log("\n9. Seller role sync and remaining RPC guards");
  await asUser(ADMIN);
  await rows("select public.admin_set_seller_status($1, 'suspended')", [sellerId]);
  await asSuperuser();
  roleRows = await rows("select role from public.user_roles where user_id = $1", [OWNER]);
  assert(
    roleRows.length === 1 && roleRows[0].role === "customer",
    "suspending a seller removes the seller role",
  );

  await asUser(OWNER);
  await expectError(
    () => rows("select public.admin_set_seller_status($1, 'approved')", [sellerId]),
    /Only administrators/i,
    "non-admin cannot call admin_set_seller_status",
  );

  await asAnon();
  await expectError(
    () => rows("select public.submit_shop_for_review($1)", [shopId]),
    /permission denied/i,
    "anon cannot execute submit_shop_for_review",
  );

  await asService();
  logs = await rows("select id from public.audit_logs");
  assert(logs.length >= 4, "service_role can read audit logs");

  console.log("\n10. Phase 1.1 self-scoped helpers");
  await asUser(OWNER);
  await expectError(
    () => rows("select public.is_admin($1)", [ADMIN]),
    /permission denied/i,
    "authenticated users cannot call identifier-taking is_admin",
  );
  await expectError(
    () => rows("select public.can_manage_shop($1, $2)", [shopId, OWNER]),
    /permission denied/i,
    "authenticated users cannot call identifier-taking can_manage_shop",
  );
  let self = await rows(
    "select public.current_user_is_admin() as is_admin, public.current_user_has_role('seller'::public.app_role) as is_seller, public.current_user_is_shop_member($1) as is_member, public.current_user_can_manage_shop($1) as can_manage",
    [shopId],
  );
  assert(
    self[0].is_admin === false && self[0].is_seller === false,
    "self-scoped role helpers reflect the caller (suspended seller holds no seller role)",
  );
  assert(
    self[0].is_member === true && self[0].can_manage === true,
    "self-scoped shop helpers still authorize the owner",
  );

  await asUser(ADMIN);
  self = await rows("select public.current_user_is_admin() as is_admin");
  assert(self[0].is_admin === true, "current_user_is_admin is true for administrators");

  await asAnon();
  await expectError(
    () => rows("select public.current_user_is_admin()"),
    /permission denied/i,
    "anon cannot execute self-scoped helper functions",
  );

  console.log("\n11. Phase 2 seller onboarding & shop management");
  await asSuperuser();
  await rows(
    "insert into auth.users (id, email, raw_user_meta_data) values ($1, 'unrelated@example.com', '{\"full_name\":\"Unrelated Customer\"}'::jsonb)",
    [FOURTH],
  );

  // Seller onboarding fields + duplicate prevention.
  await asUser(SECOND);
  let insertedSeller = await rows(
    `insert into public.seller_profiles (
       user_id, owner_full_name, business_name, business_email, business_phone,
       business_category, business_description, business_address, district, city,
       country, latitude, longitude, website_url
     ) values (
       $1, 'Bruno Seller', 'Second Seller Tech', 'buyer@example.com', '+250788000222',
       'electronics', 'We sell practical everyday electronics for Kigali households.',
       'KG 11 Ave', 'Gasabo', 'Kigali', 'RW', -1.9441, 30.0619, 'https://second-seller.example.com'
     ) returning id, seller_status, owner_full_name, business_category`,
    [SECOND],
  );
  assert(
    insertedSeller.length === 1 && insertedSeller[0].seller_status === "draft",
    "authenticated user can create a full seller application draft",
  );
  const seller2Id = insertedSeller[0].id;

  await expectError(
    () =>
      rows(
        "insert into public.seller_profiles (user_id, business_name, business_email) values ($1, 'Duplicate', 'dup@example.com')",
        [SECOND],
      ),
    /duplicate key/i,
    "duplicate seller applications for the same user are prevented",
  );
  await expectError(
    () =>
      rows(
        "insert into public.seller_profiles (user_id, business_name, business_email, seller_status) values ($1, 'Sneaky', 'sneaky@example.com', 'approved')",
        [THIRD],
      ),
    /permission denied/i,
    "seller application insert cannot set protected seller_status",
  );

  await asUser(ADMIN);
  await rows("select public.admin_set_seller_status($1, 'approved')", [seller2Id]);
  await asSuperuser();
  roleRows = await rows(
    "select role from public.user_roles where user_id = $1 order by role",
    [SECOND],
  );
  assert(
    roleRows.map((r) => r.role).join(",") === "customer,seller",
    "approved second seller receives the seller role",
  );

  // Authorized seller creates their own shop.
  await asUser(SECOND);
  let created = await rows(
    `insert into public.shops (
       owner_id, name, slug, description, category, brand_color, opening_hours,
       address_line, city, district, country, latitude, longitude,
       contact_email, contact_phone, contact_whatsapp, website_url
     ) values (
       $1, 'Second Seller Tech', 'second-tech',
       'Everyday electronics, chargers and audio chosen for work and home.',
       'electronics', 'ocean', 'Mon-Sat 09:00-19:00',
       'KG 11 Ave', 'Kigali', 'Gasabo', 'RW', -1.9441, 30.0619,
       'shop@second-seller.example.com', '+250788000222', '+250788000222', 'https://second-seller.example.com'
     ) returning id, status`,
    [SECOND],
  );
  assert(
    created.length === 1 && created[0].status === "draft",
    "approved seller can create their own draft shop with Phase 2 fields",
  );
  const shop2Id = created[0].id;

  await expectError(
    () =>
      rows(
        "insert into public.shops (owner_id, name, slug) values ($1, 'Forged Shop', 'forged-shop')",
        [OWNER],
      ),
    /row-level security/i,
    "a seller cannot create a shop for another seller",
  );
  await expectError(
    () =>
      rows(
        "insert into public.shops (owner_id, name, slug) values ($1, 'Copycat', 'aline-home')",
        [SECOND],
      ),
    /duplicate key/i,
    "two sellers cannot reserve the same slug",
  );
  await expectError(
    () =>
      rows(
        "update public.shops set reviewed_at = now() where id = $1",
        [shop2Id],
      ),
    /permission denied/i,
    "seller cannot write protected review timestamp columns",
  );

  created = await rows(
    `insert into public.shops (owner_id, name, slug, description, category, brand_color)
     values ($1, 'Second Gadgets', 'second-gadgets',
       'Small accessories and gadgets for students and remote workers.',
       'electronics', 'forest')
     returning id`,
    [SECOND],
  );
  const shop3Id = created[0].id;

  const slugChecks = await rows(
    `select
       public.shop_slug_available('second-tech', null) as taken,
       public.shop_slug_available('second-tech', $1) as own,
       public.shop_slug_available('brand-new-shop', null) as fresh,
       public.shop_slug_available('Bad Slug', null) as invalid`,
    [shop2Id],
  );
  assert(
    slugChecks[0].taken === false &&
      slugChecks[0].own === true &&
      slugChecks[0].fresh === true &&
      slugChecks[0].invalid === false,
    "server-side slug availability check reflects uniqueness, exclusion and format",
  );

  // Submit and moderation workflow with reasons.
  await rows("select public.submit_shop_for_review($1)", [shop2Id]);
  let managed = await rows(
    "select status, submitted_at from public.shops where id = $1",
    [shop2Id],
  );
  assert(
    managed[0].status === "pending_review" && managed[0].submitted_at !== null,
    "seller can submit a draft shop for review",
  );

  await asAnon();
  assert(
    (await rows("select id from public.shops where id = $1", [shop2Id])).length === 0,
    "pending shop is not publicly accessible",
  );
  await asUser(FOURTH);
  assert(
    (await rows("select id from public.shops where id = $1", [shop2Id])).length === 0,
    "unrelated authenticated customer cannot read a pending shop",
  );

  await asUser(SECOND);
  await expectError(
    () => rows("select public.admin_set_shop_status($1, 'approved', 'self approval')", [shop2Id]),
    /Only administrators/i,
    "seller cannot approve their own shop through the moderation RPC",
  );
  await expectError(
    () => rows("update public.shops set status = 'approved' where id = $1", [shop2Id]),
    /permission denied/i,
    "seller cannot change shop status with a direct update",
  );

  await asUser(ADMIN);
  await expectError(
    () => rows("select public.admin_set_shop_status($1, 'rejected', null)", [shop2Id]),
    /reason is required/i,
    "administrator rejection requires a reason",
  );
  let reviewed = await rows(
    "select (public.admin_set_shop_status($1, 'changes_requested', 'Add delivery details and a clearer description.')).status as status",
    [shop2Id],
  );
  assert(
    reviewed[0].status === "changes_requested",
    "administrator can request changes with a reason",
  );

  await asUser(SECOND);
  let notes = await rows(
    "select status, note, created_by from public.shop_review_notes where shop_id = $1 order by created_at",
    [shop2Id],
  );
  assert(
    notes.length === 1 &&
      notes[0].status === "changes_requested" &&
      notes[0].note.includes("delivery details") &&
      notes[0].created_by === ADMIN,
    "seller can read the administrator's requested-changes note",
  );
  await expectError(
    () => rows("insert into public.shop_review_notes (shop_id, status, note) values ($1, 'approved', 'forged')", [shop2Id]),
    /permission denied/i,
    "sellers cannot insert moderation notes directly",
  );

  await rows(
    "update public.shops set description = 'Everyday electronics with same-day Kigali delivery and pickup.' where id = $1",
    [shop2Id],
  );
  await rows("select public.submit_shop_for_review($1)", [shop2Id]);
  await asUser(ADMIN);
  reviewed = await rows(
    "select (public.admin_set_shop_status($1, 'rejected', 'Business phone could not be verified.')).status as status",
    [shop2Id],
  );
  assert(reviewed[0].status === "rejected", "administrator can reject a shop with a reason");

  await asAnon();
  assert(
    (await rows("select id from public.shops where id = $1", [shop2Id])).length === 0,
    "rejected shop is not publicly accessible",
  );
  await asUser(FOURTH);
  assert(
    (await rows("select id from public.shops where id = $1", [shop2Id])).length === 0,
    "rejected shop stays hidden from unrelated authenticated users",
  );
  notes = await rows("select id from public.shop_review_notes where shop_id = $1", [shop2Id]);
  assert(notes.length === 0, "unrelated users cannot read shop moderation notes");

  await asUser(SECOND);
  await rows(
    "update public.shops set contact_phone = '+250788000223' where id = $1",
    [shop2Id],
  );
  reviewed = await rows(
    "select (public.submit_shop_for_review($1)).status as status",
    [shop2Id],
  );
  assert(
    reviewed[0].status === "pending_review",
    "seller can correct a rejected shop and resubmit it for review",
  );

  await asUser(ADMIN);
  await rows(
    "select public.admin_set_shop_status($1, 'approved', 'Approved after corrections.')",
    [shop2Id],
  );
  reviewed = await rows(
    "select (public.admin_set_shop_status($1, 'active', 'Activated for launch.')).status as status",
    [shop2Id],
  );
  assert(reviewed[0].status === "active", "administrator can activate an approved shop");

  await asAnon();
  let publicRows = await rows("select id, status from public.shops where id = $1", [shop2Id]);
  assert(
    publicRows.length === 1 && publicRows[0].status === "active",
    "approved and active shops remain publicly accessible",
  );
  await asUser(FOURTH);
  publicRows = await rows("select id from public.shops where id = $1", [shop2Id]);
  assert(publicRows.length === 1, "authenticated visitors can discover active shops");

  await asUser(ADMIN);
  let adminAudit = await rows(
    "select action, actor_id, metadata from public.audit_logs where entity_type = 'shop' and entity_id = $1 order by created_at",
    [shop2Id],
  );
  assert(
    adminAudit.length === 7,
    "every Phase 2 shop status transition created an audit record",
  );
  assert(
    adminAudit.every((entry) => entry.action === "shop.status_changed" && entry.actor_id !== null),
    "shop audit records capture action and actor",
  );
  notes = await rows(
    "select status, note, created_by from public.shop_review_notes where shop_id = $1 order by created_at",
    [shop2Id],
  );
  assert(
    notes.length === 4 && notes.every((note) => note.created_by === ADMIN),
    "all administrator moderation decisions are recorded with actor",
  );

  // Managed-shop scoping with two sellers, multiple public shops and delegation.
  await asUser(OWNER);
  let visibleShops = await rows(
    "select id from public.shops where id in ($1, $2, $3) order by id",
    [shopId, shop2Id, shop3Id],
  );
  assert(
    visibleShops.length === 2 &&
      visibleShops.some((row) => row.id === shopId) &&
      visibleShops.some((row) => row.id === shop2Id),
    "RLS still lets an authenticated visitor read their own shop and public shops",
  );
  let scoped = await rows(
    `select s.id
     from public.shops s
     where exists (
       select 1 from public.shop_members m
       where m.shop_id = s.id and m.user_id = public.current_app_user_id()
     )
     order by s.id`,
  );
  assert(
    scoped.length === 1 && scoped[0].id === shopId,
    "getManagedShops scope excludes unrelated public shops for seller A",
  );

  await asUser(SECOND);
  await rows(
    "insert into public.shop_members (shop_id, user_id, member_role) values ($1, $2, 'manager')",
    [shop2Id, THIRD],
  );
  scoped = await rows(
    `select s.id
     from public.shops s
     where exists (
       select 1 from public.shop_members m
       where m.shop_id = s.id and m.user_id = public.current_app_user_id()
     )
     order by s.id`,
  );
  assert(
    scoped.length === 3 &&
      scoped.some((row) => row.id === shopId) &&
      scoped.some((row) => row.id === shop2Id) &&
      scoped.some((row) => row.id === shop3Id),
    "seller B's managed scope contains their own shops plus delegated shop 1",
  );
  await asUser(OWNER);
  const blocked = await rows(
    "update public.shops set city = 'Hacked' where id = $1 returning id",
    [shop2Id],
  );
  assert(blocked.length === 0, "seller A cannot update seller B's shop");

  await asUser(THIRD);
  visibleShops = await rows("select id, city from public.shops where id = $1", [shop2Id]);
  assert(visibleShops.length === 1, "delegated manager can read seller B's shop");
  await rows("update public.shops set city = 'Musanze' where id = $1", [shop2Id]);
  visibleShops = await rows("select city from public.shops where id = $1", [shop2Id]);
  assert(
    visibleShops[0].city === "Musanze",
    "delegated manager can perform permitted safe shop updates",
  );
  scoped = await rows(
    `select s.id
     from public.shops s
     where exists (
       select 1 from public.shop_members m
       where m.shop_id = s.id and m.user_id = public.current_app_user_id()
     )
     order by s.id`,
  );
  assert(
    scoped.length === 2 &&
      scoped.some((row) => row.id === shopId) &&
      scoped.some((row) => row.id === shop2Id) &&
      !scoped.some((row) => row.id === shop3Id),
    "delegated member sees only shops where they hold membership",
  );
  notes = await rows("select id from public.shop_review_notes where shop_id = $1", [shop2Id]);
  assert(notes.length === 4, "delegated shop manager can read that shop's review notes");
  await expectError(
    () => rows("select public.admin_set_shop_status($1, 'suspended', 'not allowed')", [shop2Id]),
    /Only administrators/i,
    "delegated manager cannot call administrator moderation RPCs",
  );

  await asUser(FOURTH);
  scoped = await rows(
    `select s.id
     from public.shops s
     where exists (
       select 1 from public.shop_members m
       where m.shop_id = s.id and m.user_id = public.current_app_user_id()
     )`,
  );
  assert(scoped.length === 0, "unrelated customer manages no shops despite public shop visibility");

  console.log("\n12. Seller moderation, reasons and resubmission");
  await asUser(FOURTH);
  const fourthSeller = await rows(
    `insert into public.seller_profiles (
       user_id, owner_full_name, business_name, business_email, business_phone,
       business_category, business_description, business_address, district, city,
       country, latitude, longitude
     ) values (
       $1, 'Claire Customer', 'Claire Crafts', 'claire@example.com', '+250788000444',
       'home', 'Handwoven baskets and home decor made in Kigali.',
       'KG 5 Ave', 'Nyarugenge', 'Kigali', 'RW', -1.95, 30.06
     ) returning id, seller_status`,
    [FOURTH],
  );
  assert(
    fourthSeller.length === 1 && fourthSeller[0].seller_status === "draft",
    "fresh customer creates a draft seller application with full Phase 2 details",
  );
  const fourthSellerId = fourthSeller[0].id;

  await expectError(
    () =>
      rows(
        "insert into public.seller_review_notes (seller_profile_id, status, note) values ($1, 'approved', 'forged')",
        [fourthSellerId],
      ),
    /permission denied/i,
    "applicants cannot write seller review notes directly",
  );

  await asUser(ADMIN);
  await expectError(
    () => rows("select public.admin_set_seller_status($1, 'rejected', null)", [fourthSellerId]),
    /reason is required/i,
    "administrator rejection of a seller requires a reason",
  );
  let sellerReviewed = await rows(
    "select (public.admin_set_seller_status($1, 'rejected', 'Please add a working business phone number.')).seller_status as status",
    [fourthSellerId],
  );
  assert(
    sellerReviewed[0].status === "rejected",
    "administrator can reject a seller application with a reason",
  );

  await asAnon();
  await expectError(
    () => rows("select id from public.seller_review_notes"),
    /permission denied/i,
    "anon cannot read seller review notes",
  );

  await asUser(FOURTH);
  let sellerNotes = await rows(
    "select status, note, created_by from public.seller_review_notes where seller_profile_id = $1",
    [fourthSellerId],
  );
  assert(
    sellerNotes.length === 1 &&
      sellerNotes[0].status === "rejected" &&
      sellerNotes[0].note.includes("business phone") &&
      sellerNotes[0].created_by === ADMIN,
    "applicant can read the reason for rejection",
  );
  await expectError(
    () => rows("delete from public.seller_review_notes where seller_profile_id = $1", [fourthSellerId]),
    /permission denied/i,
    "applicants cannot delete seller review history",
  );

  await asUser(SECOND);
  sellerNotes = await rows(
    "select id from public.seller_review_notes where seller_profile_id = $1",
    [fourthSellerId],
  );
  assert(
    sellerNotes.length === 0,
    "another seller cannot read a different applicant's review notes",
  );

  await asUser(FOURTH);
  await expectError(
    () => rows("update public.seller_profiles set seller_status = 'approved' where id = $1", [fourthSellerId]),
    /permission denied/i,
    "rejected applicant cannot self-approve status directly",
  );
  let editedSeller = await rows(
    "update public.seller_profiles set business_phone = '+250788000445' where id = $1 returning business_phone, seller_status",
    [fourthSellerId],
  );
  assert(
    editedSeller.length === 1 &&
      editedSeller[0].business_phone === "+250788000445" &&
      editedSeller[0].seller_status === "rejected",
    "rejected applicant can correct business details before resubmitting",
  );
  await expectError(
    () => rows("select public.resubmit_seller_application($1)", [seller2Id]),
    /Not authorized/i,
    "applicant cannot resubmit someone else's seller application",
  );
  await rows("select public.resubmit_seller_application($1)", [fourthSellerId]);
  let resubmitted = await rows(
    "select seller_status, reviewed_at from public.seller_profiles where id = $1",
    [fourthSellerId],
  );
  assert(
    resubmitted[0].seller_status === "pending" && resubmitted[0].reviewed_at === null,
    "applicant can resubmit a corrected application after rejection",
  );
  await expectError(
    () => rows("select public.resubmit_seller_application($1)", [fourthSellerId]),
    /Only rejected or changes-requested applications/i,
    "pending applications cannot be resubmitted again",
  );
  await expectError(
    () => rows("select public.admin_set_seller_status($1, 'approved', 'self approve')", [fourthSellerId]),
    /Only administrators/i,
    "applicant cannot approve their own application via the moderation RPC",
  );

  await asUser(ADMIN);
  sellerReviewed = await rows(
    "select (public.admin_set_seller_status($1, 'approved', 'Welcome to Weitrade.')).seller_status as status",
    [fourthSellerId],
  );
  assert(
    sellerReviewed[0].status === "approved",
    "administrator approves the resubmitted seller application",
  );
  await expectError(
    () => rows("select public.admin_set_seller_status($1, 'suspended', null)", [fourthSellerId]),
    /reason is required/i,
    "administrator suspension of a seller requires a reason",
  );
  sellerReviewed = await rows(
    "select (public.admin_set_seller_status($1, 'suspended', 'Temporary compliance check.')).seller_status as status",
    [fourthSellerId],
  );
  assert(
    sellerReviewed[0].status === "suspended",
    "administrator can suspend an approved seller with a reason",
  );

  await asSuperuser();
  let fourthRoles = await rows(
    "select role from public.user_roles where user_id = $1 order by role",
    [FOURTH],
  );
  assert(
    fourthRoles.length === 1 && fourthRoles[0].role === "customer",
    "suspending a seller removes the seller role",
  );

  await asUser(FOURTH);
  editedSeller = await rows(
    "update public.seller_profiles set business_phone = '+250788000446' where id = $1 returning id",
    [fourthSellerId],
  );
  assert(editedSeller.length === 0, "suspended seller cannot edit business details");
  await expectError(
    () => rows("select public.resubmit_seller_application($1)", [fourthSellerId]),
    /Only rejected or changes-requested applications/i,
    "suspended seller cannot bypass suspension by resubmitting",
  );

  await asUser(ADMIN);
  sellerReviewed = await rows(
    "select (public.admin_set_seller_status($1, 'approved', 'Compliance check cleared.')).seller_status as status",
    [fourthSellerId],
  );
  assert(
    sellerReviewed[0].status === "approved",
    "administrator can reinstate a suspended seller",
  );

  await asSuperuser();
  fourthRoles = await rows(
    "select role from public.user_roles where user_id = $1 order by role",
    [FOURTH],
  );
  assert(
    fourthRoles.map((row) => row.role).join(",") === "customer,seller",
    "reinstating a seller restores the seller role",
  );

  const sellerAudit = await rows(
    "select action, actor_id from public.audit_logs where entity_type = 'seller_profile' and entity_id = $1 order by created_at",
    [fourthSellerId],
  );
  assert(
    sellerAudit.length === 5 &&
      sellerAudit.every((entry) => entry.action === "seller.status_changed" && entry.actor_id !== null),
    `seller moderation decisions are audited (got ${sellerAudit.length})`,
  );
  sellerNotes = await rows(
    "select status, note, created_by from public.seller_review_notes where seller_profile_id = $1 order by created_at",
    [fourthSellerId],
  );
  assert(
    sellerNotes.length === 4 &&
      sellerNotes.every((note) => note.created_by === ADMIN && note.note !== null),
    "every seller moderation decision is recorded with its actor",
  );

  await asUser(FOURTH);
  sellerNotes = await rows(
    "select id from public.seller_review_notes where seller_profile_id = $1",
    [fourthSellerId],
  );
  assert(
    sellerNotes.length === 4,
    "applicant can read their complete moderation history",
  );

  console.log("\n13. Admin AAL2 enforcement, multi-role isolation & role auditing");
  // AAL1 admin keeps self-read of their own role (so /admin/security is never locked out)
  // but loses all privileged admin reads, writes and RPCs.
  await asUserAtAal1(ADMIN);
  const aal1SelfRoles = await rows(
    "select role from public.user_roles where user_id = $1",
    [ADMIN],
  );
  assert(
    aal1SelfRoles.map((r) => r.role).sort().join(",") === "admin,customer",
    "AAL1 admin can still read their own roles (customer + admin) to reach MFA setup",
  );

  const aal1Audit = await rows("select id from public.audit_logs");
  assert(aal1Audit.length === 0, "AAL1 admin cannot read audit logs");

  const aal1OtherProfiles = await rows(
    "select id from public.profiles where id <> $1",
    [ADMIN],
  );
  assert(aal1OtherProfiles.length === 0, "AAL1 admin cannot read other users' profiles");

  await expectError(
    () => rows("select public.admin_set_seller_status($1, 'approved', 'try without mfa')", [fourthSellerId]),
    /AAL2|Multi-factor/i,
    "AAL1 admin cannot approve a seller application",
  );
  await expectError(
    () => rows("select public.admin_set_shop_status($1, 'approved', 'try without mfa')", [shop2Id]),
    /AAL2|Multi-factor/i,
    "AAL1 admin cannot moderate a shop",
  );
  await expectError(
    () => rows("select public.admin_set_user_role($1, 'admin', true, 'promote without mfa')", [THIRD]),
    /AAL2|Multi-factor/i,
    "AAL1 admin cannot grant administrator role",
  );
  await expectError(
    () => rows("insert into public.user_roles (user_id, role) values ($1, 'admin')", [THIRD]),
    /row-level security|AAL2/i,
    "AAL1 admin cannot directly insert user roles",
  );

  // Non-admin cannot execute admin_set_user_role.
  await asUser(THIRD);
  await expectError(
    () => rows("select public.admin_set_user_role($1, 'admin', true, 'self promote')", [THIRD]),
    /Only administrators/i,
    "customer cannot call admin_set_user_role to grant themselves admin",
  );

  // AAL2 admin cannot remove own admin role or the last admin account.
  await asUser(ADMIN);
  await expectError(
    () => rows("select public.admin_set_user_role($1, 'admin', false, 'self remove test')", [ADMIN]),
    /cannot remove their own admin role/i,
    "admin cannot remove their own admin role",
  );
  await expectError(
    () => rows("select public.admin_set_user_role($1, 'admin', true, 'bad')", [THIRD]),
    /5 and 500 characters/i,
    "admin_set_user_role requires a written reason",
  );
  await expectError(
    () => rows("select public.admin_set_user_role($1, 'seller', true, 'bypass seller review')", [THIRD]),
    /seller application review/i,
    "admin_set_user_role blocks bypassing seller review",
  );

  // Controlled admin grant writes an audited event with reason & correlation_id.
  await rows("select public.admin_set_user_role($1, 'admin', true, 'Backup administrator onboarding.')", [THIRD]);
  const roleAudit = await rows(
    "select action, reason, actor_id, correlation_id from public.audit_logs where entity_type = 'user_role' and entity_id = $1 and action = 'role.granted' order by created_at desc limit 1",
    [THIRD],
  );
  assert(
    roleAudit.length === 1 &&
      roleAudit[0].actor_id === ADMIN &&
      roleAudit[0].reason === "Backup administrator onboarding." &&
      Boolean(roleAudit[0].correlation_id),
    "admin_set_user_role records audited grant with actor, reason and correlation ID",
  );

  // Administrator retains admin role after going through seller approval (multi-role additive model).
  await asSuperuser();
  await rows(
    "insert into auth.users (id, email, raw_user_meta_data) values ($1, 'multi@example.rw', '{\"full_name\":\"Multi Admin\"}'::jsonb) on conflict (id) do nothing",
    [ADMIN],
  );
  const adminSellerRows = await rows(
    `insert into public.seller_profiles (
       user_id, owner_full_name, business_name, business_email, business_phone, seller_status
     ) values ($1, 'Admin Owner', 'Admin Shop Biz', 'admin-biz@example.rw', '+250788999000', 'draft')
     returning id`,
    [ADMIN],
  );
  const adminSellerId = adminSellerRows[0].id;
  await asUser(ADMIN);
  await rows("select public.admin_set_seller_status($1, 'approved', 'Verified admin seller shop.')", [adminSellerId]);
  await asSuperuser();
  const adminCombinedRoles = await rows(
    "select role from public.user_roles where user_id = $1 order by role",
    [ADMIN],
  );
  assert(
    adminCombinedRoles.map((r) => r.role).sort().join(",") === "admin,customer,seller",
    "administrator retains admin and customer roles after seller approval",
  );

  // Pending application cannot be edited silently mid-review.
  await asSuperuser();
  await rows("update public.seller_profiles set seller_status = 'pending' where id = $1", [adminSellerId]);
  await asUser(ADMIN);
  await rows("update public.seller_profiles set business_name = 'Sneaky Edit' where id = $1", [adminSellerId]);
  // Verify clean non-admin cannot edit pending application either:
  await asSuperuser();
  await rows("update public.seller_profiles set seller_status = 'pending' where id = $1", [fourthSellerId]);
  await asUser(FOURTH);
  const pendingEdit = await rows(
    "update public.seller_profiles set business_name = 'Mid Review Change' where id = $1 returning id",
    [fourthSellerId],
  );
  assert(
    pendingEdit.length === 0,
    "applicant cannot silently edit business details while application is pending review",
  );

  // Audit logs cannot be modified or deleted by authenticated admins.
  await asUser(ADMIN);
  await expectError(
    () => rows("delete from public.audit_logs"),
    /permission denied/i,
    "even AAL2 administrators cannot delete audit logs",
  );
  await expectError(
    () => rows("update public.audit_logs set action = 'tampered'"),
    /permission denied/i,
    "even AAL2 administrators cannot modify audit logs",
  );

  console.log("\n14. Remaining role, MFA and audit edge cases");

  // AAL1 administrators keep access to their own role rows for MFA setup, but
  // cannot inspect other users' roles or privileged data until AAL2 is reached.
  await asUserAtAal1(ADMIN);
  let helperState = await rows("select public.current_user_is_aal2_admin() as allowed");
  assert(
    helperState[0].allowed === false,
    "AAL1 administrator is not treated as an AAL2 administrator",
  );
  const aal1OtherRoles = await rows(
    "select role from public.user_roles where user_id <> $1",
    [ADMIN],
  );
  assert(aal1OtherRoles.length === 0, "AAL1 administrator cannot read other users' roles");
  const aal1SellerProfiles = await rows(
    "select id from public.seller_profiles where user_id <> $1",
    [ADMIN],
  );
  assert(
    aal1SellerProfiles.length === 0,
    "AAL1 administrator cannot read other users' seller applications",
  );
  const aal1ShopNotes = await rows("select id from public.shop_review_notes");
  assert(aal1ShopNotes.length === 0, "AAL1 administrator cannot read shop moderation notes");
  const aal1SellerNotes = await rows(
    "select id from public.seller_review_notes where seller_profile_id <> $1",
    [adminSellerId],
  );
  assert(
    aal1SellerNotes.length === 0,
    "AAL1 administrator cannot read other users' seller moderation notes",
  );
  const aal1DraftShop = await rows("select id from public.shops where id = $1", [shop3Id]);
  assert(aal1DraftShop.length === 0, "AAL1 administrator cannot read a non-public draft shop");
  const aal1RoleUpdate = await rows(
    "update public.user_roles set role = 'admin' where user_id = $1 and role = 'customer' returning role",
    [THIRD],
  );
  assert(aal1RoleUpdate.length === 0, "AAL1 administrator cannot update role rows directly");
  const aal1RoleDelete = await rows(
    "delete from public.user_roles where user_id = $1 and role = 'admin' returning role",
    [THIRD],
  );
  assert(aal1RoleDelete.length === 0, "AAL1 administrator cannot delete role rows directly");

  await asUser(ADMIN);
  helperState = await rows("select public.current_user_is_aal2_admin() as allowed");
  assert(helperState[0].allowed === true, "AAL2 administrator is treated as an AAL2 administrator");
  await expectError(
    () => rows("select public.current_session_is_aal2()"),
    /permission denied/i,
    "authenticated clients cannot call the internal AAL2 session helper directly",
  );
  await expectError(
    () =>
      rows("delete from public.user_roles where user_id = $1 and role = 'admin'", [ADMIN]),
    /cannot remove their own admin role/i,
    "AAL2 administrator cannot directly delete their own admin role row",
  );
  await expectError(
    () =>
      rows(
        "update public.user_roles set role = 'customer' where user_id = $1 and role = 'admin'",
        [ADMIN],
      ),
    /cannot downgrade their own admin role/i,
    "AAL2 administrator cannot directly downgrade their own admin role row",
  );

  // Controlled RPC validation for missing users, long reasons and revocations.
  await expectError(
    () =>
      rows(
        "select public.admin_set_user_role('00000000-0000-0000-0000-000000000000', 'admin', true, 'Missing account check.')",
      ),
    /User account not found/i,
    "admin_set_user_role rejects a user account that does not exist",
  );
  await expectError(
    () =>
      rows("select public.admin_set_user_role($1, 'admin', true, $2)", [
        THIRD,
        "x".repeat(501),
      ]),
    /5 and 500 characters/i,
    "admin_set_user_role rejects reasons longer than 500 characters",
  );
  await rows(
    "select public.admin_set_user_role($1, 'admin', false, 'Remove backup administrator access.')",
    [THIRD],
  );
  const revokeAudit = await rows(
    "select action, reason, actor_id, correlation_id, previous_state, new_state from public.audit_logs where entity_type = 'user_role' and entity_id = $1 and action = 'role.revoked' order by created_at desc limit 1",
    [THIRD],
  );
  assert(
    revokeAudit.length === 1 &&
      revokeAudit[0].actor_id === ADMIN &&
      revokeAudit[0].reason === "Remove backup administrator access." &&
      Boolean(revokeAudit[0].correlation_id) &&
      revokeAudit[0].previous_state?.role === "admin" &&
      revokeAudit[0].new_state === null,
    "role revocation records actor, reason, correlation ID and prior state",
  );

  // Review history stays append-only even for AAL2 administrators.
  await expectError(
    () => rows("delete from public.shop_review_notes where shop_id = $1", [shop2Id]),
    /permission denied/i,
    "AAL2 administrators cannot delete shop review notes directly",
  );
  await expectError(
    () =>
      rows("delete from public.seller_review_notes where seller_profile_id = $1", [
        fourthSellerId,
      ]),
    /permission denied/i,
    "AAL2 administrators cannot delete seller review notes directly",
  );

  // After revoking the backup admin, the sole remaining administrator still cannot self-remove.
  const remainingAdmins = await rows(
    "select user_id from public.user_roles where role = 'admin'::public.app_role",
  );
  assert(
    remainingAdmins.length === 1 && remainingAdmins[0].user_id === ADMIN,
    "role revocation leaves exactly the intended administrator",
  );
  await expectError(
    () =>
      rows("delete from public.user_roles where user_id = $1 and role = 'admin'", [ADMIN]),
    /cannot remove their own admin role/i,
    "the sole remaining administrator cannot delete their own admin role",
  );

  await asUser(THIRD);
  helperState = await rows("select public.current_user_is_aal2_admin() as allowed");
  assert(
    helperState[0].allowed === false,
    "non-administrator at AAL2 is not treated as an AAL2 administrator",
  );

  console.log("\n15. Phase 3A product catalogue, RLS, RPCs, audit and asset paths");
  const P_OWNER = "55555555-5555-4555-8555-555555555555";
  const P_MANAGER = "66666666-6666-4666-8666-666666666666";
  const P_STAFF = "77777777-7777-4777-8777-777777777777";
  const P_CUSTOMER = "88888888-8888-4888-8888-888888888888";
  const P_IMAGE = "99999999-9999-4999-8999-999999999999";
  const P_IMAGE_2 = "99999999-9999-4999-8999-999999999998";
  const P_IMAGE_3 = "99999999-9999-4999-8999-999999999997";

  await asSuperuser();
  await rows(
    `insert into auth.users (id, email, raw_user_meta_data) values
      ($1, 'product-owner@example.com', '{"full_name":"Product Owner"}'::jsonb),
      ($2, 'product-manager@example.com', '{"full_name":"Product Manager"}'::jsonb),
      ($3, 'product-staff@example.com', '{"full_name":"Product Staff"}'::jsonb),
      ($4, 'product-customer@example.com', '{"full_name":"Product Customer"}'::jsonb)`,
    [P_OWNER, P_MANAGER, P_STAFF, P_CUSTOMER],
  );
  // Trusted fixtures: approved sellers for the product owner and manager. Staff
  // and customer keep only their default customer role.
  await rows(
    `insert into public.seller_profiles (user_id, business_name, business_email, seller_status) values
      ($1, 'Product Owner Store', 'product-owner@example.com', 'approved'),
      ($2, 'Product Manager Store', 'product-manager@example.com', 'approved')`,
    [P_OWNER, P_MANAGER],
  );
  // The seller_profiles trigger grants the seller role for approved profiles.

  await asUser(P_OWNER);
  let prodShop = await rows(
    `insert into public.shops (owner_id, name, slug, description, category)
     values ($1, 'Product Test Shop', 'product-test-shop', 'A shop for Phase 3A product tests.', 'home')
     returning id`,
    [P_OWNER],
  );
  const prodShopId = prodShop[0].id;
  await rows(
    `insert into public.shop_members (shop_id, user_id, member_role) values
      ($1, $2, 'manager'), ($1, $3, 'staff')`,
    [prodShopId, P_MANAGER, P_STAFF],
  );
  await asUser(ADMIN);
  await rows("select public.admin_set_shop_status($1, 'approved', 'Product fixture shop approved.')", [prodShopId]);
  await rows("select public.admin_set_shop_status($1, 'active', 'Product fixture shop active.')", [prodShopId]);

  await asUser(P_OWNER);
  let createdProduct = await rows(
    `insert into public.products (shop_id, name, description, category, price_rwf, stock_quantity, sku)
     values ($1, 'Solar Reading Lamp', 'A rechargeable solar reading lamp with a bright LED panel and USB charging port.', 'home', 15000, 8, 'lamp-001')
     returning id, status, created_by, published_at`,
    [prodShopId],
  );
  assert(
    createdProduct.length === 1 && createdProduct[0].status === 'draft' && createdProduct[0].created_by === P_OWNER,
    'approved seller creates a draft product with creator set from auth.uid()',
  );
  const productId = createdProduct[0].id;

  await expectError(
    () =>
      rows(
        `insert into public.products (shop_id, name, category, price_rwf, status) values ($1, 'Forged Status', 'home', 500, 'published')`,
        [prodShopId],
      ),
    /permission denied/i,
    'seller cannot grant product columns outside the safe insert list',
  );
  await expectError(
    () =>
      rows(
        `insert into public.products (shop_id, name, description, category, price_rwf, stock_quantity, sku)
         values ($1, 'Duplicate SKU Lamp', 'A second lamp that reuses the same SKU in the same shop.', 'home', 12000, 2, 'LAMP-001')`,
        [prodShopId],
      ),
    /duplicate key/i,
    'SKU uniqueness is enforced per shop without case sensitivity',
  );
  await expectError(
    () =>
      rows(
        `insert into public.products (shop_id, name, category, price_rwf) values ($1, 'Wrong Shop Product', 'home', 500)`,
        [shop2Id],
      ),
    /row-level security/i,
    'seller cannot create a product in another seller shop',
  );
  await expectError(
    () => rows("update public.products set status = 'published' where id = $1", [productId]),
    /permission denied/i,
    'seller cannot update protected product status directly',
  );
  await expectError(
    () => rows("delete from public.products where id = $1", [productId]),
    /permission denied/i,
    'seller cannot hard delete a product',
  );

  // The stricter product helper requires seller role, approved profile and shop management.
  let productAuth = await rows(
    `select
       public.current_user_can_manage_shop_products($1) as product_manage,
       public.current_user_can_manage_shop($1) as shop_manage,
       public.current_user_has_role('seller'::public.app_role) as is_seller`,
    [prodShopId],
  );
  assert(
    productAuth[0].product_manage === true && productAuth[0].shop_manage === true && productAuth[0].is_seller === true,
    'approved seller owner passes both product and existing shop helpers',
  );

  await asUser(P_MANAGER);
  productAuth = await rows(
    `select
       public.current_user_can_manage_shop_products($1) as product_manage,
       public.current_user_can_manage_shop($1) as shop_manage`,
    [prodShopId],
  );
  assert(
    productAuth[0].product_manage === true && productAuth[0].shop_manage === true,
    'approved seller manager can manage products in a delegated shop',
  );
  let managerProduct = await rows(
    `insert into public.products (shop_id, name, category, price_rwf, stock_quantity)
     values ($1, 'Unfinished Draft', 'home', 0, 0) returning id, status`,
    [prodShopId],
  );
  assert(
    managerProduct.length === 1 && managerProduct[0].status === 'draft',
    'delegated approved seller manager can create a draft product',
  );
  const managerProductId = managerProduct[0].id;

  await asUser(P_STAFF);
  productAuth = await rows(
    `select
       public.current_user_can_manage_shop_products($1) as product_manage,
       public.current_user_can_manage_shop($1) as shop_manage`,
    [prodShopId],
  );
  assert(
    productAuth[0].product_manage === false && productAuth[0].shop_manage === false,
    'staff member without seller approval cannot manage shop products',
  );
  await expectError(
    () =>
      rows(
        `insert into public.products (shop_id, name, category, price_rwf) values ($1, 'Staff Product', 'home', 1000)`,
        [prodShopId],
      ),
    /row-level security/i,
    'staff cannot create products',
  );

  await asUser(P_CUSTOMER);
  await expectError(
    () =>
      rows(
        `insert into public.products (shop_id, name, category, price_rwf) values ($1, 'Customer Product', 'home', 1000)`,
        [prodShopId],
      ),
    /row-level security/i,
    'unrelated authenticated customer cannot create products',
  );
  let hiddenProducts = await rows("select id from public.products where id = $1", [productId]);
  assert(hiddenProducts.length === 0, 'unrelated authenticated customer cannot read a draft product');

  await asAnon();
  await expectError(
    () => rows("select public.publish_product($1)", [productId]),
    /permission denied/i,
    'anon cannot execute product status RPCs',
  );
  await expectError(
    () => rows("select public.current_user_can_manage_shop_products($1)", [prodShopId]),
    /permission denied/i,
    'anon cannot execute self-scoped product authorization helper',
  );

  console.log("\n16. Phase 3A product images, private asset paths and status workflow");
  const ownerImagePath = `${P_OWNER}/${prodShopId}/${productId}/${P_IMAGE}.png`;
  const managerImagePath = `${P_MANAGER}/${prodShopId}/${productId}/${P_IMAGE_2}.jpg`;
  const managerDraftImagePath = `${P_MANAGER}/${prodShopId}/${managerProductId}/${P_IMAGE_3}.webp`;

  await asUser(P_OWNER);
  let createdImage = await rows(
    `insert into public.product_images (product_id, object_path, alt_text, position)
     values ($1, $2, 'Solar lamp on a desk', 0)
     returning id, uploaded_by, object_path`,
    [productId, ownerImagePath],
  );
  assert(
    createdImage.length === 1 && createdImage[0].uploaded_by === P_OWNER && createdImage[0].object_path === ownerImagePath,
    'owner can attach a private object path and uploader comes from auth.uid()',
  );
  await expectError(
    () =>
      rows(
        `insert into public.product_images (product_id, object_path)
         values ($1, $2)`,
        [productId, `${P_MANAGER}/${prodShopId}/${productId}/${P_IMAGE_2}.jpg`],
      ),
    /row-level security|uploader id/i,
    'owner cannot attach an image inside another user uploader folder',
  );
  await expectError(
    () =>
      rows(
        `insert into public.product_images (product_id, object_path)
         values ($1, $2)`,
        [productId, `${P_OWNER}/${prodShopId}/${productId}/../escape.png`],
      ),
    /check constraint|invalid format/i,
    'product image paths reject traversal and malformed values',
  );
  await expectError(
    () =>
      rows(
        `insert into public.product_images (product_id, object_path)
         values ($1, $2)`,
        [productId, `${P_OWNER}/${shop2Id}/${productId}/${P_IMAGE_3}.png`],
      ),
    /does not match the product shop/i,
    'product image path must match the product shop id',
  );

  await asUser(P_MANAGER);
  let managerImage = await rows(
    `insert into public.product_images (product_id, object_path, alt_text, position)
     values ($1, $2, 'Side view of the lamp', 1)
     returning id, uploaded_by`,
    [productId, managerImagePath],
  );
  assert(
    managerImage.length === 1 && managerImage[0].uploaded_by === P_MANAGER,
    'delegated manager can attach an image in their own uploader folder',
  );
  await rows(
    `insert into public.product_images (product_id, object_path)
     values ($1, $2)`,
    [managerProductId, managerDraftImagePath],
  );
  let updatedImage = await rows(
    "update public.product_images set alt_text = 'Updated manager alt text' where object_path = $1 returning alt_text",
    [managerImagePath],
  );
  assert(
    updatedImage.length === 1 && updatedImage[0].alt_text === 'Updated manager alt text',
    'manager can update safe image metadata',
  );

  await asUser(P_STAFF);
  let staffImages = await rows("select id from public.product_images where product_id = $1", [productId]);
  assert(staffImages.length === 2, 'staff member can read product images of their shop');
  const staffImageUpdate = await rows(
    "update public.product_images set alt_text = 'Staff edit' where product_id = $1 returning id",
    [productId],
  );
  assert(staffImageUpdate.length === 0, 'staff member cannot update product image metadata');

  await asUser(P_MANAGER);
  await expectError(
    () => rows("select public.publish_product($1)", [managerProductId]),
    /description of at least 20|price in RWF/i,
    'publish RPC rejects an incomplete product draft',
  );
  await asUser(P_CUSTOMER);
  await expectError(
    () =>
      rows(
        `insert into public.product_images (product_id, object_path)
         values ($1, $2)`,
        [productId, `${P_CUSTOMER}/${prodShopId}/${productId}/${P_IMAGE_3}.png`],
      ),
    /row-level security/i,
    'unrelated customer cannot attach product images',
  );

  // Before publishing, the draft and its images are not public.
  await asAnon();
  let anonProducts = await rows("select id from public.products where id = $1", [productId]);
  assert(anonProducts.length === 0, 'anon cannot read a draft product');
  let anonImages = await rows("select id from public.product_images where product_id = $1", [productId]);
  assert(anonImages.length === 0, 'anon cannot read draft product images');
  let assetPublic = await rows("select public.product_asset_is_public($1) as visible", [ownerImagePath]);
  assert(assetPublic[0].visible === false, 'private asset helper denies signing for draft products');

  await asUser(P_OWNER);
  let published = await rows("select (public.publish_product($1)).status as status", [productId]);
  let publishedRow = await rows("select status, published_at from public.products where id = $1", [productId]);
  assert(
    published[0].status === 'published' && publishedRow[0].status === 'published' && publishedRow[0].published_at !== null,
    'owner publishes a complete product with at least one image',
  );
  await expectError(
    () => rows("select public.publish_product($1)", [productId]),
    /Only draft or archived products/i,
    'published product cannot be published again',
  );
  await expectError(
    () => rows("update public.products set name = 'x' where id = $1", [productId]),
    /check constraint|violates/i,
    'published product cannot be edited into an invalid name',
  );
  let noImageProduct = await rows(
    `insert into public.products (shop_id, name, description, category, price_rwf, stock_quantity)
     values ($1, 'Lamp Without Photo', 'A complete description but no image attached yet.', 'home', 7000, 3)
     returning id`,
    [prodShopId],
  );
  await expectError(
    () => rows("select public.publish_product($1)", [noImageProduct[0].id]),
    /at least one product image/i,
    'publish RPC requires at least one product image',
  );
  await expectError(
    () => rows("update public.products set price_rwf = -1 where id = $1", [noImageProduct[0].id]),
    /check constraint|violates/i,
    'product price cannot be negative',
  );
  await expectError(
    () => rows("update public.products set stock_quantity = -1 where id = $1", [noImageProduct[0].id]),
    /check constraint|violates/i,
    'product stock cannot be negative',
  );
  await expectError(
    () => rows("update public.products set category = 'not-a-category' where id = $1", [noImageProduct[0].id]),
    /check constraint|violates/i,
    'product category must match the marketplace category list',
  );

  await asUser(P_MANAGER);
  const duplicateManagerInsert = await rows(
    `insert into public.products (shop_id, name, category, price_rwf)
     values ($1, 'Manager Extra Draft', 'home', 100) returning id`,
    [prodShopId],
  );
  assert(duplicateManagerInsert.length === 1, 'approved seller manager can create another draft');
  await expectError(
    () => rows("select public.publish_product($1)", [duplicateManagerInsert[0].id]),
    /description of at least 20/i,
    'publish RPC rejects a missing description',
  );

  // Public read and signed URL policy helper for published products.
  await asAnon();
  anonProducts = await rows("select id from public.products where id = $1", [productId]);
  assert(anonProducts.length === 1, 'anon can read a published product of an active shop');
  anonImages = await rows("select id from public.product_images where product_id = $1", [productId]);
  assert(anonImages.length === 2, 'anon can read images of a published product');
  assetPublic = await rows("select public.product_asset_is_public($1) as visible", [ownerImagePath]);
  assert(assetPublic[0].visible === true, 'asset helper allows public signing for published product images');
  assetPublic = await rows("select public.product_asset_is_public($1) as visible", [managerDraftImagePath]);
  assert(assetPublic[0].visible === false, 'asset helper denies public signing for draft product images');
  await expectError(
    () => rows("select public.current_user_can_view_product_asset($1)", [ownerImagePath]),
    /permission denied/i,
    'anon cannot execute member-only product asset helper',
  );
  await expectError(
    () => rows("insert into public.products (shop_id, name, category, price_rwf) values ($1, 'Anon Product', 'home', 1000)", [prodShopId]),
    /permission denied/i,
    'anon cannot insert products',
  );

  await asUser(P_CUSTOMER);
  anonProducts = await rows("select id from public.products where id = $1", [productId]);
  assert(anonProducts.length === 1, 'authenticated visitors can read published products');
  let viewAsset = await rows("select public.current_user_can_view_product_asset($1) as visible", [ownerImagePath]);
  assert(viewAsset[0].visible === false, 'unrelated customer cannot view private asset paths');

  await asUser(P_STAFF);
  viewAsset = await rows("select public.current_user_can_view_product_asset($1) as visible", [ownerImagePath]);
  assert(viewAsset[0].visible === true, 'shop staff can view product image assets');
  let uploadAsset = await rows("select public.current_user_can_upload_product_asset($1) as allowed", [ownerImagePath]);
  assert(uploadAsset[0].allowed === false, 'shop staff cannot upload product image assets');
  await expectError(
    () =>
      rows(
        `insert into public.product_images (product_id, object_path)
         values ($1, $2)`,
        [productId, `${P_STAFF}/${prodShopId}/${productId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`],
      ),
    /row-level security/i,
    'shop staff cannot attach product images',
  );
  const staffDelete = await rows(
    "delete from public.product_images where object_path = $1 returning id",
    [ownerImagePath],
  );
  assert(staffDelete.length === 0, 'shop staff cannot delete product images');

  await asUser(P_MANAGER);
  uploadAsset = await rows(
    "select public.current_user_can_upload_product_asset($1) as allowed, public.current_user_can_delete_product_asset($2) as can_delete",
    [managerImagePath, ownerImagePath],
  );
  assert(
    uploadAsset[0].allowed === true && uploadAsset[0].can_delete === true,
    'approved manager can upload in own folder and delete shop product images',
  );
  uploadAsset = await rows(
    "select public.current_user_can_upload_product_asset($1) as allowed",
    [ownerImagePath],
  );
  assert(uploadAsset[0].allowed === false, 'manager cannot upload inside another uploader folder');

  // Admin moderation: AAL2, reason 5-500 chars, suspend and restore.
  await asUserAtAal1(ADMIN);
  await expectError(
    () => rows("select public.admin_suspend_product($1, 'Moderation reason valid')", [productId]),
    /AAL2|Multi-factor/i,
    'AAL1 admin cannot suspend a product',
  );
  await asUser(ADMIN);
  await expectError(
    () => rows("select public.admin_suspend_product($1, null)", [productId]),
    /reason between 5 and 500/i,
    'admin product suspension requires a reason',
  );
  await expectError(
    () => rows("select public.admin_suspend_product($1, $2)", [productId, 'x'.repeat(501)]),
    /reason between 5 and 500/i,
    'admin product suspension rejects a reason longer than 500 characters',
  );
  await expectError(
    () => rows("select public.admin_suspend_product($1, 'no')", [productId]),
    /reason between 5 and 500/i,
    'admin product suspension rejects a short reason',
  );
  await rows("select public.admin_suspend_product($1, 'Customer safety complaint under review.')", [productId]);
  let productRow = await rows(
    "select status, suspended_from_status, suspension_reason, suspended_by, suspended_at from public.products where id = $1",
    [productId],
  );
  assert(
    productRow[0].status === 'suspended' &&
      productRow[0].suspended_from_status === 'published' &&
      productRow[0].suspension_reason === 'Customer safety complaint under review.' &&
      productRow[0].suspended_by === ADMIN &&
      productRow[0].suspended_at !== null,
    'admin can suspend a published product with actor and reason recorded',
  );
  await expectError(
    () => rows("select public.admin_suspend_product($1, 'Suspend it again with reason.')", [productId]),
    /already suspended/i,
    'admin cannot suspend an already suspended product',
  );

  await asAnon();
  assert(
    (await rows("select id from public.products where id = $1", [productId])).length === 0,
    'suspended product is hidden from anon',
  );
  assert(
    (await rows("select id from public.product_images where product_id = $1", [productId])).length === 0,
    'images of a suspended product are hidden from anon',
  );
  assetPublic = await rows("select public.product_asset_is_public($1) as visible", [ownerImagePath]);
  assert(assetPublic[0].visible === false, 'asset helper denies public signing for suspended products');

  await asUser(P_OWNER);
  let suspendedUpdate = await rows(
    "update public.products set name = 'Owner Edit While Suspended' where id = $1 returning id",
    [productId],
  );
  assert(suspendedUpdate.length === 0, 'seller cannot update a suspended product');
  await expectError(
    () => rows("select public.publish_product($1)", [productId]),
    /Suspended products cannot be changed/i,
    'seller cannot publish a suspended product',
  );
  await expectError(
    () => rows("select public.archive_product($1)", [productId]),
    /Suspended products cannot be changed/i,
    'seller cannot archive a suspended product',
  );
  await expectError(
    () =>
      rows(
        `insert into public.product_images (product_id, object_path)
         values ($1, $2)`,
        [productId, `${P_OWNER}/${prodShopId}/${productId}/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.png`],
      ),
    /row-level security/i,
    'seller cannot attach images to a suspended product',
  );
  const suspendedImageDelete = await rows(
    "delete from public.product_images where object_path = $1 returning id",
    [ownerImagePath],
  );
  assert(suspendedImageDelete.length === 0, 'seller cannot delete images of a suspended product');

  await asUser(ADMIN);
  await expectError(
    () => rows("select public.admin_restore_product($1, null)", [productId]),
    /reason between 5 and 500/i,
    'admin product restoration requires a reason',
  );
  await expectError(
    () => rows("select public.admin_restore_product($1, 'bad')", [productId]),
    /reason between 5 and 500/i,
    'admin product restoration rejects a short reason',
  );
  let restoredStock = await rows(
    "select (public.admin_restore_product($1, 'Complaint reviewed and cleared.')).status as status",
    [productId],
  );
  assert(restoredStock[0].status === 'published', 'admin restoration returns a suspended product to its prior published status');
  productRow = await rows(
    "select suspended_from_status, suspension_reason, suspended_by, suspended_at from public.products where id = $1",
    [productId],
  );
  assert(
    productRow[0].suspended_from_status === null &&
      productRow[0].suspension_reason === null &&
      productRow[0].suspended_by === null &&
      productRow[0].suspended_at === null,
    'restoration clears suspension fields',
  );
  await asAnon();
  assert(
    (await rows("select id from public.products where id = $1", [productId])).length === 1,
    'restored published product is public again',
  );

  // Shop suspension hides published products, even when the product itself is published.
  await asUser(ADMIN);
  await rows("select public.admin_set_shop_status($1, 'suspended', 'Shop compliance review in progress.')", [prodShopId]);
  await asAnon();
  assert(
    (await rows("select id from public.products where id = $1", [productId])).length === 0,
    'product of a suspended shop is hidden from anon even when published',
  );
  assetPublic = await rows("select public.product_asset_is_public($1) as visible", [ownerImagePath]);
  assert(assetPublic[0].visible === false, 'asset helper denies public signing while the shop is suspended');
  await asUser(ADMIN);
  await rows("select public.admin_set_shop_status($1, 'active', 'Shop compliance review cleared.')", [prodShopId]);

  // Archive workflow and last-image protection.
  await asUser(P_STAFF);
  await expectError(
    () => rows("select public.archive_product($1)", [productId]),
    /Not authorized to manage this product/i,
    'staff cannot archive a product',
  );
  await asUser(P_OWNER);
  let archived = await rows(
    "select (public.archive_product($1)).status as status",
    [productId],
  );
  const archivedRow = await rows("select status, archived_at from public.products where id = $1", [productId]);
  assert(
    archived[0].status === 'archived' && archivedRow[0].status === 'archived' && archivedRow[0].archived_at !== null,
    'owner archives a published product through the RPC',
  );
  await asAnon();
  assert(
    (await rows("select id from public.products where id = $1", [productId])).length === 0,
    'archived product is hidden from anon',
  );
  await asUser(P_OWNER);
  await rows("select public.publish_product($1)", [productId]);
  productRow = await rows("select status, archived_at from public.products where id = $1", [productId]);
  assert(
    productRow[0].status === 'published' && productRow[0].archived_at === null,
    'archived product can be republished after review',
  );
  await rows("delete from public.product_images where object_path = $1", [managerImagePath]);
  const remainingImages = await rows("select id from public.product_images where product_id = $1", [productId]);
  assert(remainingImages.length === 1, 'owner can remove one of two images from a published product');
  await expectError(
    () => rows("delete from public.product_images where object_path = $1", [ownerImagePath]),
    /must keep at least one image/i,
    'published product cannot lose its last image',
  );
  await rows(
    `insert into public.product_images (product_id, object_path, alt_text, position)
     values ($1, $2, 'Replacement image', 1)`,
    [productId, `${P_OWNER}/${prodShopId}/${productId}/${P_IMAGE_2}.webp`],
  );

  // Audit trail: creation and every status change, with actor and correlation.
  await asSuperuser();
  const productAudit = await rows(
    `select action, actor_id, reason, correlation_id, previous_state, new_state, metadata
     from public.audit_logs
     where entity_type = 'product' and entity_id = $1
     order by created_at, action`,
    [productId],
  );
  const productActions = productAudit.map((entry) => entry.action);
  for (const expectedAction of [
    'product.created',
    'product.published',
    'product.suspended',
    'product.restored',
    'product.archived',
  ]) {
    assert(productActions.includes(expectedAction), `product audit includes ${expectedAction}`);
  }
  assert(
    productAudit.every((entry) => entry.correlation_id !== null),
    'every product audit row has a correlation id',
  );
  const suspendAudit = productAudit.find((entry) => entry.action === 'product.suspended');
  const restoreAudit = productAudit.find((entry) => entry.action === 'product.restored');
  assert(
    suspendAudit?.actor_id === ADMIN &&
      suspendAudit?.reason === 'Customer safety complaint under review.' &&
      suspendAudit?.previous_state?.status === 'published' &&
      suspendAudit?.new_state?.status === 'suspended',
    'suspension audit records actor, reason and previous/new state',
  );
  assert(
    restoreAudit?.actor_id === ADMIN &&
      restoreAudit?.reason === 'Complaint reviewed and cleared.' &&
      restoreAudit?.previous_state?.status === 'suspended' &&
      restoreAudit?.new_state?.status === 'published',
    'restoration audit records actor, reason and previous/new state',
  );
  const publishedAudit = productAudit.find((entry) => entry.action === 'product.published');
  assert(
    publishedAudit?.actor_id === P_OWNER && Boolean(publishedAudit?.metadata?.from),
    'publish audit records the seller actor and transition metadata',
  );
  await asUser(ADMIN);
  await expectError(
    () => rows("update public.audit_logs set action = 'tampered' where entity_type = 'product'"),
    /permission denied/i,
    'product audit rows cannot be modified',
  );
  await expectError(
    () => rows("delete from public.audit_logs where entity_type = 'product'"),
    /permission denied/i,
    'product audit rows cannot be deleted',
  );

  console.log("\n17. Phase 4 cart, checkout, cancellation and seller fulfilment");

  await asUser(P_CUSTOMER);
  // cart lifecycle
  let ci = await rows("select * from public.add_to_cart($1, 2) as id", [productId]);
  assert(ci.length === 1, "customer can add a published product to cart");
  let cartRow = await rows("select quantity from public.cart_items where product_id = $1", [productId]);
  // cart_items is RLS-scoped; use superuser to inspect
  await asSuperuser();
  cartRow = await rows("select quantity from public.cart_items where product_id = $1", [productId]);
  assert(cartRow.length === 1 && cartRow[0].quantity === 2, "cart item stores requested quantity");
  await asUser(P_CUSTOMER);
  await rows("select * from public.update_cart_item($1, 4)", [productId]);
  await asSuperuser();
  cartRow = await rows("select quantity from public.cart_items where product_id = $1", [productId]);
  assert(cartRow[0].quantity === 4, "customer can update cart item quantity");
  await asUser(P_CUSTOMER);
  await rows("select * from public.update_cart_item($1, 0)", [productId]);
  await asSuperuser();
  cartRow = await rows("select quantity from public.cart_items where product_id = $1", [productId]);
  assert(cartRow.length === 0, "setting quantity to zero removes the cart item");

  // checkout flow
  await asUser(P_CUSTOMER);
  await rows("select * from public.add_to_cart($1, 2)", [productId]);
  const idem = "11111111-2222-3333-4444-555555555555";
  let beforeStock = await rows("select stock_quantity from public.products where id = $1", [productId]);
  // need superuser to read stock (customer can read published product, ok)
  await asUser(P_CUSTOMER);
  beforeStock = await rows("select stock_quantity from public.products where id = $1", [productId]);
  const before = beforeStock[0].stock_quantity;

  await asUser(P_CUSTOMER);
  let checked = await rows(
    "select * from public.checkout($1::uuid, 'Product Customer', 'product-customer@example.com', null, 'KG 123 St, Kigali', null)",
    [idem],
  );
  assert(checked.length === 1, "checkout creates an order");
  const orderId = checked[0].id;
  assert(checked[0].status === "pending", "new order starts as pending");
  assert(checked[0].payment_status === "unpaid", "new order is unpaid (payments deferred)");

  // stock decremented
  await asUser(P_CUSTOMER);
  let afterStock = await rows("select stock_quantity from public.products where id = $1", [productId]);
  assert(afterStock[0].stock_quantity === before - 2, "checkout decrements product stock");

  // idempotency: same key returns same order, no duplicate
  let again = await rows(
    "select * from public.checkout($1::uuid, 'Product Customer', 'product-customer@example.com', null, 'KG 123 St, Kigali', null)",
    [idem],
  );
  assert(again.length === 1 && again[0].id === orderId, "idempotent checkout returns the existing order");

  // seller can read and fulfil the order
  await asUser(P_OWNER);
  let sellerOrders = await rows("select id, status from public.orders where id = $1", [orderId]);
  assert(sellerOrders.length === 1, "seller can read orders for their shop");
  let fulfilled = await rows("select * from public.seller_update_order_status($1, 'confirmed') as status", [orderId]);
  assert(fulfilled[0].status === "confirmed", "seller can confirm an order");

  // customer cancellation restores stock
  await asUser(P_CUSTOMER);
  let cancelled = await rows("select * from public.cancel_order($1, 'Changed my mind') as status", [orderId]);
  assert(cancelled[0].status === "cancelled", "customer can cancel a confirmed order");
  await asUser(P_CUSTOMER);
  let c4restoredStock = await rows("select stock_quantity from public.products where id = $1", [productId]);
  assert(c4restoredStock[0].stock_quantity === before, "cancellation restores reserved stock");
  await expectError(
    () => rows("select * from public.cancel_order($1, 'again')", [orderId]),
    /cannot be cancelled/i,
    "cancelled order cannot be cancelled twice (no double stock restore)",
  );

  // customer privacy: unrelated customer cannot read the order
  await asUser(P_STAFF);
  // P_STAFF has no seller role; should not see order
  let otherView = await rows("select id from public.orders where id = $1", [orderId]);
  assert(otherView.length === 0, "unrelated user cannot read another customer's order");

  // anon cannot execute cart/order RPCs
  await asAnon();
  await expectError(() => rows("select * from public.add_to_cart($1, 1)", [productId]), /permission denied/i, "anon cannot add to cart");
  await expectError(() => rows("select * from public.checkout('00000000-0000-0000-0000-000000000000'::uuid, 'x', 'x@x.com', null, 'address here', null)"), /permission denied|Authentication/i, "anon cannot checkout");

  // admin can read all orders
  await asUser(ADMIN);
  let adminOrders = await rows("select id from public.orders where id = $1", [orderId]);
  assert(adminOrders.length === 1, "admin can read all orders");

  await asSuperuser();

  console.log("\n18. Phase 5 seller business tools: subscriptions, quotas, sponsored, analytics, commissions");

  await asSuperuser();
  let planRows = await rows(
    `insert into public.subscription_plans (code, name, price_rwf, product_limit, theme_tier, sponsored_allowed, commission_rate_bp)
     values ('test-plan', 'Test Plan', 5000, 5, 'premium', true, 750)
     returning id`,
  );
  const planId = planRows[0].id;

  // seller profile id for P_OWNER
  let spRows = await rows("select id from public.seller_profiles where user_id = $1", [P_OWNER]);
  const sellerProfileId = spRows[0].id;

  const entitlements = async (id) => (await rows("select public.shop_entitlements($1) as plan", [id]))[0].plan;
  const font = async () => (await rows("select public.storefront_font($1) as font", [prodShopId]))[0].font;
  const requestPlacement = (product = null) => rows(
    "select * from public.request_sponsored_listing($1, $2, 'Plan eligibility', now(), now() + interval '1 day')",
    [prodShopId, product],
  );
  const makeShop = (slug, family) => rows(
    `insert into public.shops (owner_id, name, slug, description, category, font_family)
     values ($1, 'Plan test shop', $2, 'Testing plan based storefront options.', 'home', $3) returning id`,
    [P_OWNER, slug, family],
  );
  await asAnon();
  await expectError(() => entitlements(prodShopId), /permission denied/i, "anonymous visitors cannot read plan usage");
  await asUser(P_CUSTOMER);
  await expectError(() => entitlements(prodShopId), /access denied/i, "other users cannot read shop entitlements");
  await expectError(() => rows("select public.effective_seller_plan($1)", [P_OWNER]), /permission denied/i, "owner plan helper stays private");
  await asUser(P_OWNER);
  const basic = await entitlements(prodShopId);
  assert(!basic.premium && !basic.sponsored && basic.limit === 10, "no subscription gives standard entitlements");
  await expectError(() => makeShop("plan-test-blocked", "inter"), /premium plan required/i, "free seller cannot create a custom font shop");
  const [basicShop] = await makeShop("plan-test-basic", "manrope");
  await expectError(()=>rows("update public.shops set store_layout='gallery' where id=$1",[basicShop.id]),/premium plan/i,"free seller cannot set premium layout");
  await expectError(()=>rows("update public.shops set announcement='Try this' where id=$1",[basicShop.id]),/premium plan/i,"free seller cannot set announcement");
  await expectError(()=>rows("update public.shops set domestic_fee=-1 where id=$1",[basicShop.id]),/check constraint/i,"negative shipping price rejected");
  await rows("update public.shops set domestic_fee=0,international_fee=200 where id=$1",[basicShop.id]);
  await expectError(() => rows("update public.shops set font_family = 'playfair' where id = $1", [basicShop.id]),
    /premium plan required/i, "free seller cannot set custom fonts through an update");
  await expectError(() => requestPlacement(), /plan does not allow/i, "free seller cannot request sponsorship");
  await expectError(() => rows("insert into public.sponsored_listings (shop_id, status) values ($1, 'approved')", [prodShopId]),
    /permission denied/i, "direct sponsored inserts cannot bypass review");
  await expectError(() => rows("update public.sponsored_listings set status = 'approved' where shop_id = $1", [prodShopId]),
    /permission denied/i, "direct sponsored approvals are forbidden");

  await asUser(ADMIN);
  let subRows = await rows(
    "select * from public.admin_assign_subscription($1, $2, now(), now() + interval '30 days')",
    [sellerProfileId, planId],
  );
  assert(subRows.length === 1 && subRows[0].status === "active", "admin can assign a subscription to a seller");

  // seller reads own subscription
  await asUser(P_OWNER);
  let mySubs = await rows("select id, status from public.seller_subscriptions where seller_profile_id = $1", [sellerProfileId]);
  assert(mySubs.length >= 1, "seller can read own subscription");

  const paid = await entitlements(prodShopId);
  assert(paid.name === "Test Plan" && paid.limit === 5 && paid.used === 4 && paid.premium && paid.sponsored, "plan includes all current products and paid benefits");
  assert((await entitlements(null)).premium, "new shop form resolves caller plan");
  const [customShop] = await makeShop("plan-test-custom", "inter");
  await rows("update public.shops set store_layout='gallery',announcement='Welcome' where id=$1",[customShop.id]);
  assert((await rows("select store_layout from public.shops where id=$1",[customShop.id]))[0].store_layout==="gallery","premium seller saves gallery layout");
  await expectError(()=>rows("update public.shops set store_layout='unsafe' where id=$1",[customShop.id]),/check constraint/i,"reject unknown storefront layout");
  await expectError(()=>rows("update public.shops set announcement=repeat('a',121) where id=$1",[customShop.id]),/check constraint/i,"announcement length constrained");
  assert((await entitlements(customShop.id)).used === 0, "shop counts are independent");
  await rows("update public.shops set font_family = 'dm-sans' where id = $1", [basicShop.id]);
  await expectError(() => requestPlacement("11111111-2222-4333-8444-555555555555"), /must belong/i, "invalid sponsored product is rejected");
  const [pendingPlacement] = await requestPlacement();
  await asUser(P_MANAGER);
  assert((await entitlements(prodShopId)).premium && !(await entitlements(null)).premium,
    "manager uses shop owner benefits only for managed shop");
  await asSuperuser();
  await rows("update public.shops set font_family = 'playfair' where id = $1", [prodShopId]);
  await asAnon();
  assert(await font() === "playfair", "public shop displays entitled custom font");
  assert((await rows("select public.storefront_font($1) as font", [customShop.id]))[0].font === null, "private shop font stays hidden");
  await asSuperuser();
  for (const interval of ["interval '1 day'", "-interval '2 days'"]) {
    await rows(`update public.seller_subscriptions set starts_at = now() + ${interval},
      ends_at = now() + ${interval} + interval '1 day' where id = $1`, [subRows[0].id]);
    await asUser(P_OWNER);
    const inactive = await entitlements(prodShopId);
    assert(!inactive.premium && !inactive.sponsored && inactive.limit === 10, "future or expired plan gives no paid benefits");
    await expectError(() => requestPlacement(), /plan does not allow/i, "ineligible dates block sponsored requests");
    await asSuperuser();
  }
  await rows("update public.seller_subscriptions set starts_at = now(), ends_at = now() + interval '30 days' where id = $1", [subRows[0].id]);
  await rows("update public.subscription_plans set is_active = false where id = $1", [planId]);
  await asUser(P_OWNER);
  assert((await entitlements(prodShopId)).name === "Free" && await font() === "manrope",
    "disabled plans do not enable paid features");
  await asSuperuser();
  await rows("update public.subscription_plans set is_active = true, sponsored_allowed = false where id = $1", [planId]);
  await asUser(P_OWNER);
  assert((await entitlements(prodShopId)).premium, "font eligibility is independent of sponsorship");
  await expectError(() => requestPlacement(), /plan does not allow/i, "premium fonts alone do not grant sponsorship");
  await asSuperuser();
  await rows("update public.subscription_plans set sponsored_allowed = true, theme_tier = 'standard' where id = $1", [planId]);
  await asUser(P_OWNER);
  assert((await entitlements(prodShopId)).sponsored && await font() === "manrope",
    "sponsorship alone does not grant premium fonts");
  await asSuperuser();
  await rows("update public.subscription_plans set theme_tier = 'premium' where id = $1", [planId]);
  // The shop has four products and its plan permits five.
  await asUser(P_OWNER);
  let p2 = await rows(
    `insert into public.products (shop_id, name, description, category, price_rwf, stock_quantity)
     values ($1, 'Second Product', 'A second test product with enough description text here.', 'home', 5000, 3)
     returning id`,
    [prodShopId],
  );
  assert(p2.length === 1, "seller can add a product within quota");
  await expectError(
    () =>
      rows(
        `insert into public.products (shop_id, name, description, category, price_rwf, stock_quantity)
         values ($1, 'Third Product', 'A third test product with enough description text here.', 'home', 5000, 3)`,
        [prodShopId],
      ),
    /quota exceeded/i,
    "product insert beyond quota is rejected server-side",
  );

  // sponsored listing request + admin review
  await asUser(P_OWNER);
  let spReq = await rows(
    "select * from public.request_sponsored_listing($1, $2, 'Spring spotlight', now() + interval '1 day', now() + interval '10 days')",
    [prodShopId, productId],
  );
  assert(spReq.length === 1 && spReq[0].status === "pending", "seller can request a sponsored listing");
  const sponsoredId = spReq[0].id;

  await asUser(ADMIN);
  let s5reviewed = await rows(
    "select * from public.admin_review_sponsored($1, 'approved', 'Looks good')",
    [sponsoredId],
  );
  assert(s5reviewed[0].status === "approved", "admin can approve a sponsored listing");

  // analytics events
  await asAnon();
  await rows("select public.record_shop_visit($1)", [prodShopId]);
  await rows("select public.record_product_view($1)", [productId]);
  await asUser(P_OWNER);
  let visits = await rows("select count(*)::int as c from public.shop_visits where shop_id = $1", [prodShopId]);
  assert(visits[0].c >= 1, "shop visit is recorded");
  let pviews = await rows("select count(*)::int as c from public.product_views where product_id = $1", [productId]);
  assert(pviews[0].c >= 1, "product view is recorded");

  // Delivery writes the ledger before the explicit retry RPC is ever called.
  await asUser(P_CUSTOMER);
  await rows("select public.add_to_cart($1, 1)", [productId]);
  const idem2 = "22222222-3333-4444-5555-666666666666";
  let o2 = await rows(
    "select * from public.checkout($1::uuid, 'Product Customer', 'product-customer@example.com', null, 'KG 123 St, Kigali', null)",
    [idem2],
  );
  // checkout returns setof; use rows already expanded? It returned composite earlier; but section17 used select * from. Here use select *
  // (handled below)
  const orderId2 = o2[0]?.id ?? o2[0]?.checkout?.split(",")[0]?.replace("(", "");
  // deliver the order
  await asUser(P_OWNER);
  await rows("select * from public.seller_update_order_status($1, 'confirmed')", [orderId2]);
  await rows("select * from public.seller_update_order_status($1, 'processing')", [orderId2]);
  await rows("select * from public.seller_update_order_status($1, 'shipped')", [orderId2]);
  const ledger = (id) => rows("select * from public.commission_records where order_id = $1", [id]);
  const retryCommission = (id) => rows("select * from public.record_commission_for_order($1)", [id]);
  assert(!(await ledger(orderId)).length && !(await ledger(orderId2)).length,
    "cancelled and shipped orders have no commissions");
  await expectError(() => retryCommission(orderId2), /only for delivered/i, "cannot record before delivery");
  await expectError(() => retryCommission(orderId), /only for delivered/i, "cannot commission cancelled orders");
  await expectError(() => rows("select public.write_delivery_commission(null::public.orders)"),
    /permission denied/i, "clients cannot supply forged commission snapshots");
  const [triggerGrant] = await rows("select has_function_privilege(current_user, 'public.record_delivery_commission()', 'execute') as allowed");
  assert(!triggerGrant.allowed, "trigger function is not executable by clients");
  // Simulate a ledger failure only in the isolated PGlite test database.
  await asSuperuser();
  await db.exec("alter table public.commission_records add constraint test_ledger_failure check (false) not valid");
  await asUser(P_OWNER);
  await expectError(() => rows("select * from public.seller_update_order_status($1, 'delivered')", [orderId2]),
    /test_ledger_failure/i, "ledger failure propagates to the delivery transaction");
  const [rolledBack] = await rows("select status from public.orders where id = $1", [orderId2]);
  assert(rolledBack.status === "shipped" && !(await ledger(orderId2)).length, "failed commission rolls back delivery");
  await asSuperuser();
  await db.exec("alter table public.commission_records drop constraint test_ledger_failure");
  await asUser(P_OWNER);
  await rows("select * from public.seller_update_order_status($1, 'delivered')", [orderId2]);
  const automatic = await ledger(orderId2);
  assert(automatic[0]?.currency==="RWF", "legacy commission keeps RWF denomination");
  assert(automatic.length === 1 && automatic[0].status === "pending", "delivery automatically records one pending commission");
  const gross = o2[0].total_rwf;
  const fee = Math.floor(gross * 750 / 10000);
  assert(automatic[0].shop_id === prodShopId && automatic[0].commission_rate_bp === 750 &&
    automatic[0].gross_amount_rwf === gross && automatic[0].commission_amount_rwf === fee &&
    automatic[0].seller_earning_rwf === gross - fee, "delivery snapshots the seller plan, gross, fee and net");
  let comm = await rows("select * from public.record_commission_for_order($1)", [orderId2]);
  assert(comm.length === 1, "commission record is created for a delivered order");
  // idempotency
  let comm2 = await rows("select * from public.record_commission_for_order($1)", [orderId2]);
  assert(comm2[0].id === comm[0].id, "commission recording is idempotent");
  assert(comm[0].id === automatic[0].id && (await ledger(orderId2)).length === 1, "retries reuse automatic commission");
  await asAnon();
  await expectError(() => retryCommission(orderId2), /permission denied/i, "anonymous commission RPC blocked");
  for (const [actor, label] of [[P_CUSTOMER, "buyer"], [P_STAFF, "staff"], [OWNER, "unrelated seller"], [ADMIN, "AAL1 admin"]]) {
    await asUserAtAal1(actor);
    await expectError(() => retryCommission(orderId2), /commission access denied/i, label + " cannot retrieve commission via RPC");
    assert(!(await ledger(orderId2)).length, label + " cannot read ledger directly");
  }
  await asUser(P_MANAGER);
  assert((await retryCommission(orderId2))[0].id === automatic[0].id, "shop manager may retry own shop commission");
  // seller can read own commission
  await asUser(P_OWNER);
  let myComm = await rows("select id from public.commission_records where order_id = $1", [orderId2]);
  assert(myComm.length === 1, "seller can read own commission record");

  // privacy: P_STAFF (no seller role) cannot read seller's subscription
  await asUser(P_STAFF);
  let otherSub = await rows("select id from public.seller_subscriptions where seller_profile_id = $1", [sellerProfileId]);
  assert(otherSub.length === 0, "unrelated user cannot read another seller's subscription");

  // admin cancel subscription
  await asUser(ADMIN);
  let cancelledSub = await rows("select * from public.admin_cancel_subscription($1, 'test cancel')", [subRows[0].id]);
  assert(cancelledSub[0].status === "cancelled", "admin can cancel a subscription");
  await expectError(() => rows("select public.admin_review_sponsored($1, 'approved', 'After cancellation')", [pendingPlacement.id]),
    /plan does not allow/i, "approval rechecks eligibility after cancellation");
  await rows("select public.admin_review_sponsored($1, 'rejected', 'Plan ended')", [pendingPlacement.id]);
  assert(await font() === "manrope", "cancelled plan falls back to Manrope");
  assert((await retryCommission(orderId2))[0].commission_rate_bp === 750, "AAL2 admin retry preserves the original rate");
  await rows("select * from public.reverse_commission($1, 'Test reversal')", [orderId2]);
  await asUser(P_OWNER);
  const [reversed] = await retryCommission(orderId2);
  assert(reversed.id === automatic[0].id && reversed.status === "reversed" && (await ledger(orderId2)).length === 1,
    "retry cannot undo a reversal or duplicate the commission");

  await asSuperuser();
  const [largeOrder] = await rows(
    `insert into public.orders (customer_id, shop_id, status, idempotency_key, contact_name,
      contact_email, delivery_address, subtotal_rwf, total_rwf)
     values ($1, $2, 'delivered', gen_random_uuid(), 'Test Customer', 'test@example.com',
       'Kigali test address', 100000019, 100000019) returning id`,
    [P_CUSTOMER, prodShopId],
  );
  const [fallback] = await ledger(largeOrder.id);
  assert(fallback.commission_rate_bp === 500 && fallback.commission_amount_rwf === 5000000 &&
    fallback.seller_earning_rwf === 95000019, "direct delivery uses default rate and truncates large totals without overflow");
  await rows("update public.orders set status = 'delivered' where id = $1", [largeOrder.id]);
  assert((await ledger(largeOrder.id))[0].id === fallback.id, "unchanged delivery status keeps the same ledger entry");

  // MFA: AAL1 administrator cannot run Phase 5 admin business RPCs.
  await asUserAtAal1(ADMIN);
  await expectError(
    () => rows("select * from public.admin_assign_subscription($1, $2)", [sellerProfileId, planId]),
    /Admin access required/i,
    "AAL1 admin cannot assign a subscription",
  );
  await expectError(
    () => rows("select * from public.admin_review_sponsored($1, 'approved', 'x')", [sponsoredId]),
    /Admin access required/i,
    "AAL1 admin cannot review a sponsored listing",
  );
  await expectError(
    () => rows("select * from public.reverse_commission($1, 'reason')", [orderId2]),
    /Admin access required/i,
    "AAL1 admin cannot reverse a commission",
  );
  await expectError(
    () => rows("select * from public.admin_cancel_subscription($1, 'x')", [subRows[0].id]),
    /Admin access required/i,
    "AAL1 admin cannot cancel a subscription",
  );
  const aal1Orders = await rows("select id from public.orders where id = $1", [orderId]);
  assert(aal1Orders.length === 0, "AAL1 admin cannot read orders");
  await asUser(ADMIN);

  // Stage 4: engagement tables are private by default.
  await asAnon();
  await expectError(() => rows("select id from public.product_favourites"), /permission denied/i, "anon cannot read product favourites");
  await expectError(() => rows("select id from public.notifications"), /permission denied/i, "anon cannot read notifications");
  await expectError(() => rows("select id from public.conversations"), /permission denied/i, "anon cannot read conversations");

  await asSuperuser();

  console.log("\nClerk identity migration");
  const userColumns = await rows(
    `select table_name, column_name, data_type
     from information_schema.columns
     where table_schema = 'public'
       and ((table_name = 'profiles' and column_name = 'id')
         or (table_name = 'user_roles' and column_name in ('user_id', 'granted_by'))
         or (table_name = 'shops' and column_name = 'owner_id')
         or (table_name = 'orders' and column_name = 'customer_id')
         or (table_name = 'audit_logs' and column_name in ('actor_id', 'entity_id')))
     order by table_name, column_name`,
  );
  assert(
    userColumns.length === 7 && userColumns.every((col) => col.data_type === "text"),
    "account-owned columns are text so Clerk user ids are stored without UUID casts",
  );
  const authForeignKeys = await rows(
    `select con.conname
     from pg_constraint con
     join pg_namespace nsp on nsp.oid = con.connamespace
     where con.contype = 'f' and nsp.nspname = 'public'
       and con.confrelid = 'auth.users'::regclass`,
  );
  assert(authForeignKeys.length === 0, "user-owned tables no longer depend on auth.users");
  const actorDefaults = await rows(`select column_default from information_schema.columns
    where table_schema = 'public' and (table_name, column_name) in
    (('user_roles','granted_by'),('products','created_by'),('product_images','uploaded_by'))`);
  assert(actorDefaults.length === 3 && actorDefaults.every((r) => r.column_default.includes("current_app_user_id()")),
    "all actor defaults use Clerk text subjects before insert triggers run");

  const clerkOwner = "user_clerkOwner1234567890";
  const clerkSecond = "user_clerkSecond123456789";
  const clerkAdmin = "user_clerkAdmin1234567890";
  await asClerkUser(clerkOwner);
  await rows("select public.ensure_current_user_profile('clerk-owner@example.com', 'Clerk Owner')");
  const clerkProfile = await rows(
    "select id, email, full_name from public.profiles where id = $1",
    [clerkOwner],
  );
  assert(
    clerkProfile.length === 1 && clerkProfile[0].full_name === "Clerk Owner",
    "Clerk sign-in bootstraps a profile keyed by the Clerk user id",
  );
  const clerkRoles = await rows(
    "select role from public.user_roles where user_id = $1",
    [clerkOwner],
  );
  assert(
    clerkRoles.length === 1 && clerkRoles[0].role === "customer",
    "Clerk sign-in grants only the default customer role",
  );
  const ownProfile = await rows("select id from public.profiles where id = $1", [clerkOwner]);
  assert(ownProfile.length === 1, "Clerk user can read their own profile under RLS");

  await asClerkUser(clerkSecond);
  await rows("select public.ensure_current_user_profile('clerk-second@example.com', 'Clerk Second')");
  const otherProfile = await rows("select id from public.profiles where id = $1", [clerkOwner]);
  assert(otherProfile.length === 0, "another Clerk user cannot read someone else's profile");

  await asSuperuser();
  // Create the admin profile under the Clerk id, then grant admin as superuser.
  await rows(
    "insert into public.profiles (id, email, full_name) values ($1, 'clerk-admin@example.com', 'Clerk Admin') on conflict (id) do nothing",
    [clerkAdmin],
  );
  await rows(
    "insert into public.user_roles (user_id, role) values ($1, 'admin'), ($1, 'customer') on conflict (user_id, role) do nothing",
    [clerkAdmin],
  );

  await asClerkUser(clerkAdmin, { fva: [1, -1] });
  await expectError(
    () =>
      rows(
        "select public.admin_set_user_role($1, 'admin', true, 'Clerk MFA must be verified.')",
        [clerkSecond],
      ),
    /AAL2|Multi-factor/i,
    "Clerk admin without a verified second factor (fva -1) cannot change roles",
  );

  await asClerkUser(clerkAdmin, { fva: [1, 0] });
  const roleGranted = await rows(
    "select public.admin_set_user_role($1, 'admin', true, 'Clerk second factor verified.')",
    [clerkSecond],
  );
  assert(
    roleGranted[0].admin_set_user_role === true,
    "Clerk admin with a verified second factor (fva >= 0) can change roles for a text user id",
  );

  await asSuperuser();
  const clerkPathOk = await rows(
    "select public.is_valid_product_asset_path($1) as ok",
    [`${clerkOwner}/123e4567-e89b-42d3-a456-426614174001/123e4567-e89b-42d3-a456-426614174002/123e4567-e89b-42d3-a456-426614174003.png`],
  );
  assert(clerkPathOk[0].ok === true, "product asset paths accept a Clerk uploader folder");
  const badPath = await rows(
    "select public.is_valid_product_asset_path($1) as ok",
    [`other/123e4567-e89b-42d3-a456-426614174001/123e4567-e89b-42d3-a456-426614174002/123e4567-e89b-42d3-a456-426614174003.png`],
  );
  assert(badPath[0].ok === false, "product asset paths reject an arbitrary uploader folder");

  const sellerB = process.argv.includes("--clerk-seller-b")
    ? await verifiedSellerB() : { sub: "user_rlsSellerB", fva: [1, -1] };
  const customer = "user_rlsCustomer";
  const manager = "user_rlsManager";
  const staff = "user_rlsStaff";
  for (const [index, actor] of [customer, manager, staff, sellerB.sub].entries()) {
    await asClerkUser(actor);
    await rows("select public.ensure_current_user_profile($1, 'Test Fixture')", [`fixture-${index}@example.com`]);
  }
  await asSuperuser();
  await rows(`insert into public.seller_profiles (user_id,business_name,business_email,seller_status)
    values ($1,'Seller B Store','fixture-b@example.com','approved'),
           ($2,'Seller A Store','fixture-a@example.com','approved')`, [sellerB.sub, clerkOwner]);
  await asClerkUser(sellerB.sub, { fva: sellerB.fva });
  await expectError(()=>rows("insert into public.shops(owner_id,name,slug,currency) values ($1,'Invalid Market','invalid-market','ZZZ')",[sellerB.sub]),/check constraint/i,"reject unsupported shop currency");
  const [privateShop] = await rows(`insert into public.shops (owner_id,name,slug,description,category,currency)
    values ($1,'Seller B Store','clerk-seller-b','Private tenant isolation fixture.','home','USD') returning id`, [sellerB.sub]);
  await expectError(()=>rows("update public.shops set currency='EUR' where id=$1",[privateShop.id]),/permission denied|immutable/i,"seller cannot relabel prices");
  await rows(`insert into public.shop_members (shop_id,user_id,member_role)
    values ($1,$2,'manager'), ($1,$3,'staff')`, [privateShop.id, manager, staff]);
  await asSuperuser();
  const [privateProduct] = await rows(`insert into public.products (shop_id,created_by,name,category,price_rwf,stock_quantity)
    values ($1,$2,'Private Product','home',5000,2) returning id`, [privateShop.id, sellerB.sub]);
  const [privateOrder] = await rows(`insert into public.orders (customer_id,shop_id,idempotency_key,contact_name,
    contact_email,delivery_address,subtotal_rwf,total_rwf)
    values ($1,$2,gen_random_uuid(),'Test Customer','test@example.com','Kigali test address',5000,5000) returning id`,
    [customer, privateShop.id]);
  assert((await rows("select currency from public.products where id=$1",[privateProduct.id]))[0].currency==="USD","product inherits shop currency");
  assert((await rows("select currency from public.orders where id=$1",[privateOrder.id]))[0].currency==="USD","order snapshots shop currency");
  await expectError(()=>rows("update public.orders set currency='EUR' where id=$1",[privateOrder.id]),/immutable/i,"order denomination stays immutable");
  await asAnon();
  assert(!(await rows("select id from public.shops where id=$1", [privateShop.id])).length &&
    !(await rows("select id from public.products where id=$1", [privateProduct.id])).length,
    "anonymous visitors cannot see Seller B private fixtures");
  for (const [label, subject, canReadShop, canReadOrder, canManage] of [
    ["seller B", sellerB.sub, true, true, true], ["seller A", clerkOwner, false, false, false],
    ["customer", customer, false, true, false], ["manager", manager, true, true, true],
    ["staff", staff, true, false, false], ["AAL1 admin", clerkAdmin, false, false, false],
    ["AAL2 admin", clerkAdmin, true, true, true],
  ]) {
    await asClerkUser(subject, { fva: subject === sellerB.sub ? sellerB.fva : [1, label === "AAL2 admin" ? 0 : -1] });
    const [access] = await rows(`select
      exists(select from public.shops where id=$1) as shop,
      exists(select from public.products where id=$2) as product,
      exists(select from public.orders where id=$3) as purchase`, [privateShop.id, privateProduct.id, privateOrder.id]);
    assert(access.shop === canReadShop && access.product === canReadShop, label + " Clerk private shop and product boundary");
    assert(access.purchase === canReadOrder, label + " Clerk order boundary");
    if (canManage) assert(!!(await entitlements(privateShop.id)), label + " can inspect shop quota");
    else await expectError(() => entitlements(privateShop.id), /access denied/i, label + " cannot inspect shop quota");
  }
  // One mixed basket must produce independent orders, including on retry.
  await asSuperuser();
  await expectError(()=>rows("update public.seller_profiles set preferred_currency='BAD' where user_id=$1",[sellerB.sub]),/check constraint/i,"invalid onboarding currency rejected");
  assert((await rows("select preferred_currency from public.seller_profiles where user_id=$1",[sellerB.sub]))[0].preferred_currency==="RWF","legacy seller currency defaults to RWF");
  const marketProducts=[];
  for(const [currency,amount] of [["USD",1055],["JPY",1800]]){
    const [shop]=await rows(`insert into public.shops(owner_id,name,slug,category,status,currency)
      values ($1,'Market fixture',$2,'home','active',$3) returning id`,[sellerB.sub,"market-"+currency.toLowerCase(),currency]);
    const [item]=await rows(`insert into public.products(shop_id,created_by,name,description,category,price_rwf,stock_quantity,status,published_at)
      values ($1,$2,'Market fixture','International order checkout fixture for separate shops','home',$3,5,'published',now()) returning id`,[shop.id,sellerB.sub,amount]);
    marketProducts.push(item.id);
  }
  await asClerkUser(customer,{fva:[1,-1]});
  for(const id of marketProducts)await rows("select public.add_to_cart($1,2)",[id]);
  const checkoutMarkets=()=>rows("select * from public.checkout('23456789-2222-4444-8888-555555555555'::uuid,'Test Buyer','buyer@example.invalid',null,'[KE] Nairobi address',null)");
  const purchases=await checkoutMarkets();
  assert(purchases.length===2&&purchases.some(o=>o.currency==="USD"&&o.total_rwf===2110)&&purchases.some(o=>o.currency==="JPY"&&o.total_rwf===3600),"mixed cart checks out separately in cents and yen");
  const repeated=await checkoutMarkets();
  assert(repeated.length===2&&repeated.every(o=>purchases.some(p=>p.id===o.id)),"mixed currency retry preserves order IDs");
  await asClerkUser(sellerB.sub,{fva:sellerB.fva});
  for(const purchase of purchases){
    for(const status of ["confirmed","processing","shipped","delivered"])await rows("select * from public.seller_update_order_status($1,$2)",[purchase.id,status]);
    const [entry]=await ledger(purchase.id);
    assert(entry.currency===purchase.currency&&entry.gross_amount_rwf===purchase.total_rwf,"delivery retains "+purchase.currency+" in ledger");
  }
  await asSuperuser();
  const shippingShop=purchases.find(o=>o.currency==="USD").shop_id;
  await rows("update public.shops set domestic_fee=0,international_fee=425,international_enabled=false where id=$1",[shippingShop]);
  await asClerkUser(customer,{fva:[1,-1]});
  await rows("select public.add_to_cart($1,1)",[marketProducts[0]]);
  const quoted=(fee,cc="KE",key="23456789-2222-4444-8888-555555555556")=>rows("select * from public.checkout_quoted($1::uuid,'Test Buyer','buyer@example.invalid',null,$2,null,$3::jsonb)",[key,"["+cc+"] Test address",JSON.stringify({[shippingShop]:[1055,fee]})]);
  await expectError(()=>quoted(425),/Destination unavailable/i,"domestic-only shop blocks foreign orders");
  await asSuperuser();
  await rows("update public.shops set international_enabled=true where id=$1",[shippingShop]);
  await asClerkUser(customer,{fva:[1,-1]});
  await expectError(()=>quoted(1),/quote changed/i,"tampered shipping quote rolls back");
  const [shipped]=await quoted(425);
  assert(shipped.shipping_fee===425&&shipped.total_rwf===1480,"international rate charged exactly once");
  assert((await quoted(425))[0].id===shipped.id,"shipping retry returns original order");
  await rows("select public.add_to_cart($1,1)",[marketProducts[0]]);
  const [local]=await quoted(0,"RW","23456789-2222-4444-8888-555555555557");
  assert(local.shipping_fee===0&&local.total_rwf===1055,"domestic free shipping preserved");
  await asAnon();
  await expectError(()=>quoted(425),/permission denied/i,"anonymous quoted checkout denied");
  console.log(`\nAll database checks passed (${passed} assertions).\n`);
}

run()
  .catch((error) => {
    console.error(`\nDatabase verification failed:\n${error?.stack ?? error}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
