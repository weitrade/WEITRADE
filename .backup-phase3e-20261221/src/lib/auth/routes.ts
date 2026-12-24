/**
 * Route families that require a signed-in user. Kept in a dependency-free
 * module so the proxy, layouts and tests share the same definition.
 */
export function isProtectedPath(pathname: string): boolean {
  // Seller onboarding is a public marketing/registration page. The seller
  // workspace below /seller is protected.
  if (pathname === "/seller/onboarding") return false;

  return (
    pathname === "/customer" ||
    pathname.startsWith("/customer/") ||
    pathname === "/seller" ||
    pathname.startsWith("/seller/") ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/")
  );
}

export function isAuthEntryPath(pathname: string): boolean {
  return pathname === "/login" || pathname === "/register";
}
