import { test, expect } from "@playwright/test";

test("dark mode, currency and language persist across navigation", async ({ page }) => {
  await page.goto("/categories");
  const root = page.locator("html");
  await page.getByRole("button", { name: "Dark mode" }).click();
  await expect(root).toHaveClass(/night/);
  await page.getByRole("combobox", {name:"Currency", exact:true}).selectOption("USD");
  await page.getByRole("combobox", {name:"Language", exact:true}).selectOption("fr");
  await expect(root).toHaveAttribute("lang", "fr");
  await page.goto("/search");
  await expect(root).toHaveAttribute("lang", "fr");
  await expect(root).toHaveClass(/night/);
  await expect(page.locator("select").nth(1)).toHaveValue("USD");
  await expect(page.locator("main")).toContainText(/Rechercher/);
  await page.locator("select").first().selectOption("en");
  await expect(page.getByRole("button", { name: "Light mode" })).toBeVisible();
  await page.getByRole("button", { name: "Light mode" }).click();
  await expect(root).not.toHaveClass(/night/);
});

test("Clerk sign-in changes language and rejects external return destinations", async ({ page }) => {
  await page.goto("/login?next=https%3A%2F%2Fexample.invalid");
  await expect(page).toHaveURL(/\/sign-in/);
  expect(decodeURIComponent(page.url())).not.toContain("example.invalid");
  const card = page.locator(".cl-card").first();
  await expect(card).toContainText("Sign in", {timeout:15000});
  for (const [locale, label] of [["fr","Se connecter"],["sw","Ingia"],["en","Sign in"]]) {
    await page.locator("select").first().selectOption(locale);
    await expect(card).toContainText(label, {timeout:10000});
  }
});

