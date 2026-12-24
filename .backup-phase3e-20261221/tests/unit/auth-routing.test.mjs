import assert from "node:assert/strict";
import test from "node:test";

import { getHomePathForRoles, getRoleLabel } from "../../src/lib/auth/roles.ts";
import { isAuthEntryPath, isProtectedPath } from "../../src/lib/auth/routes.ts";
import { safeNextPath } from "../../src/lib/utils.ts";

test("role landing pages prefer admin, then seller, then customer", () => {
  assert.equal(getHomePathForRoles([]), "/customer/dashboard");
  assert.equal(getHomePathForRoles(["customer"]), "/customer/dashboard");
  assert.equal(getHomePathForRoles(["seller"]), "/seller/dashboard");
  assert.equal(getHomePathForRoles(["customer", "seller"]), "/seller/dashboard");
  assert.equal(getHomePathForRoles(["admin"]), "/admin/dashboard");
  assert.equal(getHomePathForRoles(["seller", "admin"]), "/admin/dashboard");
  assert.equal(
    getHomePathForRoles(["customer", "seller", "admin"]),
    "/admin/dashboard",
  );
});

test("role labels stay human readable", () => {
  assert.equal(getRoleLabel("admin"), "Administrator");
  assert.equal(getRoleLabel("seller"), "Seller");
  assert.equal(getRoleLabel("customer"), "Customer");
});

test("protected paths cover all workspace areas except public seller onboarding", () => {
  const protectedPaths = [
    "/customer",
    "/customer/dashboard",
    "/customer/orders",
    "/seller",
    "/seller/dashboard",
    "/seller/shops",
    "/seller/shops/new",
    "/seller/shops/123/edit",
    "/admin",
    "/admin/dashboard",
    "/admin/shops",
    "/admin/sellers/abc",
  ];

  for (const pathname of protectedPaths) {
    assert.equal(isProtectedPath(pathname), true, `${pathname} must be protected`);
  }

  const publicPaths = [
    "/",
    "/shop/kigali-home",
    "/search",
    "/categories",
    "/login",
    "/register",
    "/seller/onboarding",
  ];

  for (const pathname of publicPaths) {
    assert.equal(
      isProtectedPath(pathname),
      false,
      `${pathname} must stay publicly reachable`,
    );
  }
});

test("auth entry paths are limited to login and register", () => {
  assert.equal(isAuthEntryPath("/login"), true);
  assert.equal(isAuthEntryPath("/register"), true);
  assert.equal(isAuthEntryPath("/login/help"), false);
  assert.equal(isAuthEntryPath("/seller/onboarding"), false);
  assert.equal(isAuthEntryPath("/"), false);
});

test("safeNextPath accepts only same-origin relative destinations", () => {
  assert.equal(safeNextPath(null), "/customer/dashboard");
  assert.equal(safeNextPath(undefined, "/fallback"), "/fallback");
  assert.equal(safeNextPath("", "/fallback"), "/fallback");

  assert.equal(safeNextPath("/seller/shops?tab=active"), "/seller/shops?tab=active");
  assert.equal(safeNextPath("  /admin/shops/abc  "), "/admin/shops/abc");
  assert.equal(safeNextPath("/login-help"), "/login-help");

  const rejected = [
    "https://evil.example/phish",
    "http://evil.example",
    "//evil.example/path",
    "/\\evil.example",
    "javascript:alert(1)",
    "seller/dashboard",
    "/%2fevil.example",
    "/%5cevil.example",
    "/login",
    "/login?next=/seller/dashboard",
    "/register",
    "/register/extra",
    "/forbidden",
    "/auth/callback?code=123",
    "/shop/test\nLocation: https://evil.example",
  ];

  for (const candidate of rejected) {
    assert.equal(
      safeNextPath(candidate, "/fallback"),
      "/fallback",
      `${JSON.stringify(candidate)} must be rejected`,
    );
  }
});

test("safeNextPath keeps query strings but never an off-site origin", () => {
  assert.equal(
    safeNextPath("/shop/kigali-home?ref=home&next=https://evil.example"),
    "/shop/kigali-home?ref=home&next=https://evil.example",
  );
  assert.equal(safeNextPath("https://weitrade.local/seller/shops"), "/customer/dashboard");
});
