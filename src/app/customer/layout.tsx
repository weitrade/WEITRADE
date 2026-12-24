import { WorkspaceShell } from "@/components/layout/workspace-shell";
import { requireUser } from "@/lib/auth/guards";
import { toWorkspaceUser } from "@/lib/auth/session";
import { getUnreadMessageCount } from "@/lib/data/messages";
import { getUnreadNotificationCount } from "@/lib/data/notifications";

export default async function CustomerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const auth = await requireUser("/customer/dashboard");
  const [unreadMessages, unreadNotifications] = await Promise.all([
    getUnreadMessageCount(),
    getUnreadNotificationCount(),
  ]);

  return (
    <WorkspaceShell
      variant="customer"
      user={toWorkspaceUser(auth)}
      unreadMessages={unreadMessages}
      unreadNotifications={unreadNotifications}
    >
      {children}
    </WorkspaceShell>
  );
}
