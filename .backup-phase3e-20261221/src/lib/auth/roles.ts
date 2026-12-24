import type { AppRole } from "@/types/domain";

/** Landing page for a signed-in user, based on their highest workspace role. */
export function getHomePathForRoles(roles: readonly AppRole[]): string {
  if (roles.includes("admin")) return "/admin/dashboard";
  if (roles.includes("seller")) return "/seller/dashboard";
  return "/customer/dashboard";
}

export function getRoleLabel(role: AppRole): string {
  switch (role) {
    case "admin":
      return "Administrator";
    case "seller":
      return "Seller";
    default:
      return "Customer";
  }
}
