import { chromium } from "playwright";

const browser = await chromium.launch({ channel: "chrome" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});
page.on("pageerror", (err) => errors.push(String(err)));

await page.goto(process.env.BASE_URL ?? "http://localhost:3000/", { waitUntil: "networkidle" });
await page.waitForTimeout(4000);
const canvasCount = await page.locator("canvas").count();
const heroCanvas = await page.locator("section canvas").count();
await page.screenshot({ path: "artifacts/ui-ux/after/check-hero-1440.png" });

// Reduced motion: canvas must not mount.
const rmContext = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
const rmPage = await rmContext.newPage();
await rmPage.goto(process.env.BASE_URL ?? "http://localhost:3000/", { waitUntil: "networkidle" });
await rmPage.waitForTimeout(1500);
const rmCanvas = await rmPage.locator("canvas").count();
await rmPage.screenshot({ path: "artifacts/ui-ux/after/check-hero-reduced-motion.png" });

console.log(JSON.stringify({ canvasCount, heroCanvas, rmCanvas, errors }, null, 2));
await browser.close();
