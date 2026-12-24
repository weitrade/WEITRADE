import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = "artifacts/ui-ux/clerk";
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});

const results = {};

await page.goto(`${BASE}/sign-in`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(4000);
results.signIn = {
  status: 200,
  hasClerkRoot: (await page.locator(".cl-rootBox, [data-clerk-component]").count()) > 0,
  text: (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 240),
};
await page.screenshot({ path: `${OUT}/sign-in-1440.png` });

await page.goto(`${BASE}/login`, { waitUntil: "domcontentloaded" });
results.supabaseLogin = {
  text: (await page.locator("body").innerText()).replace(/\s+/g, " ").slice(0, 160),
};

await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
results.home = {
  title: await page.title(),
  hasSupabaseSignInLink: (await page.locator('a[href^="/login"]').count()) > 0,
};

results.errors = errors;
console.log(JSON.stringify(results, null, 2));
await browser.close();
