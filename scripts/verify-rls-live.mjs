// Live RLS checks use development Clerk sessions and the public Supabase key only.
import { existsSync, readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { createHmac } from "node:crypto";
import { createClerkClient, verifyToken } from "@clerk/backend";
import { createClient } from "@supabase/supabase-js";
import { assertPublicSupabaseEnv } from "../src/lib/supabase/env-guard.ts";

// Only the development Clerk settings may fall back to the local app.
// Never inherit the app's Supabase URL or publishable key.
const local = existsSync(".env.local") ? parseEnv(readFileSync(".env.local", "utf8")) : {};
const env = {
  CLERK_SECRET_KEY: local.CLERK_SECRET_KEY,
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: local.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
  ...process.env,
  ...(existsSync(".env.staging.local") ? parseEnv(readFileSync(".env.staging.local", "utf8")) : {}),
};
const actors = {
  customerA: "CUSTOMER_A", sellerA: "SELLER_A", sellerB: "SELLER_B",
  manager: "MANAGER", staff: "STAFF", admin: "ADMIN",
};
const sessions = {};
const temporary = [];
const results = [];
const ZERO_UUID = "00000000-0000-0000-0000-000000000000";
const TINY_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

class AssertionFailure extends Error {}
class Blocked extends Error {}
function requireFixture(value, label) {
  if (!value) throw new Blocked(label);
  return value;
}
function check(ok, label) {
  if (!ok) throw new AssertionFailure(label);
  console.log("PASS  " + label);
  results.push({ status: "PASS" });
}
function pass(label) { check(true, label); }
function fail(label, detail) {
  results.push({ status: "FAIL" });
  console.error("FAIL  " + label + " — " + detail);
}
function skip(label, reason) {
  results.push({ status: "SKIP" });
  console.log("SKIP  " + label + " — " + reason);
}

async function connect(clerk, config, label, user, existingId) {
  const session = existingId
    ? await clerk.sessions.getSession(existingId)
    : await clerk.sessions.createSession({ userId: user.id });
  if (!existingId) temporary.push(session.id);
  requireFixture(session.status === "active" && session.userId === user.id, label + " session mismatch");
  const accessToken = async () => {
    const { jwt } = await clerk.sessions.getToken(session.id);
    return jwt;
  };
  const claims = await verifyToken(await accessToken(), { secretKey: env.CLERK_SECRET_KEY });
  requireFixture(claims.sub === user.id && claims.sid === session.id && claims.role === "authenticated",
    label + " needs a Clerk session with Supabase integration enabled");
  if (label === "adminMfa") {
    requireFixture(Number.isInteger(claims.fva?.[1]) && claims.fva[1] >= 0, "Admin must complete real Clerk MFA");
  }
  const client = createClient(config.url, config.key, { accessToken });
  const identity = await client.rpc("current_app_user_id");
  requireFixture(!identity.error && identity.data === user.id, label + " Clerk subject was not resolved by Supabase");
  const roles = await client.from("user_roles").select("role").eq("user_id", user.id);
  const actual = new Set(roles.data?.map((r) => r.role));
  const admin = label.startsWith("admin");
  const seller = label.startsWith("seller");
  requireFixture(!roles.error && actual.has("customer") && actual.has("admin") === admin &&
    (!seller || actual.has("seller")) && (label !== "customerA" || !actual.has("seller")),
    label + " needs the expected staging profile and roles");
  const gate = await client.rpc("current_user_is_aal2_admin");
  check(!gate.error && gate.data === (label === "adminMfa"), label + " database MFA gate");
  sessions[label] = { client, user };
}

// Optional automated MFA for the dedicated development fixture only.
// Clerk verifies both factors. The signed session and database gate are
// checked independently in connect(), exactly as for a manual MFA session.
async function adminSession(clerk) {
  if (env.WEITRADE_TEST_ADMIN_MFA_SESSION_ID) return env.WEITRADE_TEST_ADMIN_MFA_SESSION_ID;
  const secret = env.WEITRADE_STAGE_ADMIN_AUTHENTICATOR;
  const password = env.WEITRADE_STAGE_ADMIN_PASSWORD;
  requireFixture(sessions.admin.user.externalId === "weitrade-rls-admin" &&
    sessions.admin.user.totpEnabled && password && /^[A-Z2-7]{32}$/.test(secret ?? ""),
    "Provide a verified admin MFA session or dedicated development test credentials");
  const host = Buffer.from(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.slice(8), "base64").toString();
  requireFixture(/^[a-z0-9-]+\.clerk\.accounts\.dev\$$/.test(host), "Expected Clerk development host");
  const base = "https://" + host.slice(0, -1) + "/v1/";
  const testing = await clerk.testingTokens.createTestingToken();
  const params = new URLSearchParams({ __clerk_testing_token: testing.token });
  const headers = { Origin: "http://localhost:3000" };
  const browser = await fetch(base + "dev_browser?" + params, { method: "POST", headers, redirect: "error" });
  requireFixture(browser.ok, "Could not initialize Clerk development browser");
  params.set("__clerk_db_jwt", (await browser.json()).token);
  params.set("__clerk_api_version", "2025-11-10");
  async function factor(path, body) {
    const response = await fetch(base + "client/sign_ins" + path + "?" + params, {
      method: "POST", headers, redirect: "error", body: new URLSearchParams(body),
    });
    requireFixture(response.ok, "Development admin sign-in factor failed");
    return (await response.json()).response;
  }
  const first = await factor("", { identifier: env.WEITRADE_TEST_ADMIN_EMAIL, strategy: "password", password });
  requireFixture(first.status === "needs_second_factor", "Clerk did not request a second factor");
  const bits = [...secret].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const hash = createHmac("sha1", key).update(counter).digest();
  const code = String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1000000).padStart(6, "0");
  const second = await factor("/" + first.id + "/attempt_second_factor", { strategy: "totp", code });
  requireFixture(second.status === "complete" && second.created_session_id, "Clerk MFA was not completed");
  temporary.push(second.created_session_id);
  return second.created_session_id;
}

