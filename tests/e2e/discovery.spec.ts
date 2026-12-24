import { test, expect } from "@playwright/test";

for (const route of ["/products", "/search"]) {
  test(`${route} keeps selections and removes one at a time`, async ({ page }) => {
    await page.goto(route + "?q=lamp&category=home&shop=shop-one&page=2&pageSize=24");
    const form = page.getByRole("search", { name: "Discover", exact: true });
    await form.getByLabel("Sort products").selectOption("price_asc");
    await form.getByLabel("In stock only").check();
    await form.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(url => url.searchParams.get("stock") === "1");
    expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual({
      q: "lamp", category: "home", shop: "shop-one", sort: "price_asc", pageSize: "24", stock: "1",
    });
    await page.getByRole("link", { name: "Remove filter: In stock" }).click();
    await expect(page).toHaveURL(url => !url.searchParams.has("stock"));
    await expect(form.getByLabel("Department")).toHaveValue("home");
    await expect(form.getByLabel("Sort products")).toHaveValue("price_asc");
    await expect(form.getByLabel("In stock only")).not.toBeChecked();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    await page.getByRole("link", { name: "Clear all" }).click();
    await expect(page).toHaveURL(url => url.pathname === route && !url.search);
  });
}
