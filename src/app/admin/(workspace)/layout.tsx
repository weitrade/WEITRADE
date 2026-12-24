import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireRole } from "@/lib/auth/guards";
import { toWorkspaceUser } from "@/lib/auth/session";

export default async function AdminWorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await requireRole(["admin"], "/admin/dashboard");

  return (
    <WorkspaceShell variant="admin" user={toWorkspaceUser(auth)}>
      <div className="mx-auto min-w-0 max-w-6xl [overflow-wrap:anywhere]">
        {children}
      </div>
    </WorkspaceShell>
  );
}
