import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireRole } from "@/lib/auth/guards";
import { toWorkspaceUser } from "@/lib/auth/session";

export default async function SellerWorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await requireRole(["seller"], "/seller/dashboard");

  return (
    <WorkspaceShell variant="seller" user={toWorkspaceUser(auth)}>
      {children}
    </WorkspaceShell>
  );
}
