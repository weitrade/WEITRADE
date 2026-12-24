/**
 * Live authenticated RLS/security verification for Weitrade.
 *
 * SAFETY:
 * - Uses ONLY the public publishable/legacy anon key (env-guard rejects secrets).
 * - Never creates accounts. It signs in to pre-created test accounts only.
 * - Does not mutate production data by default. Storage probes require explicit
 *   consent and should run against a separate development/test project.
 * - Phase 3A products exist. Product cross-seller denial runs when a Seller B
 *   product fixture is configured; orders remain a later phase and are skipped.
 *
 * Configure test accounts and fixtures in your local env (never commit values):
 *   WEITRADE_TEST_CUSTOMER_A_EMAIL / PASSWORD
 *   WEITRADE_TEST_SELLER_A_EMAIL / PASSWORD
 *   WEITRADE_TEST_SELLER_B_EMAIL / PASSWORD
 *   WEITRADE_TEST_ADMIN_EMAIL / PASSWORD
 *   WEITRADE_TEST_ADMIN_TOTP_SECRET        (for the AAL2 check)
 *   WEITRADE_TEST_SELLER_B_SHOP_ID         (private/draft shop owned by Seller B)
 *   WEITRADE_TEST_SELLER_B_PRODUCT_ID      (optional Seller B product for update denial)
 *   WEITRADE_TEST_PENDING_SHOP_ID          (optional pending/draft shop hidden publicly)
 *   WEITRADE_TEST_APPROVED_SHOP_ID         (optional approved+active shop public fixture)
 *   WEITRADE_TEST_PUBLISHED_PRODUCT_ID     (optional published product with an image)
 *   WEITRADE_LIVE_UPLOAD_CONSENT=yes       (explicit consent for storage probes)
 *
 * Storage probes with consent cover upload, overwrite and delete authorization
 * for Seller A's own folder and cross-seller denial against Seller B's folder.
 * They create and remove only unique rls-live probe files; use a test project.
 */
import crypto from "node:crypto";

import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

import {
  SupabaseEnvGuardError,
  assertPublicSupabaseEnv,
} from "../src/lib/supabase/env-guard.ts";

const { loadEnvConfig } = nextEnv;
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const ZERO_UUID = "00000000-0000-0000-0000-000000000000";
const TINY_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

const ACCOUNTS = {
  customerA: ["WEITRADE_TEST_CUSTOMER_A_EMAIL", "WEITRADE_TEST_CUSTOMER_A_PASSWORD"],
  sellerA: ["WEITRADE_TEST_SELLER_A_EMAIL", "WEITRADE_TEST_SELLER_A_PASSWORD"],
  sellerB: ["WEITRADE_TEST_SELLER_B_EMAIL", "WEITRADE_TEST_SELLER_B_PASSWORD"],
  admin: ["WEITRADE_TEST_ADMIN_EMAIL", "WEITRADE_TEST_ADMIN_PASSWORD"],
};

const results = [];

function pass(name) {
  results.push({ name, status: "PASS" });
  console.log(`PASS  ${name}`);
}

function skip(name, reason) {
  results.push({ name, status: "SKIP" });
  console.log(`SKIP  ${name} — ${reason}`);
}

function fail(name, detail) {
  results.push({ name, status: "FAIL" });
  console.log(`FAIL  ${name} — ${detail}`);
}

let config;
try {
  config = assertPublicSupabaseEnv(process.env);
} catch (error) {
  if (error instanceof SupabaseEnvGuardError) {
    console.error(`[rls-live] ${error.message}`);
    process.exit(1);
  }
  throw error;
}

if (!config) {
  console.log(
    "[rls-live] SKIPPED: public Supabase URL/key are not configured (preview mode). " +
      "Set the publishable key and test-account variables to run live checks.",
  );
  process.exit(0);
}

