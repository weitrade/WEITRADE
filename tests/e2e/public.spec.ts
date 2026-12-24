import { test, expect } from "@playwright/test";

const routes = ["/", "/cart", "/login", "/register", "/categories", "/search", "/forbidden"];

for (const route of routes) {
  test(`public route ${route} renders`, async ({ page }) => {
    const res = await page.goto(route);
    expect(res?.status()).toBeLessThan(400);
    await expect(page.locator("body")).toBeVisible();
  });
}

test("unknown shop shows 404", async ({ page }) => {
  await page.goto("/shop/this-shop-does-not-exist-xyz");
  await expect(page.getByRole("heading", { name: /This street does not have that shop/i })).toBeVisible();
});