import { test, expect } from "@playwright/test";

const protectedRoutes = [
  "/cart",
  "/checkout",
  "/customer/orders",
  "/seller/orders",
  "/seller/dashboard",
  "/seller/promotions",
  "/admin/dashboard",
];

for (const route of protectedRoutes) {
  test(`unauthenticated ${route} redirects to login`, async ({ page }) => {
    await page.goto(route);
    await expect(page).toHaveURL((url) => {
      if (url.pathname !== "/sign-in") return false;
      const target = new URL(url.searchParams.get("redirect_url") ?? "", url.origin);
      const next = target.searchParams.get("next");
      const workspace = route.split("/")[1];
      return target.origin === url.origin && target.pathname === "/post-auth" &&
        (next === route || next === `/${workspace}/dashboard`);
    });
  });
}
