import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireRole } from "@/lib/auth/guards";
import { toWorkspaceUser } from "@/lib/auth/session";
import { getUnreadMessageCount } from "@/lib/data/messages";
import { getUnreadNotificationCount } from "@/lib/data/notifications";

export default async function SellerWorkspaceLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await requireRole(["seller"], "/seller/dashboard");
  const [unreadMessages, unreadNotifications] = await Promise.all([
    getUnreadMessageCount(),
    getUnreadNotificationCount(),
  ]);

  return (
    <WorkspaceShell
      variant="seller"
      user={toWorkspaceUser(auth)}
      unreadMessages={unreadMessages}
      unreadNotifications={unreadNotifications}
    >
      <div className="mx-auto min-w-0 max-w-6xl [overflow-wrap:anywhere]">
        {children}
      </div>
    </WorkspaceShell>
  );
}
