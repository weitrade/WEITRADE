import crypto from "node:crypto";
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "artifacts/ui-ux/after/live";
fs.mkdirSync(OUT, { recursive: true });

const envText = fs.readFileSync(".env.local", "utf8");
const env = (key) => (envText.match(new RegExp(`^${key}=(.*)$`, "m")) || [])[1]?.trim();
const CREDS = {
  customer: { email: env("WEITRADE_TEST_CUSTOMER_A_EMAIL"), password: env("WEITRADE_TEST_CUSTOMER_A_PASSWORD") },
  seller: { email: env("WEITRADE_TEST_SELLER_A_EMAIL"), password: env("WEITRADE_TEST_SELLER_A_PASSWORD") },
  admin: {
    email: env("WEITRADE_TEST_ADMIN_EMAIL"),
    password: env("WEITRADE_TEST_ADMIN_PASSWORD"),
    totpSecret: env("WEITRADE_TEST_ADMIN_TOTP_SECRET"),
  },
};

function totp(secret) {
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
  const key = Buffer.from(bytes);
  const counter = Math.floor(Date.now() / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, "0");
}

const report = { pages: [], errors: [] };

async function signIn(page, role) {
  const creds = CREDS[role];
  await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
  await page.fill("#login-email", creds.email);
  await page.fill("#login-password", creds.password);
  await Promise.all([
    page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30000 }),
    page.locator('form button[type="submit"]').first().click(),
  ]);
  await page.waitForLoadState("networkidle").catch(() => {});
  if (role === "admin") {
    if (page.url().includes("notice=mfa-required") || page.url().includes("/admin/security")) {
      await page.locator("#mfa-challenge-code").waitFor({ timeout: 15000 });
      await page.fill("#mfa-challenge-code", totp(creds.totpSecret));
      await page.getByRole("button", { name: /Verify & unlock/i }).click();
      await page.waitForTimeout(2500);
      await page.waitForLoadState("networkidle").catch(() => {});
    }
  }
  return page.url();
}

async function visit(page, role, name, path, { width = 1440, height = 900, mobile = false, fullPage = false } = {}) {
  const pageErrors = [];
  const onConsole = (msg) => {
    if (msg.type() === "error") pageErrors.push(msg.text());
  };
  const onPageError = (err) => pageErrors.push(String(err));
  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  if (mobile) await page.setViewportSize({ width: 390, height: 844 });
  else await page.setViewportSize({ width, height });
  const response = await page.goto(`${BASE}${path}`, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(1200);
  const status = response?.status() ?? null;
  const text = (await page.locator("body").innerText()).replace(/\s+/g, " ");
  const h1 = (await page.locator("h1").first().textContent().catch(() => ""))?.trim() ?? "";
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const screenshot = `${OUT}/${role}-${name}${mobile ? "-390" : ""}.png`;
  await page.screenshot({ path: screenshot, fullPage });
  report.pages.push({
    role,
    name,
    path,
    finalUrl: page.url().replace(BASE, ""),
    status,
    h1,
    overflow,
    length: text.length,
    suspicious: /could not be loaded|Something went wrong|Application error|Unhandled Runtime Error/i.test(text),
    hasEmpty: /No products have been listed yet|No data yet/i.test(text),
    screenshot,
    errors: pageErrors,
  });
  report.errors.push(...pageErrors.map((e) => `${role}:${path}: ${e}`));
  page.off("console", onConsole);
  page.off("pageerror", onPageError);
  return text;
}

const browser = await chromium.launch({ channel: "chrome" });

// Seller
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const url = await signIn(page, "seller");
  console.log("seller login landed:", url);
  await visit(page, "seller", "dashboard", "/seller/dashboard");
  await visit(page, "seller", "dashboard", "/seller/dashboard", { mobile: true });
  await visit(page, "seller", "analytics", "/seller/analytics");
  await visit(page, "seller", "orders", "/seller/orders");
  await visit(page, "seller", "products", "/seller/products");
  await visit(page, "seller", "subscriptions", "/seller/subscriptions");
  await visit(page, "seller", "commissions", "/seller/commissions");
  await visit(page, "seller", "promotions", "/seller/promotions");
  await context.close();
}

// Customer
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const url = await signIn(page, "customer");
  console.log("customer login landed:", url);
  await visit(page, "customer", "dashboard", "/customer/dashboard");
  const ordersText = await visit(page, "customer", "orders", "/customer/orders");
  await visit(page, "customer", "orders", "/customer/orders", { mobile: true });
  const orderHref = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a[href^="/customer/orders/"]')][0];
    return a ? a.getAttribute("href") : null;
  });
  if (orderHref) {
    await visit(page, "customer", "order-detail", orderHref);
    await visit(page, "customer", "order-detail", orderHref, { mobile: true });
  }
  const messagesText = await visit(page, "customer", "messages", "/customer/messages");
  const convoHref = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a[href^="/customer/messages/"]')][0];
    return a ? a.getAttribute("href") : null;
  });
  if (convoHref) {
    await visit(page, "customer", "conversation", convoHref);
  }
  await visit(page, "customer", "notifications", "/customer/notifications");
  await visit(page, "customer", "wishlist", "/wishlist");
  await visit(page, "customer", "cart", "/cart");
  console.log("orders excerpt:", ordersText.slice(ordersText.indexOf("Order history"), ordersText.indexOf("Order history") + 260));
  console.log("messages excerpt:", messagesText.slice(messagesText.indexOf("Messages"), messagesText.indexOf("Messages") + 180));
  await context.close();
}

// Admin
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const url = await signIn(page, "admin");
  console.log("admin login landed:", url);
  if (page.url().includes("/admin/security")) {
    // After MFA step-up, navigate into the workspace.
    await visit(page, "admin", "security-after-mfa", "/admin/security");
  }
  await visit(page, "admin", "dashboard", "/admin/dashboard");
  await visit(page, "admin", "dashboard", "/admin/dashboard", { mobile: true });
  await visit(page, "admin", "reports", "/admin/reports");
  await visit(page, "admin", "shops", "/admin/shops");
  await visit(page, "admin", "sellers", "/admin/sellers");
  await visit(page, "admin", "orders", "/admin/orders");
  await visit(page, "admin", "customers", "/admin/customers");
  await visit(page, "admin", "products", "/admin/products");
  await visit(page, "admin", "audit-logs", "/admin/audit-logs");
  await context.close();
}

// Public storefront / product with real data
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await visit(page, "public", "home", "/");
  await visit(page, "public", "products", "/products");
  await visit(page, "public", "shop", "/shop/kigali-craft-tech");
  await visit(page, "public", "shop", "/shop/kigali-craft-tech", { mobile: true });
  const productHref = await page.evaluate(() => {
    const a = [...document.querySelectorAll('a[href^="/products/"]')][0];
    return a ? a.getAttribute("href") : null;
  });
  if (productHref) {
    await visit(page, "public", "product-detail", productHref);
    await visit(page, "public", "product-detail", productHref, { mobile: true });
  }
  await context.close();
}

await browser.close();
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`\nVISITED ${report.pages.length} pages, ${report.errors.length} browser errors`);
for (const p of report.pages) {
  console.log(
    `${p.role.padEnd(8)} ${p.name.padEnd(20)} ${String(p.status).padEnd(4)} overflow=${p.overflow} suspicious=${p.suspicious} errs=${p.errors.length} url=${p.finalUrl} h1="${p.h1.slice(0, 60)}"`,
  );
}
if (report.errors.length) console.log("ERRORS:\n" + report.errors.slice(0, 20).join("\n"));