async function run(clerk) {
  const config = requireFixture(assertPublicSupabaseEnv(env), "Missing staging Supabase configuration");
  const ref = env.WEITRADE_TEST_PROJECT_REF;
  requireFixture(ref && /^[a-z0-9]{20}$/.test(ref) && ref !== "qegsvkdnyannxheauasx" &&
    config.url.replace(/\/$/, "") === "https://" + ref + ".supabase.co",
    "Set WEITRADE_TEST_PROJECT_REF and matching isolated staging URL. Production is excluded.");
  const publicClient = createClient(config.url, config.key, { auth: { persistSession: false } });
  const probe = await publicClient.rpc("current_app_user_id");
  requireFixture(!probe.error && probe.data === null, "Staging must expose the Clerk identity migration");
  requireFixture(env.CLERK_SECRET_KEY?.startsWith("sk_test_") &&
    env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_"), "Development Clerk keys required");
  const ids = new Set();
  for (const [label, key] of Object.entries(actors)) {
    const email = requireFixture(env["WEITRADE_TEST_" + key + "_EMAIL"], "Missing " + label + " test email");
    const { data } = await clerk.users.getUserList({ emailAddress: [email] });
    requireFixture(data.length === 1 && !ids.has(data[0].id), "Missing or duplicate development Clerk user for " + label);
    ids.add(data[0].id);
    await connect(clerk, config, label, data[0]);
  }
  await connect(clerk, config, "adminMfa", sessions.admin.user, await adminSession(clerk));

  const { sellerA, sellerB, customerA, manager, staff, admin, adminMfa } =
    Object.fromEntries(Object.entries(sessions).map(([label, s]) => [label, s.client]));
  const clients = { sellerA, sellerB, customerA, manager, staff, admin, adminMfa, anonymous: publicClient };
  const shopId = requireFixture(env.WEITRADE_TEST_SELLER_B_SHOP_ID, "Missing Seller B private shop");
  const productId = requireFixture(env.WEITRADE_TEST_SELLER_B_PRODUCT_ID, "Missing Seller B private product");
  const orderId = requireFixture(env.WEITRADE_TEST_SELLER_B_ORDER_ID, "Missing Seller B order for customer A");
  const own = await sellerB.from("shops").select("owner_id,status").eq("id", shopId).single();
  requireFixture(!own.error && own.data.owner_id === sessions.sellerB.user.id &&
    !["active", "approved"].includes(own.data.status), "Expected private shop owned by Seller B");
  const members = await sellerB.from("shop_members").select("user_id,member_role").eq("shop_id", shopId);
  for (const key of ["manager", "staff"]) {
    requireFixture(members.data?.some((m) => m.user_id === sessions[key].user.id && m.member_role === key),
      "Missing " + key + " membership in Seller B shop");
  }
  const product = await sellerB.from("products").select("shop_id").eq("id", productId).single();
  const order = await sellerB.from("orders").select("shop_id,customer_id").eq("id", orderId).single();
  requireFixture(product.data?.shop_id === shopId && order.data?.shop_id === shopId &&
    order.data?.customer_id === sessions.customerA.user.id, "Order/product fixture ownership mismatch");
  const other = await sellerA.from("shops").select("id").eq("owner_id", sessions.sellerA.user.id)
    .in("status", ["draft", "pending_review"]).limit(1).single();
  requireFixture(other.data?.id, "Seller A needs a private control shop");

  async function visibility(table, id, allowed, description) {
    for (const [actor, client] of Object.entries(clients)) {
      const { data, error } = await client.from(table).select("id").eq("id", id);
      const expected = allowed.includes(actor);
      const denied = !error ? data?.length === 0 : actor === "anonymous" && error.code === "42501";
      check(expected ? !error && data?.length === 1 : denied, actor + " / " + description);
    }
  }
  const team = ["sellerB", "manager", "staff", "adminMfa"];
  await visibility("shops", shopId, team, "Seller B private shop");
  await visibility("products", productId, team, "Seller B private product");
  await visibility("shops", other.data.id, ["sellerA", "adminMfa"], "Seller A private shop");
  await visibility("profiles", sessions.customerA.user.id, ["customerA", "adminMfa"], "customer profile");
  await visibility("orders", orderId, ["customerA", "sellerB", "manager", "adminMfa"], "private order");
  for (const [label, client] of Object.entries(clients)) {
    if (label === "anonymous") continue;
    const { data, error } = await client.rpc("shop_entitlements", { p_shop_id: shopId });
    check(["sellerB", "manager", "adminMfa"].includes(label) ? !error && !!data : error?.code === "42501",
      label + " / private shop plan access");
  }
  for (const [table, id, invalid] of [["shops", shopId, { brand_color: "__invalid__" }],
    ["products", productId, { price_rwf: -1 }]]) {
    for (const [actor, client] of Object.entries({ sellerA, customerA, staff })) {
      const { data, error } = await client.from(table).update(invalid).eq("id", id).select("id");
      check(error ? error.code === "42501" : data?.length === 0, actor + " cannot edit private " + table);
    }
  }
  const denied = await customerA.rpc("submit_seller_application", { p_seller_profile_id: ZERO_UUID });
  check(denied.error?.code === "42501", "Customer cannot submit an unrelated application");
  for (const [actor, client] of Object.entries({ sellerA, admin, adminMfa })) {
    const { error } = await client.rpc("admin_set_user_role", {
      p_user_id: ZERO_UUID, p_role: "customer", p_enabled: false, p_reason: "Live role denial probe",
    });
    check(actor === "adminMfa" ? error?.code === "P0002" :
      error?.code === "42501" && (actor !== "admin" || /multi-factor|aal2/i.test(error.message)),
      actor + " / privileged role RPC authorization");
  }

  const storageDenied = (error) => error && (Number(error.statusCode) === 403 ||
    /row-level security|permission denied/i.test(error.message ?? ""));
  // 8. Public users cannot see pending shops.
  {
    const name = "8. Public users cannot see pending shops";
    const { data, error } = await publicClient.from("shops").select("id,status");
    if (error) {
      fail(name, "public shop query failed");
    } else {
      const leaked = (data ?? []).filter(
        (row) => row.status !== "approved" && row.status !== "active",
      );
      let ok = leaked.length === 0;
      const pendingId = env.WEITRADE_TEST_PENDING_SHOP_ID;
      if (ok && pendingId) {
        const probe = await publicClient.from("shops").select("id").eq("id", pendingId);
        if (probe.error || (probe.data ?? []).length !== 0) ok = false;
      }
      if (ok) pass(name);
      else fail(name, "public query exposed a non-public shop");
    }
  }

  // 9. Public users can see approved and active shops.
  {
    const name = "9. Public users can see approved and active shops";
    const approvedId = env.WEITRADE_TEST_APPROVED_SHOP_ID;
    if (!approvedId) {
      skip(name, "no approved-shop fixture (WEITRADE_TEST_APPROVED_SHOP_ID) is configured");
    } else {
      const { data, error } = await publicClient
        .from("shops")
        .select("id,status")
        .eq("id", approvedId);
      const row = (data ?? [])[0];
      if (!error && row && (row.status === "approved" || row.status === "active")) pass(name);
      else fail(name, "approved/active fixture shop was not publicly readable");
    }
  }

  // 10. Unauthorized file uploads fail.
  const uploadConsent = env.WEITRADE_LIVE_UPLOAD_CONSENT === "yes";

  const sellerAStorage = sellerA.storage.from("shop-assets");
  const sellerBStorage = sellerB.storage.from("shop-assets");
  const customerStorage = customerA.storage.from("shop-assets");
  const probeBlob = () => new Blob([TINY_PNG], { type: "image/png" });

  {
    const name = "10. Unauthorized file upload fails";
    if (!uploadConsent) {
      skip(name, "set WEITRADE_LIVE_UPLOAD_CONSENT=yes and use a separate test project");
    } else {
      const path = `${sessions.sellerB.user.id}/rls-live-probe-${Date.now()}.png`;
      const upload = await customerStorage.upload(path, probeBlob(), { upsert: false });

      if (storageDenied(upload.error)) {
        pass(name);
      } else {
        // Clean up only the probe object we just created if the policy failed.
        await sellerBStorage.remove([path]);
        fail(name, "customer uploaded into Seller B's folder");
      }
    }
  }

  const ownAssetPath = `${sessions.sellerA.user.id}/rls-live-own-${Date.now()}.png`;
  let ownAssetExists = false;

  // 11. Seller A can upload into their own shop-assets folder.
  {
    const name = "11. Seller A can upload a shop asset to own folder";
    if (!uploadConsent) {
      skip(name, "set WEITRADE_LIVE_UPLOAD_CONSENT=yes and use a separate test project");
    } else {
      const upload = await sellerAStorage.upload(ownAssetPath, probeBlob(), { upsert: false });
      if (!upload.error) {
        ownAssetExists = true;
        pass(name);
      } else {
        fail(name, "Seller A could not upload own shop asset");
      }
    }
  }

  // 12. Seller A can overwrite (update) their own shop-assets object.
  {
    const name = "12. Seller A can overwrite own shop asset";
    if (!uploadConsent) {
      skip(name, "set WEITRADE_LIVE_UPLOAD_CONSENT=yes and use a separate test project");
    } else if (!ownAssetExists) {
      skip(name, "Seller A own upload probe did not succeed");
    } else {
      const folder = sessions.sellerA.user.id;
      const search = ownAssetPath.split("/")[1];
      const own = await sellerAStorage.list(folder, { search });
      const other = await sellerBStorage.list(folder, { search });
      check(!own.error && own.data?.some((item) => item.name === search), "Seller A sees own asset metadata");
      check(!other.error && other.data?.length === 0, "Seller B cannot list Seller A asset metadata");
      const overwrite = await sellerAStorage.upload(ownAssetPath, probeBlob(), { upsert: true });
      if (!overwrite.error) pass(name);
      else fail(name, "Seller A could not overwrite own shop asset");
    }
  }

  // 13. Seller A can delete their own shop-assets object.
  {
    const name = "13. Seller A can delete own shop asset";
    if (!uploadConsent) {
      skip(name, "set WEITRADE_LIVE_UPLOAD_CONSENT=yes and use a separate test project");
    } else if (!ownAssetExists) {
      skip(name, "Seller A own upload probe did not succeed");
    } else {
      const removal = await sellerAStorage.remove([ownAssetPath]);
      if (!removal.error && (removal.data ?? []).length > 0) {
        ownAssetExists = false;
        pass(name);
      } else {
        fail(name, "Seller A could not delete own shop asset");
      }
    }
  }

  let crossAssetPath = null;

  // 14. Seller A cannot overwrite Seller B's shop-assets object.
  {
    const name = "14. Seller A cannot overwrite Seller B's shop asset";
    if (!uploadConsent) {
      skip(name, "set WEITRADE_LIVE_UPLOAD_CONSENT=yes and use a separate test project");
    } else {
      crossAssetPath = `${sessions.sellerB.user.id}/rls-live-cross-${Date.now()}.png`;
      const seed = await sellerBStorage.upload(crossAssetPath, probeBlob(), { upsert: false });
      if (seed.error) {
        crossAssetPath = null;
        fail(name, "could not create Seller B probe object for overwrite test");
      } else {
        const overwrite = await sellerAStorage.upload(crossAssetPath, probeBlob(), { upsert: true });
        if (storageDenied(overwrite.error)) {
          pass(name);
        } else {
          fail(name, "Seller A overwrote Seller B's shop asset");
        }
      }
    }
  }

  // 15. Seller A cannot delete Seller B's shop-assets object.
  {
    const name = "15. Seller A cannot delete Seller B's shop asset";
    if (!uploadConsent) {
      skip(name, "set WEITRADE_LIVE_UPLOAD_CONSENT=yes and use a separate test project");
    } else if (!crossAssetPath) {
      skip(name, "Seller B probe object was not created");
    } else {
      const removal = await sellerAStorage.remove([crossAssetPath]);
      if (storageDenied(removal.error) || (!removal.error && removal.data?.length === 0)) {
        pass(name);
      } else {
        fail(name, "Seller A deleted Seller B's shop asset");
      }
      // Clean up only our own probe object as its owner, whatever the result.
      await sellerBStorage.remove([crossAssetPath]);
    }
  }

  // 16. Public signed product image access is limited to published products.
  {
    const name = "16. Public signed product image access follows publication status";
    const publishedProductId = env.WEITRADE_TEST_PUBLISHED_PRODUCT_ID;
    if (!publishedProductId) {
      skip(name, "WEITRADE_TEST_PUBLISHED_PRODUCT_ID is not set");
    } else {
      const imageQuery = await publicClient
        .from("product_images")
        .select("object_path")
        .eq("product_id", publishedProductId)
        .limit(1);
      const objectPath = (imageQuery.data ?? [])[0]?.object_path;

      if (imageQuery.error || !objectPath) {
        fail(name, "published product fixture has no publicly readable product image");
      } else {
        const productStorage = publicClient.storage.from("product-assets");
        const signed = await productStorage.createSignedUrl(objectPath, 60);
        let ok = !signed.error && Boolean(signed.data?.signedUrl);

        if (ok) {
          const download = await fetch(signed.data.signedUrl);
          if (!download.ok) ok = false;
        }

        // The bucket stays private: anon must not be able to list all objects.
        const listing = await productStorage.list("", { limit: 1 });
        if (!listing.error && (listing.data ?? []).length > 0) ok = false;

        if (ok) pass(name);
        else fail(name, "public signed product image check failed");
      }
    }
  }

  const counts = results.reduce(
    (acc, result) => {
      acc[result.status] += 1;
      return acc;
    },
    { PASS: 0, FAIL: 0, SKIP: 0 },
  );

  console.log(
    `\n[rls-live] Summary: ${counts.PASS} passed, ${counts.FAIL} failed, ${counts.SKIP} skipped.`,
  );

  if (counts.FAIL > 0) process.exitCode = 1;
}

let clerk;
try {
  clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY });
  await run(clerk);
} catch (error) {
  if (error instanceof Blocked) {
    console.error("[rls-live] BLOCKED: " + error.message);
    process.exitCode = 2;
  } else {
    console.error("[rls-live] FAIL: " + (error instanceof AssertionFailure ? error.message : "Check staging connectivity and Clerk configuration."));
    process.exitCode = 1;
  }
} finally {
  const cleanup = await Promise.allSettled(temporary.map((id) => clerk.sessions.revokeSession(id)));
  if (cleanup.some((result) => result.status === "rejected")) {
    console.error("[rls-live] Session cleanup failed. Revoke outstanding development test sessions in Clerk.");
    process.exitCode = 1;
  }
}
