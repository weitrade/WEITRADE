import { test, expect } from "@playwright/test";

const routes = ["/", "/cart", "/login", "/register", "/categories", "/search"];

for (const route of routes) {
  test(`no horizontal scroll on ${route}`, async ({ page }) => {
    await page.goto(route);
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const clientWidth = await page.evaluate(() => document.documentElement.clientWidth);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth + 1);
  });
}