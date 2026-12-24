import { test, expect } from "@playwright/test";

test("marketplace navigation and reduced-motion artwork", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#departments")).toBeVisible();
  await expect(page.locator(".market-stage svg")).toBeVisible();
  await expect(page.locator(".market-stage canvas")).toHaveCount(0);
  const trigger = page.getByRole("button", { name: "Open navigation menu" });
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await expect(trigger).toBeVisible();
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Site navigation" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Close navigation menu" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByRole("link", { name: "Weitrade home" })).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.getByRole("link", { name: "Start selling" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  }
  await page.locator("footer summary").click();
  await expect(page.locator('footer a[href*="category="]').first()).toBeVisible();
  await expect(page.locator(".department-link")).toHaveCount(9);
  await page.getByRole("search", { name: "Marketplace", exact: true }).getByRole("searchbox").fill("coffee");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page).toHaveURL(/\/search\?q=coffee/);
});

test("hero controls when WebGL2 is supported", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const supported = await page.evaluate(() => !!document.createElement("canvas").getContext("webgl2"));
  if (!supported) {
    await expect(page.locator(".market-stage svg")).toBeVisible();
    return;
  }
  const pause = page.getByRole("button", { name: "Pause 3D" });
  await expect(pause).toBeVisible({ timeout: 20000 });
  await pause.click();
  await page.getByRole("button", { name: "Play 3D" }).click();
  await expect(pause).toBeVisible();
});
