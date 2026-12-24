// Seeds test accounts + sample marketplace data in the linked Supabase project
// for dashboard verification. Reads the service key from a local file and
// writes test credentials to .env.local. Never prints secrets.
import crypto from "node:crypto";
import fs from "node:fs";
import { createClient } from "@supabase/supabase-js";

const envText = fs.readFileSync(".env.local", "utf8");
const envGet = (key) => (envText.match(new RegExp(`^${key}=(.*)$`, "m")) || [])[1]?.trim();
const url = envGet("NEXT_PUBLIC_SUPABASE_URL");
const publishable = envGet("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
const keys = JSON.parse(fs.readFileSync("artifacts/db-backup-20261222/api-keys.json", "utf8")).keys;
const serviceKey = keys.find((k) => k.name === "service_role")?.api_key;
if (!url || !publishable || !serviceKey) throw new Error("Missing Supabase configuration");

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const authClient = createClient(url, publishable, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const EMAILS = {
  customer: "weitrade.customer.test@example.com",
  seller: "weitrade.seller.test@example.com",
  pendingSeller: "weitrade.seller.pending@example.com",
  admin: "weitrade.admin.test@example.com",
};
const PASSWORDS = {
  customer: `Wt-${crypto.randomBytes(9).toString("base64url")}!9`,
  seller: `Wt-${crypto.randomBytes(9).toString("base64url")}!9`,
  pendingSeller: `Wt-${crypto.randomBytes(9).toString("base64url")}!9`,
  admin: `Wt-${crypto.randomBytes(9).toString("base64url")}!9`,
};

function log(...args) {
  console.log(...args);
}
function must(result, label) {
  if (result.error) throw new Error(`${label}: ${result.error.message}`);
  return result.data;
}

async function ensureUser(email, password, fullName) {
  const listed = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listed.error) throw new Error(`listUsers: ${listed.error.message}`);
  let user = listed.data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
  if (!user) {
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (created.error) throw new Error(`createUser ${email}: ${created.error.message}`);
    user = created.data.user;
  } else {
    const updated = await admin.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (updated.error) throw new Error(`updateUser ${email}: ${updated.error.message}`);
    user = updated.data.user;
  }
  // Ensure profile row exists with display name.
  must(
    await admin.from("profiles").upsert({ id: user.id, email, full_name: fullName }, { onConflict: "id" }),
    `profile upsert ${email}`,
  );
  return user;
}

async function ensureRole(userId, role) {
  const existing = await admin.from("user_roles").select("id, role").eq("user_id", userId).eq("role", role);
  if (existing.error) throw new Error(`role lookup: ${existing.error.message}`);
  if ((existing.data ?? []).length === 0) {
    must(await admin.from("user_roles").insert({ user_id: userId, role }), `insert role ${role}`);
  }
}

function base32Decode(secret) {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const clean = secret.replace(/=+$/, "").toUpperCase().replace(/\s+/g, "");
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    const idx = alphabet.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateTotp(secret, step = 30, digits = 6) {
  const key = base32Decode(secret);
  const counter = Math.floor(Date.now() / 1000 / step);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = ((hmac[offset] & 0x7f) << 24) | ((hmac[offset + 1] & 0xff) << 16) | ((hmac[offset + 2] & 0xff) << 8) | (hmac[offset + 3] & 0xff);
  return String(code % 10 ** digits).padStart(digits, "0");
}

async function enrollAdminTotp(email, password) {
  const login = await authClient.auth.signInWithPassword({ email, password });
  if (login.error) throw new Error(`admin login for MFA: ${login.error.message}`);
  const factors = await authClient.auth.mfa.listFactors();
  if (factors.error) throw new Error(`listFactors: ${factors.error.message}`);
  for (const factor of [...(factors.data?.all ?? []), ...(factors.data?.totp ?? [])]) {
    await authClient.auth.mfa.unenroll({ factorId: factor.id });
  }
  const enrolled = await authClient.auth.mfa.enroll({ factorType: "totp", issuer: "Weitrade" });
  if (enrolled.error) throw new Error(`enroll: ${enrolled.error.message}`);
  const secret = enrolled.data.totp.secret;
  const challenge = await authClient.auth.mfa.challenge({ factorId: enrolled.data.id });
  if (challenge.error) throw new Error(`challenge: ${challenge.error.message}`);
  const verify = await authClient.auth.mfa.challengeAndVerify({
    factorId: enrolled.data.id,
    challengeId: challenge.data.id,
    code: generateTotp(secret),
  });
  if (verify.error) throw new Error(`verify TOTP: ${verify.error.message}`);
  await authClient.auth.signOut();
  return secret;
}

function isoDaysAgo(days, hours = 0) {
  return new Date(Date.now() - days * 86400000 - hours * 3600000).toISOString();
}

async function main() {
  // 1. Users + roles
  const customer = await ensureUser(EMAILS.customer, PASSWORDS.customer, "Aline Customer");
  const seller = await ensureUser(EMAILS.seller, PASSWORDS.seller, "Aline Uwase");
  const pendingSeller = await ensureUser(EMAILS.pendingSeller, PASSWORDS.pendingSeller, "Eric Nkurunziza");
  const adminUser = await ensureUser(EMAILS.admin, PASSWORDS.admin, "Weitrade Admin");

  await ensureRole(customer.id, "customer");
  await ensureRole(seller.id, "seller");
  await ensureRole(pendingSeller.id, "seller");
  await ensureRole(adminUser.id, "admin");
  await ensureRole(adminUser.id, "customer");
  log("users + roles ready");

  // 2. Subscription plans
  const plans = [
    { code: "starter", name: "Starter", description: "For new shops testing the waters.", price_rwf: 0, billing_interval: "monthly", product_limit: 10, theme_tier: "standard", sponsored_allowed: false, commission_rate_bp: 600, is_active: true },
    { code: "growth", name: "Growth", description: "For growing shops with a full catalogue.", price_rwf: 15000, billing_interval: "monthly", product_limit: 100, theme_tier: "standard", sponsored_allowed: true, commission_rate_bp: 500, is_active: true },
    { code: "scale", name: "Scale", description: "For established shops with high volume.", price_rwf: 35000, billing_interval: "monthly", product_limit: 500, theme_tier: "premium", sponsored_allowed: true, commission_rate_bp: 400, is_active: true },
  ];
  const planRows = must(
    await admin.from("subscription_plans").upsert(plans, { onConflict: "code" }).select("*"),
    "upsert plans",
  );
  const growthPlan = planRows.find((p) => p.code === "growth");
  log("plans ready:", planRows.map((p) => p.code).join(", "));

  // 3. Approved seller profile + active shop
  const existingProfile = must(
    await admin.from("seller_profiles").select("id").eq("user_id", seller.id).maybeSingle(),
    "lookup seller profile",
  );
  const sellerProfilePayload = {
    user_id: seller.id,
    owner_full_name: "Aline Uwase",
    business_name: "Kigali Craft & Tech",
    business_email: EMAILS.seller,
    business_phone: "+250788000111",
    business_category: "electronics",
    business_description: "Local electronics, woven goods and homeware made in Kigali.",
    business_type: "sole_proprietor",
    business_address: "KG 11 Ave, Remera",
    address_description: "Opposite Remera bus park",
    province: "Kigali City",
    district: "Gasabo",
    sector: "Remera",
    city: "Kigali",
    country: "RW",
    latitude: -1.9563,
    longitude: 30.1127,
    shop_name: "Kigali Craft & Tech",
    shop_slug: "kigali-craft-tech",
    shop_description: "Thoughtfully chosen electronics, homeware and accessories from Kigali makers and sellers.",
    shop_brand_color: "forest",
    shop_contact_email: EMAILS.seller,
    shop_contact_phone: "+250788000111",
    shop_opening_hours: "Mon–Sat, 9:00–19:00",
    terms_accepted_at: isoDaysAgo(30),
    submitted_at: isoDaysAgo(29),
    current_step: 5,
    seller_status: "approved",
    reviewed_at: isoDaysAgo(27),
    reviewed_by: adminUser.id,
  };
  let sellerProfile;
  if (existingProfile) {
    sellerProfile = must(
      await admin.from("seller_profiles").update(sellerProfilePayload).eq("id", existingProfile.id).select("*").single(),
      "update seller profile",
    );
  } else {
    sellerProfile = must(
      await admin.from("seller_profiles").insert(sellerProfilePayload).select("*").single(),
      "insert seller profile",
    );
  }

  const existingShop = must(
    await admin.from("shops").select("id").eq("slug", "kigali-craft-tech").maybeSingle(),
    "lookup shop",
  );
  const shopPayload = {
    owner_id: seller.id,
    name: "Kigali Craft & Tech",
    slug: "kigali-craft-tech",
    description: "Thoughtfully chosen electronics, homeware and accessories from Kigali makers and sellers.",
    status: "active",
    category: "electronics",
    brand_color: "forest",
    address_line: "KG 11 Ave, Remera",
    city: "Kigali",
    district: "Gasabo",
    country: "RW",
    latitude: -1.9563,
    longitude: 30.1127,
    contact_email: EMAILS.seller,
    contact_phone: "+250788000111",
    opening_hours: "Mon–Sat, 9:00–19:00",
    submitted_at: isoDaysAgo(29),
    reviewed_at: isoDaysAgo(27),
  };
  let shop;
  if (existingShop) {
    shop = must(await admin.from("shops").update(shopPayload).eq("id", existingShop.id).select("*").single(), "update shop");
  } else {
    shop = must(await admin.from("shops").insert(shopPayload).select("*").single(), "insert shop");
  }
  must(
    await admin.from("shop_members").upsert({ shop_id: shop.id, user_id: seller.id, member_role: "owner" }, { onConflict: "shop_id,user_id" }),
    "shop member",
  );

  // 4. Subscription for seller
  const existingSub = must(
    await admin.from("seller_subscriptions").select("id").eq("seller_profile_id", sellerProfile.id).maybeSingle(),
    "lookup subscription",
  );
  if (!existingSub) {
    must(
      await admin.from("seller_subscriptions").insert({
        seller_profile_id: sellerProfile.id,
        plan_id: growthPlan.id,
        status: "active",
        starts_at: isoDaysAgo(20),
        ends_at: isoDaysAgo(-10),
      }),
      "insert subscription",
    );
  }
  log("seller shop + subscription ready");

  // 5. Pending seller application + pending shop for admin review queues
  const existingPendingProfile = must(
    await admin.from("seller_profiles").select("id").eq("user_id", pendingSeller.id).maybeSingle(),
    "lookup pending seller profile",
  );
  const pendingProfilePayload = {
    user_id: pendingSeller.id,
    owner_full_name: "Eric Nkurunziza",
    business_name: "Nyamirambo Fresh Goods",
    business_email: EMAILS.pendingSeller,
    business_phone: "+250788000333",
    business_category: "food-grocery",
    business_description: "Fresh produce, spices and pantry staples from Nyamirambo market.",
    business_type: "sole_proprietor",
    business_address: "KN 20 Ave, Nyamirambo",
    province: "Kigali City",
    district: "Nyarugenge",
    sector: "Nyamirambo",
    city: "Kigali",
    country: "RW",
    shop_name: "Nyamirambo Fresh Goods",
    shop_slug: "nyamirambo-fresh-goods",
    shop_description: "Fresh produce, spices and pantry staples from Nyamirambo market traders.",
    shop_brand_color: "gold",
    shop_contact_email: EMAILS.pendingSeller,
    shop_contact_phone: "+250788000333",
    terms_accepted_at: isoDaysAgo(2),
    submitted_at: isoDaysAgo(1),
    current_step: 5,
    seller_status: "pending",
  };
  if (!existingPendingProfile) {
    must(await admin.from("seller_profiles").insert(pendingProfilePayload), "insert pending seller profile");
  }
  const existingPendingShop = must(
    await admin.from("shops").select("id").eq("slug", "nyamirambo-fresh-goods").maybeSingle(),
    "lookup pending shop",
  );
  if (!existingPendingShop) {
    must(
      await admin.from("shops").insert({
        owner_id: pendingSeller.id,
        name: "Nyamirambo Fresh Goods",
        slug: "nyamirambo-fresh-goods",
        description: "Fresh produce, spices and pantry staples from Nyamirambo market traders.",
        status: "pending_review",
        category: "food-grocery",
        brand_color: "gold",
        address_line: "KN 20 Ave, Nyamirambo",
        city: "Kigali",
        district: "Nyarugenge",
        country: "RW",
        contact_email: EMAILS.pendingSeller,
        contact_phone: "+250788000333",
        submitted_at: isoDaysAgo(1),
      }),
      "insert pending shop",
    );
  }
  log("pending queue data ready");

  // 6. Products for the active shop
  const existingProducts = must(
    await admin.from("products").select("id, name").eq("shop_id", shop.id),
    "lookup products",
  );
  const productSpecs = [
    { name: "Intore Wireless Earbuds", category: "electronics", price_rwf: 28500, stock_quantity: 24, sku: "KCT-001", status: "published", description: "True wireless earbuds with a pocket charging case and clear calls." },
    { name: "Igihango Woven Tote Bag", category: "fashion", price_rwf: 18000, stock_quantity: 12, sku: "KCT-002", status: "published", description: "Hand-woven sisal and cotton tote with leather handles, made in Kigali." },
    { name: "Zuba Ceramic Pour-Over Set", category: "home", price_rwf: 22500, stock_quantity: 8, sku: "KCT-003", status: "published", description: "Ceramic dripper and carafe set for slow, clean coffee at home." },
    { name: "Rwiza Shea Body Butter", category: "beauty", price_rwf: 9500, stock_quantity: 35, sku: "KCT-004", status: "published", description: "Whipped shea and cocoa butter blended with local lemongrass." },
    { name: "Amahoro Desk Lamp", category: "home", price_rwf: 31000, stock_quantity: 0, sku: "KCT-005", status: "published", description: "Warm LED desk lamp with a brushed metal arm and touch dimmer." },
    { name: "Imvura Travel Backpack", category: "fashion", price_rwf: 42000, stock_quantity: 15, sku: "KCT-006", status: "draft", description: "Water-resistant 24L backpack with padded laptop sleeve." },
  ];
  const productIds = {};
  for (const spec of productSpecs) {
    const found = existingProducts.find((p) => p.name === spec.name);
    const row = {
      ...spec,
      shop_id: shop.id,
      created_by: seller.id,
      published_at: spec.status === "published" ? isoDaysAgo(14 - Object.keys(productIds).length) : null,
    };
    if (found) {
      must(await admin.from("products").update(row).eq("id", found.id), `update product ${spec.name}`);
      productIds[spec.name] = found.id;
    } else {
      const inserted = must(await admin.from("products").insert(row).select("id").single(), `insert product ${spec.name}`);
      productIds[spec.name] = inserted.id;
    }
  }
  log("products ready:", Object.keys(productIds).length);

  // 7. Orders for the customer
  const existingOrders = must(
    await admin.from("orders").select("id").eq("customer_id", customer.id),
    "lookup orders",
  );
  let orderIds = {};
  if (existingOrders.length === 0) {
    const orderSpecs = [
      { key: "delivered1", status: "delivered", days: 12, items: [["Intore Wireless Earbuds", 1, 28500], ["Rwiza Shea Body Butter", 2, 9500]] },
      { key: "delivered2", status: "delivered", days: 6, items: [["Igihango Woven Tote Bag", 1, 18000]] },
      { key: "shipped", status: "shipped", days: 2, items: [["Zuba Ceramic Pour-Over Set", 1, 22500]] },
      { key: "pending", status: "pending", days: 1, items: [["Amahoro Desk Lamp", 1, 31000]] },
      { key: "cancelled", status: "cancelled", days: 9, items: [["Intore Wireless Earbuds", 1, 28500]] },
    ];
    for (const spec of orderSpecs) {
      const subtotal = spec.items.reduce((sum, [, qty, price]) => sum + qty * price, 0);
      const insertedOrder = must(
        await admin
          .from("orders")
          .insert({
            customer_id: customer.id,
            shop_id: shop.id,
            status: spec.status,
            payment_status: "unpaid",
            idempotency_key: crypto.randomUUID(),
            contact_name: "Aline Customer",
            contact_email: EMAILS.customer,
            contact_phone: "+250788000222",
            delivery_address: "KG 5 Ave, Remera, Kigali",
            delivery_notes: spec.key === "delivered1" ? "Call on arrival at the gate." : null,
            subtotal_rwf: subtotal,
            total_rwf: subtotal,
            created_at: isoDaysAgo(spec.days),
            updated_at: isoDaysAgo(spec.days),
            ...(spec.status === "cancelled"
              ? { cancellation_reason: "Customer changed mind", cancelled_at: isoDaysAgo(spec.days - 1), cancelled_by: customer.id }
              : {}),
          })
          .select("id")
          .single(),
        `insert order ${spec.key}`,
      );
      orderIds[spec.key] = insertedOrder.id;
      must(
        await admin.from("order_items").insert(
          spec.items.map(([name, quantity, price]) => ({
            order_id: insertedOrder.id,
            product_id: productIds[name],
            shop_id: shop.id,
            product_name: name,
            unit_price_rwf: price,
            quantity,
            line_total_rwf: quantity * price,
            created_at: isoDaysAgo(spec.days),
          })),
        ),
        `insert order items ${spec.key}`,
      );
    }
    // Commissions for delivered orders (pending + reversed so admin metrics have values)
    must(
      await admin.from("commission_records").insert([
        { order_id: orderIds.delivered1, shop_id: shop.id, gross_amount_rwf: 47500, commission_rate_bp: 500, commission_amount_rwf: 2375, seller_earning_rwf: 45125, status: "pending" },
        { order_id: orderIds.delivered2, shop_id: shop.id, gross_amount_rwf: 18000, commission_rate_bp: 500, commission_amount_rwf: 900, seller_earning_rwf: 17100, status: "reversed", reversed_at: isoDaysAgo(1), reversal_reason: "Test reversal for reports" },
      ]),
      "insert commissions",
    );
    // Mark delivered/shipped/cancelled status updates to fire customer notifications
    for (const key of ["delivered1", "delivered2", "shipped", "pending", "cancelled"]) {
      const specStatus = { delivered1: "delivered", delivered2: "delivered", shipped: "shipped", pending: "pending", cancelled: "cancelled" }[key];
      if (specStatus !== "pending") {
        await admin.from("orders").update({ status: "pending" }).eq("id", orderIds[key]);
        must(await admin.from("orders").update({ status: specStatus }).eq("id", orderIds[key]), `status notify ${key}`);
      }
    }
    log("orders + commissions ready");
  } else {
    log("orders already exist; skipping order seed");
  }

  // 8. Shop visits + product views
  const existingVisits = must(await admin.from("shop_visits").select("id", { count: "exact", head: true }).eq("shop_id", shop.id), "visits count");
  if ((existingVisits?.length ?? 0) === 0) {
    const visits = Array.from({ length: 42 }, (_, i) => ({
      shop_id: shop.id,
      created_at: isoDaysAgo(i % 14, (i * 5) % 24),
    }));
    must(await admin.from("shop_visits").insert(visits), "insert visits");
    const viewNames = Object.keys(productIds).filter((n) => n !== "Imvura Travel Backpack");
    const views = Array.from({ length: 64 }, (_, i) => ({
      product_id: productIds[viewNames[i % viewNames.length]],
      shop_id: shop.id,
      created_at: isoDaysAgo(i % 14, (i * 7) % 24),
    }));
    must(await admin.from("product_views").insert(views), "insert views");
    log("analytics events ready");
  } else {
    log("analytics events already exist; skipping");
  }

  // 9. Conversation + messages + notification for customer
  const existingConversation = must(
    await admin.from("conversations").select("id").eq("customer_id", customer.id).eq("shop_id", shop.id).maybeSingle(),
    "lookup conversation",
  );
  let conversationId = existingConversation?.id;
  if (!conversationId) {
    const convo = must(
      await admin.from("conversations").insert({ customer_id: customer.id, shop_id: shop.id, subject: "Question about delivery" }).select("id").single(),
      "insert conversation",
    );
    conversationId = convo.id;
    must(
      await admin.from("conversation_messages").insert([
        { conversation_id: conversationId, sender_id: customer.id, body: "Hello, do you deliver to Remera on Saturdays?", created_at: isoDaysAgo(3) },
        { conversation_id: conversationId, sender_id: seller.id, body: "Yes, we deliver to Remera every Saturday before 2pm.", created_at: isoDaysAgo(2), read_at: isoDaysAgo(2) },
      ]),
      "insert messages",
    );
  }
  const notifCount = must(await admin.from("notifications").select("id", { count: "exact", head: true }).eq("recipient_id", customer.id), "notifications count");
  if ((notifCount?.length ?? 0) === 0) {
    must(
      await admin.from("notifications").insert([
        { recipient_id: customer.id, type: "order_status", title: "Order delivered", body: "Your order from Kigali Craft & Tech was marked delivered.", link: "/customer/orders", entity_type: "order", dedup_key: `seed-delivered:${customer.id}` },
        { recipient_id: customer.id, type: "message", title: "New reply from Kigali Craft & Tech", body: "Yes, we deliver to Remera every Saturday before 2pm.", link: `/customer/messages/${conversationId}`, entity_type: "conversation", entity_id: conversationId, dedup_key: `seed-message:${customer.id}` },
      ]),
      "insert notifications",
    );
  }
  log("messages + notifications ready");

  // 10. Admin TOTP enrollment
  const totpSecret = await enrollAdminTotp(EMAILS.admin, PASSWORDS.admin);
  log("admin TOTP enrolled");

  // 11. Save test credentials to .env.local (replace existing WEITRADE_TEST_ values)
  const updates = {
    WEITRADE_TEST_CUSTOMER_A_EMAIL: EMAILS.customer,
    WEITRADE_TEST_CUSTOMER_A_PASSWORD: PASSWORDS.customer,
    WEITRADE_TEST_SELLER_A_EMAIL: EMAILS.seller,
    WEITRADE_TEST_SELLER_A_PASSWORD: PASSWORDS.seller,
    WEITRADE_TEST_ADMIN_EMAIL: EMAILS.admin,
    WEITRADE_TEST_ADMIN_PASSWORD: PASSWORDS.admin,
    WEITRADE_TEST_ADMIN_TOTP_SECRET: totpSecret,
  };
  let nextEnv = envText.replace(/\r\n/g, "\n");
  for (const [key, value] of Object.entries(updates)) {
    const line = `${key}=${value}`;
    nextEnv = new RegExp(`^${key}=.*$`, "m").test(nextEnv)
      ? nextEnv.replace(new RegExp(`^${key}=.*$`, "m"), line)
      : `${nextEnv.trimEnd()}\n${line}\n`;
  }
  fs.writeFileSync(".env.local", nextEnv);
  log("test credentials saved to .env.local");
  log(JSON.stringify({ shopId: shop.id, sellerProfileId: sellerProfile.id, productIds, orderIds, conversationId, totals: { products: Object.keys(productIds).length, orders: Object.keys(orderIds).length } }, null, 2));
}

main().catch((err) => {
  console.error("SEED FAILED:", err.message);
  process.exit(1);
});
