import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireUser } from "@/lib/auth/guards";
import { toWorkspaceUser } from "@/lib/auth/session";

export default async function CustomerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await requireUser("/customer/dashboard");

  return (
    <WorkspaceShell variant="customer" user={toWorkspaceUser(auth)}>
      {children}
    </WorkspaceShell>
  );
}
