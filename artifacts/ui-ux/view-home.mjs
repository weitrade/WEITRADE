import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
for (const [name, width, height] of [["home-view-1440", 1440, 900], ["home-view-390", 390, 844], ["home-view-768", 768, 1024]]) {
  const context = await browser.newContext({ viewport: { width, height } });
  const page = await context.newPage();
  await page.goto("http://localhost:3000/", { waitUntil: "networkidle" });
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `artifacts/ui-ux/after/${name}.png`, clip: { x: 0, y: 0, width, height: Math.min(height, 1100) } });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  console.log(name, "overflow", overflow);
  await context.close();
}
await browser.close();