const missingAccounts = [];
for (const [label, [emailVar, passwordVar]] of Object.entries(ACCOUNTS)) {
  if (!process.env[emailVar] || !process.env[passwordVar]) {
    missingAccounts.push(label, emailVar, passwordVar);
  }
}
if (missingAccounts.length > 0) {
  console.log(
    "[rls-live] SKIPPED: missing test configuration: " + [...new Set(missingAccounts)].join(", "),
  );
  process.exit(0);
}

function makeClient() {
  return createClient(config.url, config.key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const sessions = {};
for (const [label, [emailVar, passwordVar]] of Object.entries(ACCOUNTS)) {
  const client = makeClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: process.env[emailVar],
    password: process.env[passwordVar],
  });
  if (error || !data.session || !data.user) {
    console.error(`[rls-live] Could not sign in ${label}: ${error?.message ?? "no session returned"}`);
    process.exit(1);
  }
  sessions[label] = { client, user: data.user };
}

const publicClient = makeClient();
const sellerA = sessions.sellerA.client;
const customerA = sessions.customerA.client;
const admin = sessions.admin.client;

function isRlsDenied(error) {
  if (!error) return false;
  if (error.code === "42501") return true;
  return /row-level security|permission denied|not authorized|only administrators|violates row-level/i.test(
    error.message ?? "",
  );
}

// 1. Seller A cannot access Seller B's private shop.
{
  const name = "1. Seller A cannot access Seller B's private shop";
  const shopId = process.env.WEITRADE_TEST_SELLER_B_SHOP_ID;
  if (!shopId) {
    skip(name, "WEITRADE_TEST_SELLER_B_SHOP_ID is not set");
  } else {
    const read = await sellerA
      .from("shops")
      .select("id,status")
      .eq("id", shopId);

    let ok = !read.error && (read.data ?? []).length === 0;

    // Safe write probe: invalid brand_color violates a check constraint if RLS
    // ever lets the row through, so it cannot change data.
    if (ok) {
      const probe = await sellerA
        .from("shops")
        .update({ brand_color: "__rls_probe_invalid__" })
        .eq("id", shopId)
        .select("id");
      if (probe.error) {
        if (probe.error.code === "23514") {
          ok = false;
        } else if (!isRlsDenied(probe.error)) {
          ok = false;
        }
      } else if ((probe.data ?? []).length > 0) {
        ok = false;
      }
    }

    if (ok) pass(name);
    else fail(name, "Seller A could read or update Seller B's private shop");
  }
}

// 2. Seller A cannot update Seller B's products.
{
  const name = "2. Seller A cannot update Seller B's products";
  const productId = process.env.WEITRADE_TEST_SELLER_B_PRODUCT_ID;
  if (!productId) {
    skip(name, "WEITRADE_TEST_SELLER_B_PRODUCT_ID is not set");
  } else {
    const probe = await sellerA
      .from("products")
      .update({ category: "__rls_probe_invalid__" })
      .eq("id", productId)
      .select("id");

    const ok = probe.error
      ? isRlsDenied(probe.error) && probe.error.code !== "23514"
      : (probe.data ?? []).length === 0;

    if (ok) pass(name);
    else fail(name, "Seller A could update Seller B's product");
  }
}

// 3. Seller A cannot view Seller B's private order data.
skip("3. Seller A cannot view Seller B's private order data", "orders are a later phase and no orders table exists");

// 4. Customer cannot access seller management functions.
{
  const name = "4. Customer cannot access seller management functions";
  const { error } = await customerA.rpc("submit_seller_application", {
    p_seller_profile_id: ZERO_UUID,
  });
  if (error && error.code === "42501" && /not authorized/i.test(error.message)) pass(name);
  else fail(name, "seller RPC was not rejected as unauthorized for the customer");
}

// 5. Seller cannot perform admin operations.
{
  const name = "5. Seller cannot perform admin operations";
  const { error } = await sellerA.rpc("admin_set_user_role", {
    p_user_id: ZERO_UUID,
    p_role: "customer",
    p_enabled: false,
    p_reason: "rls live denial probe",
  });
  if (error && error.code === "42501" && /Only administrators/i.test(error.message)) pass(name);
  else fail(name, "admin RPC was not rejected for the seller");
}

