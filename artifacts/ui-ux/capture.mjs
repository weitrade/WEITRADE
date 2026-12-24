import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const outDir = process.argv[2] || "artifacts/ui-ux/before";
const base = process.env.BASE_URL || "http://localhost:3000";
fs.mkdirSync(outDir, { recursive: true });

const routes = [
  ["home", "/"],
  ["categories", "/categories"],
  ["search", "/search"],
  ["products", "/products"],
  ["login", "/login"],
  ["register", "/register"],
  ["cart", "/cart"],
  ["shop-missing", "/shop/does-not-exist"],
];

const viewports = [
  ["desktop", { width: 1440, height: 900 }],
  ["tablet", { width: 768, height: 1024 }],
  ["mobile", { width: 390, height: 844 }],
];

const browser = await chromium.launch({
  channel: "chrome",
  headless: true,
});

const report = [];

for (const [sizeName, viewport] of viewports) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  for (const [name, route] of routes) {
    try {
      await page.goto(`${base}${route}`, { waitUntil: "networkidle", timeout: 30000 });
      await page.waitForTimeout(500);
      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
          url: location.pathname + location.search,
        };
      });
      report.push({ size: sizeName, name, route, ...overflow });
      if (sizeName === "desktop" || name === "home") {
        await page.screenshot({
          path: path.join(outDir, `${name}-${sizeName}.png`),
          fullPage: name === "home",
        });
      }
    } catch (error) {
      report.push({ size: sizeName, name, route, error: String(error) });
    }
  }
  await context.close();
}

await browser.close();
fs.writeFileSync(
  path.join(outDir, "report.json"),
  JSON.stringify(report, null, 2),
);
console.log(JSON.stringify(report, null, 2));