// 6. Admin at AAL1 cannot perform privileged operations.
{
  const name = "6. Admin at AAL1 cannot perform privileged operations";
  const { data: aal, error: aalError } = await admin.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalError) {
    fail(name, "could not read admin AAL level");
  } else if (aal?.currentLevel !== "aal1") {
    fail(name, `expected AAL1 before TOTP verification, got ${aal?.currentLevel ?? "unknown"}`);
  } else {
    const { error } = await admin.rpc("admin_set_user_role", {
      p_user_id: ZERO_UUID,
      p_role: "customer",
      p_enabled: false,
      p_reason: "rls live aal1 probe",
    });
    if (error && error.code === "42501" && /AAL2|Multi-factor/i.test(error.message)) pass(name);
    else fail(name, "AAL1 admin was not rejected by the AAL2 guard");
  }
}

// 7. Admin at AAL2 can perform authorized operations.
function base32Decode(input) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let value = 0;
  let bits = 0;
  const bytes = [];
  for (const character of clean) {
    const index = alphabet.indexOf(character);
    if (index < 0) continue;
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateTotp(secret, now = Date.now()) {
  const key = base32Decode(secret);
  const counter = Math.floor(now / 1000 / 30);
  const buffer = Buffer.alloc(8);
  buffer.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buffer.writeUInt32BE(counter >>> 0, 4);
  const hmac = crypto.createHmac("sha1", key).update(buffer).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (hmac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return code.toString().padStart(6, "0");
}

{
  const name = "7. Admin at AAL2 can perform authorized operations";
  const totpSecret = process.env.WEITRADE_TEST_ADMIN_TOTP_SECRET;
  if (!totpSecret) {
    skip(name, "WEITRADE_TEST_ADMIN_TOTP_SECRET is not set");
  } else {
    const factors = await admin.auth.mfa.listFactors();
    const totpFactor = (factors.data?.totp ?? []).find((factor) => factor.status === "verified");
    if (factors.error || !totpFactor) {
      fail(name, "admin has no verified TOTP factor");
    } else {
      const verify = await admin.auth.mfa.challengeAndVerify({
        factorId: totpFactor.id,
        code: generateTotp(totpSecret),
      });
      if (verify.error) {
        fail(name, "TOTP challenge failed");
      } else {
        const aal = await admin.auth.mfa.getAuthenticatorAssuranceLevel();
        if (aal.data?.currentLevel !== "aal2") {
          fail(name, "session did not upgrade to AAL2");
        } else {
          // Zero UUID cannot modify a user; P0002 proves the AAL2 guard passed.
          const { error } = await admin.rpc("admin_set_user_role", {
            p_user_id: ZERO_UUID,
            p_role: "customer",
            p_enabled: false,
            p_reason: "rls live aal2 probe",
          });
          if (error && error.code === "P0002" && /not found/i.test(error.message)) pass(name);
          else fail(name, "AAL2 admin RPC did not pass authorization as expected");
        }
      }
    }
  }
}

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
    const pendingId = process.env.WEITRADE_TEST_PENDING_SHOP_ID;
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
  const approvedId = process.env.WEITRADE_TEST_APPROVED_SHOP_ID;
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
const uploadConsent = process.env.WEITRADE_LIVE_UPLOAD_CONSENT === "yes";
const sellerB = sessions.sellerB.client;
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

    if (upload.error) {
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
      fail(name, upload.error.message ?? "Seller A could not upload own shop asset");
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
    const overwrite = await sellerAStorage.upload(ownAssetPath, probeBlob(), { upsert: true });
    if (!overwrite.error) pass(name);
    else fail(name, overwrite.error.message ?? "Seller A could not overwrite own shop asset");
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
      if (overwrite.error) {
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
    if (removal.error || (removal.data ?? []).length === 0) {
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
  const publishedProductId = process.env.WEITRADE_TEST_PUBLISHED_PRODUCT_ID;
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

if (counts.FAIL > 0) process.exit(1);
